import { IdArma, calcularAceleracaoToque, calcularCurvaRespostaGamepad, obterArsenalAtivo } from './regras';
import type { TelemetriaSessao } from './telemetria';

export interface ComandosFrame {
  moverX: number;
  moverY: number;
  deltaYaw: number;
  deltaPitch: number;
  atirar: boolean;
  mirandoAds: boolean;
  deslizar: boolean;
}

export interface CallbacksSistema {
  onPausar: () => void;
  onReiniciar: () => void;
  onAlternarMudo: () => void;
  onAlternarMiraAssistida: () => void;
  onSelecionarArma: (id: IdArma) => void;
  onCiclarArma: (passo: number) => void;
  onPrimeiroInteracao: () => void;
}

const STORAGE_KEY_SENS = 'torre_vermelha_sens';

/**
 * Entrada unificada refinada:
 * - Mouse (Pointer Lock ou arrasto) com ADS no botão direito
 * - Toque horizontal Android com curva de aceleração suave, amortecimento e botão MIRA (ADS)
 * - Gamepad API com remoção contínua de deadzone + curva exponencial + LT para ADS
 * - Sensibilidade configurável salva localmente
 */
export class GerenciadorControles {
  private readonly teclas = new Set<string>();
  private readonly callbacks: CallbacksSistema;
  private readonly canvas: HTMLCanvasElement;

  private mouseAtirando = false;
  private mouseMirando = false;
  private mouseArrastando = false;
  private ultimoMouseX = 0;
  private ultimoMouseY = 0;

  private deltaYawPendente = 0;
  private deltaPitchPendente = 0;
  private toquePxYawPendente = 0;
  private toquePxPitchPendente = 0;
  private arrastoYawPendente = 0;
  private arrastoPitchPendente = 0;
  private toqueSmoothYaw = 0;
  private toqueSmoothPitch = 0;
  private deslizePendente = false;

  // Estado vindo do HUD touch (horizontal Android)
  private toqueMoverX = 0;
  private toqueMoverY = 0;
  private toqueAtirando = false;
  private toqueMirandoAds = false;
  private toqueMiraAtivo = false;
  private toqueMiraId: number | null = null;
  private ultimoToqueX = 0;
  private ultimoToqueY = 0;

  private gamepadPauseAntes = false;
  private gamepadSlideAntes = false;
  private gamepadCicloAntes = false;

  private sensibilidadeMult = 1.0;
  private sensAdsMult = 0.75;
  private sensHorizMult = 1.0;
  private sensVertMult = 1.0;
  private inverterY = false;
  private deadzoneGamepad = 0.16;
  private aceleracaoToque = 0.65;
  private bloqueadoPorUi = false;

  private readonly sensibilidadeMouse = 0.0023;
  private readonly sensibilidadeArrasto = 0.0044;
  private readonly sensibilidadeToque = 0.0056;
  private readonly sensibilidadeTecladoGiro = 2.05;
  private readonly sensibilidadeGamepad = 2.85;
  private telemetria: TelemetriaSessao | null = null;
  private ultimoAnalogicoAtivo = false;

  constructor(canvas: HTMLCanvasElement, callbacks: CallbacksSistema) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.carregarSensibilidade();
    this.registrarEventos();
  }

  definirTelemetria(telemetria: TelemetriaSessao): void {
    this.telemetria = telemetria;
  }

  get sensibilidade(): number {
    return this.sensibilidadeMult;
  }

  aplicarConfigControles(opts: {
    sensGeral: number;
    sensAds: number;
    sensHorizontal: number;
    sensVertical: number;
    inverterY: boolean;
    deadzoneGamepad: number;
    aceleracaoToque: number;
  }): void {
    this.sensibilidadeMult = Math.max(0.4, Math.min(2.5, opts.sensGeral));
    this.sensAdsMult = Math.max(0.3, Math.min(1.5, opts.sensAds));
    this.sensHorizMult = Math.max(0.5, Math.min(1.8, opts.sensHorizontal));
    this.sensVertMult = Math.max(0.5, Math.min(1.8, opts.sensVertical));
    this.inverterY = opts.inverterY;
    this.deadzoneGamepad = Math.max(0.05, Math.min(0.35, opts.deadzoneGamepad));
    this.aceleracaoToque = Math.max(0, Math.min(1.0, opts.aceleracaoToque));
  }

  definirBloqueadoPorUi(bloqueado: boolean): void {
    this.bloqueadoPorUi = bloqueado;
    if (bloqueado) {
      this.limparEstados();
    }
  }

  definirSensibilidade(valor: number): void {
    const clamped = Math.max(0.4, Math.min(2.5, Math.round(valor * 20) / 20));
    this.sensibilidadeMult = clamped;
    try {
      window.localStorage.setItem(STORAGE_KEY_SENS, String(clamped));
    } catch {
      // Ignora caso localStorage esteja bloqueado
    }
  }

  private carregarSensibilidade(): void {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY_SENS);
      if (saved) {
        const parsed = Number.parseFloat(saved);
        if (Number.isFinite(parsed) && parsed >= 0.4 && parsed <= 2.5) {
          this.sensibilidadeMult = parsed;
        }
      }
    } catch {
      // Fallback para 1.0
    }
  }

  private readonly onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (this.bloqueadoPorUi) return;
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    this.callbacks.onPrimeiroInteracao();

    if (code === 'KeyP' || code === 'Escape') {
      this.callbacks.onPausar();
      return;
    }
    if (code === 'KeyR') {
      this.callbacks.onReiniciar();
      return;
    }
    if (code === 'KeyM') {
      this.callbacks.onAlternarMudo();
      return;
    }
    if (code === 'KeyK') {
      this.callbacks.onAlternarMiraAssistida();
      return;
    }
    if (code === 'Tab' || code === 'KeyX') {
      e.preventDefault();
      this.callbacks.onCiclarArma(1);
      return;
    }
    if (code.startsWith('Digit')) {
      const idx = Number.parseInt(code.slice(5), 10) - 1;
      const arsenalAtivo = obterArsenalAtivo();
      if (idx >= 0 && idx < arsenalAtivo.length) {
        this.callbacks.onSelecionarArma(arsenalAtivo[idx].id);
        return;
      }
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyC' || code === 'Space') {
      this.deslizePendente = true;
    }

    this.teclas.add(code);
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.teclas.delete(e.code);
  };

  private readonly onMouseDown = (e: MouseEvent) => {
    this.callbacks.onPrimeiroInteracao();
    if (e.button === 0) {
      this.mouseAtirando = true;
      this.mouseArrastando = true;
      this.ultimoMouseX = e.clientX;
      this.ultimoMouseY = e.clientY;
    } else if (e.button === 2) {
      this.mouseMirando = true;
    }
  };

  private readonly onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseAtirando = false;
      this.mouseArrastando = false;
    } else if (e.button === 2) {
      this.mouseMirando = false;
    }
  };

  private readonly onMouseMove = (e: MouseEvent) => {
    if (document.pointerLockElement === this.canvas) {
      this.deltaYawPendente += e.movementX * this.sensibilidadeMouse;
      this.deltaPitchPendente += e.movementY * this.sensibilidadeMouse;
    } else if (this.mouseArrastando) {
      const dx = e.clientX - this.ultimoMouseX;
      const dy = e.clientY - this.ultimoMouseY;
      this.ultimoMouseX = e.clientX;
      this.ultimoMouseY = e.clientY;
      this.arrastoYawPendente += dx * this.sensibilidadeArrasto;
      this.arrastoPitchPendente += dy * this.sensibilidadeArrasto;
    }
  };

  private readonly onBlur = () => {
    this.limparEstados();
  };

  private readonly onVisibility = () => {
    if (document.hidden) {
      this.limparEstados();
    }
  };

  private readonly onWheel = (e: WheelEvent) => {
    if (this.bloqueadoPorUi) return;
    if (Math.abs(e.deltaY) < 4) return;
    this.callbacks.onCiclarArma(e.deltaY > 0 ? 1 : -1);
  };

  private registrarEventos(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  definirAnalogicoToque(x: number, y: number): void {
    this.toqueMoverX = Math.max(-1, Math.min(1, x));
    this.toqueMoverY = Math.max(-1, Math.min(1, y));
    const ativo = Math.hypot(this.toqueMoverX, this.toqueMoverY) > 0.12;
    if (ativo && !this.ultimoAnalogicoAtivo && this.telemetria) {
      this.telemetria.toque.toquesAnalogico++;
    }
    this.ultimoAnalogicoAtivo = ativo;
  }

  definirTiroToque(ativo: boolean): void {
    if (ativo) {
      this.callbacks.onPrimeiroInteracao();
      if (!this.toqueAtirando && this.telemetria) this.telemetria.toque.toquesDisparo++;
    }
    this.toqueAtirando = ativo;
  }

  definirMiraAdsToque(ativo: boolean): void {
    if (ativo) {
      this.callbacks.onPrimeiroInteracao();
      if (!this.toqueMirandoAds && this.telemetria) this.telemetria.toque.toquesAds++;
    }
    this.toqueMirandoAds = ativo;
  }

  acionarDeslizeToque(): void {
    this.callbacks.onPrimeiroInteracao();
    if (this.telemetria) this.telemetria.toque.toquesDeslize++;
    this.deslizePendente = true;
  }

  iniciarMiraToque(pointerId: number, clientX: number, clientY: number): void {
    this.callbacks.onPrimeiroInteracao();
    if (this.toqueMiraAtivo) return;
    this.toqueMiraAtivo = true;
    this.toqueMiraId = pointerId;
    this.ultimoToqueX = clientX;
    this.ultimoToqueY = clientY;
  }

  moverMiraToque(pointerId: number, clientX: number, clientY: number): void {
    if (!this.toqueMiraAtivo || this.toqueMiraId !== pointerId) return;
    const dx = clientX - this.ultimoToqueX;
    const dy = clientY - this.ultimoToqueY;
    this.ultimoToqueX = clientX;
    this.ultimoToqueY = clientY;
    this.telemetria?.registrarDragToque(dx, dy);
    // Guarda bruto para aplicar aceleração de velocidade no lerFrame(dt)
    this.toquePxYawPendente += dx;
    this.toquePxPitchPendente += dy;
  }

  encerrarMiraToque(pointerId: number): void {
    if (this.toqueMiraId === pointerId) {
      this.toqueMiraAtivo = false;
      this.toqueMiraId = null;
    }
  }

  solicitarPointerLock(): void {
    try {
      if (this.canvas.requestPointerLock && document.pointerLockElement !== this.canvas) {
        this.canvas.requestPointerLock();
      }
    } catch {
      // Alguns webviews/iframes bloqueiam pointer lock; arrasto continua funcionando
    }
  }

  sairPointerLock(): void {
    try {
      if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch {
      // Ignora erro caso já tenha saído
    }
  }

  limparEstados(): void {
    this.teclas.clear();
    this.mouseAtirando = false;
    this.mouseMirando = false;
    this.mouseArrastando = false;
    this.toqueMoverX = 0;
    this.toqueMoverY = 0;
    this.toqueAtirando = false;
    this.toqueMirandoAds = false;
    this.toqueMiraAtivo = false;
    this.toqueMiraId = null;
    this.deltaYawPendente = 0;
    this.deltaPitchPendente = 0;
    this.toquePxYawPendente = 0;
    this.toquePxPitchPendente = 0;
    this.arrastoYawPendente = 0;
    this.arrastoPitchPendente = 0;
    this.toqueSmoothYaw = 0;
    this.toqueSmoothPitch = 0;
    this.deslizePendente = false;
  }

  lerFrame(dt: number): ComandosFrame {
    let moverX = this.toqueMoverX;
    let moverY = this.toqueMoverY;

    if (this.teclas.has('KeyA') || this.teclas.has('ArrowLeft')) moverX -= 1;
    if (this.teclas.has('KeyD') || this.teclas.has('ArrowRight')) moverX += 1;
    if (this.teclas.has('KeyW') || this.teclas.has('ArrowUp')) moverY += 1;
    if (this.teclas.has('KeyS') || this.teclas.has('ArrowDown')) moverY -= 1;

    // Mouse com Pointer Lock (imediato, zero atraso)
    let deltaYaw = this.deltaYawPendente * this.sensibilidadeMult;
    let deltaPitch = this.deltaPitchPendente * this.sensibilidadeMult;
    this.deltaYawPendente = 0;
    this.deltaPitchPendente = 0;

    // Toque / arrasto com aceleração de velocidade + micro-amortecimento anti-jitter
    const rawToqueYaw =
      calcularAceleracaoToque(
        this.toquePxYawPendente,
        dt,
        this.sensibilidadeToque * this.sensibilidadeMult,
        this.aceleracaoToque,
      ) + this.arrastoYawPendente * this.sensibilidadeMult;
    const rawToquePitch =
      calcularAceleracaoToque(
        this.toquePxPitchPendente,
        dt,
        this.sensibilidadeToque * this.sensibilidadeMult,
        this.aceleracaoToque,
      ) + this.arrastoPitchPendente * this.sensibilidadeMult;
    this.toquePxYawPendente = 0;
    this.toquePxPitchPendente = 0;
    this.arrastoYawPendente = 0;
    this.arrastoPitchPendente = 0;

    const blendSmooth = 1 - Math.exp(-28 * Math.max(0.001, dt));
    this.toqueSmoothYaw += (rawToqueYaw - this.toqueSmoothYaw) * blendSmooth;
    this.toqueSmoothPitch += (rawToquePitch - this.toqueSmoothPitch) * blendSmooth;
    deltaYaw += this.toqueSmoothYaw;
    deltaPitch += this.toqueSmoothPitch;
    if (Math.abs(this.toqueSmoothYaw) < 0.00005) this.toqueSmoothYaw = 0;
    if (Math.abs(this.toqueSmoothPitch) < 0.00005) this.toqueSmoothPitch = 0;

    if (this.teclas.has('KeyQ')) deltaYaw -= this.sensibilidadeTecladoGiro * this.sensibilidadeMult * dt;
    if (this.teclas.has('KeyE')) deltaYaw += this.sensibilidadeTecladoGiro * this.sensibilidadeMult * dt;

    let atirar = this.mouseAtirando || this.toqueAtirando || this.teclas.has('KeyF');
    let mirandoAds =
      this.mouseMirando ||
      this.toqueMirandoAds ||
      this.teclas.has('KeyV') ||
      this.teclas.has('KeyZ');
    let deslizar = this.deslizePendente;
    this.deslizePendente = false;

    // Suporte a Controle (Gamepad API) com curva de resposta exponencial
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = pads.find((p) => p && p.connected);
      if (pad) {
        this.telemetria?.registrarGamepadFrame({
          id: pad.id,
          mapping: pad.mapping,
          eixos: pad.axes,
          qtdBotoes: pad.buttons.length,
          algumBotaoPressionado: pad.buttons.some((b) => b.pressed || b.value > 0.35),
        });
        const lx = calcularCurvaRespostaGamepad(pad.axes[0] ?? 0, this.deadzoneGamepad, 1.35);
        const ly = -calcularCurvaRespostaGamepad(pad.axes[1] ?? 0, this.deadzoneGamepad, 1.35);
        const rx = calcularCurvaRespostaGamepad(pad.axes[2] ?? 0, this.deadzoneGamepad, 1.9);
        const ry = calcularCurvaRespostaGamepad(pad.axes[3] ?? 0, this.deadzoneGamepad, 1.9);

        if (Math.abs(lx) > Math.abs(moverX)) moverX = lx;
        if (Math.abs(ly) > Math.abs(moverY)) moverY = ly;
        deltaYaw += rx * this.sensibilidadeGamepad * this.sensibilidadeMult * dt;
        deltaPitch += ry * this.sensibilidadeGamepad * 0.72 * this.sensibilidadeMult * dt;

        const lt = (pad.buttons[6]?.value ?? 0) > 0.35 || pad.buttons[6]?.pressed;
        if (lt) mirandoAds = true;

        const rt = (pad.buttons[7]?.value ?? 0) > 0.35 || pad.buttons[7]?.pressed;
        if (rt) atirar = true;

        const slidePressed = Boolean(
          pad.buttons[0]?.pressed || pad.buttons[1]?.pressed || pad.buttons[4]?.pressed,
        );
        if (slidePressed && !this.gamepadSlideAntes) {
          deslizar = true;
        }
        this.gamepadSlideAntes = slidePressed;

        const cicloPressed = Boolean(pad.buttons[3]?.pressed || pad.buttons[5]?.pressed);
        if (cicloPressed && !this.gamepadCicloAntes) {
          this.callbacks.onCiclarArma(1);
        }
        this.gamepadCicloAntes = cicloPressed;

        const pausePressed = Boolean(pad.buttons[9]?.pressed);
        if (pausePressed && !this.gamepadPauseAntes) {
          this.callbacks.onPausar();
        }
        this.gamepadPauseAntes = pausePressed;
      } else if (this.telemetria && this.telemetria.gamepad.conectadoAgora) {
        this.telemetria.gamepad.conectadoAgora = false;
      }
    }

    // Aplica multiplicadores de eixo, inversão Y e sensibilidade ADS
    const multAds = mirandoAds ? this.sensAdsMult : 1.0;
    deltaYaw *= this.sensHorizMult * multAds;
    deltaPitch *= this.sensVertMult * multAds * (this.inverterY ? -1 : 1);

    return {
      moverX: Math.max(-1, Math.min(1, moverX)),
      moverY: Math.max(-1, Math.min(1, moverY)),
      deltaYaw,
      deltaPitch,
      atirar,
      mirandoAds,
      deslizar,
    };
  }

  descartar(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.sairPointerLock();
  }
}
