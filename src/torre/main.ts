import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CONFIG,
  EstadoJogo,
  IdArma,
  ResultadoAvaliacaoMira,
  avaliarAlinhamentoMira,
  calcularCorrecaoRotacional,
  calcularDanoArma,
  calcularFatorFriccaoMira,
  ciclarArmaAtivaId,
  escolherArquetipoEtapa1,
  obterNomeInimigo,
  podeSpawnarInimigo,
  verificarResultadoPartida,
} from './regras';
import { construirSala, SalaConstruida } from './sala';
import { Jogador } from './jogador';
import { ArmaPistola } from './arma';
import { GerenciadorInimigos } from './inimigo';
import { SistemaCalor } from './calor';
import { AudioTorre } from './audio';
import { GerenciadorControles } from './controles';
import {
  CONFIG_PADRAO,
  ConfiguracoesJogo,
  IdBlocoHud,
  OffsetHud,
  PresetGrafico,
  PresetHud,
  aplicarOffsetHud,
  aplicarPresetGrafico,
  aplicarPresetHud,
  atualizarCampoConfig,
  calcularDensidadeNeblina,
  calcularFatorParticulas,
  calcularPixelRatioEfetivo,
  carregarConfiguracoesSalvas,
  clonarOffsetsHudPadrao,
  restaurarHudPadrao,
  salvarConfiguracoes,
} from './configuracoes';

export interface SnapshotHUD {
  estado: EstadoJogo;
  vida: number;
  abates: number;
  abatesMeta: number;
  abatesEmMovimento: number;
  inimigosAtivos: number;
  calorPercentual: number;
  calorMaximoPercentual: number;
  calorNiveis: number;
  calorProgressoDecaimento: number;
  calorFlashSubida: number;
  calorFlashQueda: number;
  danoAtual: number;
  danoRecebidoTotal: number;
  emMovimento: boolean;
  deslizando: boolean;
  recargaDeslizeFracao: number;
  flashDano: number;
  ultimoAnguloDanoDeg: number | null;
  acertoFlash: number;
  abateFlash: number;
  criticoCalorFlash: number;
  ultimoEventoCalor: string;
  tempoPartida: number;
  fps: number;
  miraAssistida: boolean;
  mirandoAds: boolean;
  lunetaAtiva: boolean;
  armaId: IdArma;
  armaCodigo: string;
  armaNome: string;
  armaCategoria: string;
  armaProjeteis: number;
  alvoNaMira: 'nenhum' | 'assistido' | 'travado';
  alvoNaMiraNome: string;
  sensibilidadeMira: number;
  mutado: boolean;
  avisoInimigoProximo: boolean;
  config: ConfiguracoesJogo;
}

export class MotorTorreVermelha {
  private readonly container: HTMLElement;
  private readonly onHUD: (snap: SnapshotHUD) => void;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly envRT: THREE.WebGLRenderTarget;

  private readonly sala: SalaConstruida;
  private readonly jogador = new Jogador();
  private readonly arma: ArmaPistola;
  private readonly inimigos: GerenciadorInimigos;
  private readonly calor = new SistemaCalor();
  private readonly audio = new AudioTorre();
  readonly controles: GerenciadorControles;

  private estado: EstadoJogo = 'title';
  private abates = 0;
  private abatesEmMovimento = 0;
  private ordemSpawn = 0;
  private spawnTimer: number = CONFIG.tempoSpawnInicial;
  private tempoPartida = 0;
  private tempoMenu = 0;
  private hitstopTimer = 0;
  private acertoFlash = 0;
  private abateFlash = 0;
  private criticoCalorFlash = 0;
  private ultimoEventoCalor = '';
  private ultimoAnguloDanoDeg: number | null = null;
  private pulsoLuzDano = 0;
  private pulsoLuzCalor = 0;
  private miraAssistida = true;
  private mirandoAds = false;
  private alvoNaMira: 'nenhum' | 'assistido' | 'travado' = 'nenhum';
  private alvoNaMiraNome = '';
  private readonly raycasterLoS = new THREE.Raycaster();
  private readonly _losDir = new THREE.Vector3();

  private frameId = 0;
  private desmontado = false;
  private lastNow = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsAtual = 60;
  private hudTimer = 0;
  private estadoEnviado: EstadoJogo = 'title';
  private ultimoRenderFrameMs = 0;
  private config: ConfiguracoesJogo;
  private ultimaEscalaAplicada = -1;
  private ultimoUsarSombras = false;

  constructor(container: HTMLElement, onHUD: (snap: SnapshotHUD) => void) {
    this.container = container;
    this.onHUD = onHUD;
    this.config = carregarConfiguracoesSalvas();
    this.isSoftwareGl = MotorTorreVermelha.detectarSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.config.brilhoExposicao;
    this.renderer.setPixelRatio(
      calcularPixelRatioEfetivo(window.devicePixelRatio || 1, this.config.escalaResolucao, this.isSoftwareGl),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.config.qualidadeSombras !== 'desligado';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.config.fovBase, width / height, 0.1, 80);
    this.scene.add(this.camera);

    // Reflexões metálicas procedurais via RoomEnvironment (contida para destacar luz vermelha)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = this.config.reflexosAmbiente;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.sala = construirSala(this.scene, maxAniso, this.isSoftwareGl);
    this.arma = new ArmaPistola(this.camera, this.scene);
    this.inimigos = new GerenciadorInimigos(this.scene, this.isSoftwareGl);

    this.controles = new GerenciadorControles(this.renderer.domElement, {
      onPausar: () => {
        if (this.estado === 'playing') this.pausar();
        else if (this.estado === 'paused') this.retomar();
      },
      onReiniciar: () => {
        if (this.estado !== 'title') this.iniciarPartida(false);
      },
      onAlternarMudo: () => {
        this.alternarMudo();
      },
      onAlternarMiraAssistida: () => {
        this.alternarMiraAssistida();
      },
      onSelecionarArma: (id) => {
        if (this.estado === 'playing') this.selecionarArma(id);
      },
      onCiclarArma: (passo) => {
        if (this.estado === 'playing') this.ciclarArma(passo);
      },
      onPrimeiroInteracao: () => {
        this.audio.desbloquear();
      },
    });

    this.aplicarConfiguracoes(this.config, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.onResize);
    this.sincronizarDatasetEstado();
    this.posicionarCameraTitulo(0);
    this.emitirHUD(true);

    this.lastNow = performance.now();
    this.ultimoRenderFrameMs = this.lastNow;
    this.loop();
  }

  private static detectarSoftwareGl(): boolean {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private readonly onResize = () => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private sincronizarDatasetEstado(): void {
    if (this.estado === 'victory' || this.estado === 'defeat') {
      document.body.dataset.state = 'gameover';
      document.body.dataset.outcome = this.estado;
    } else {
      document.body.dataset.state = this.estado;
      delete document.body.dataset.outcome;
    }
  }

  iniciarPartida(tentarPointerLock = true, desbloquearAudio = true): void {
    if (desbloquearAudio) {
      this.audio.desbloquear();
    }
    this.estado = 'playing';
    this.sincronizarDatasetEstado();

    this.jogador.resetar();
    this.calor.resetar();
    this.arma.resetar('ar04');
    this.inimigos.limpar();
    this.controles.limparEstados();

    this.abates = 0;
    this.abatesEmMovimento = 0;
    this.ordemSpawn = 0;
    this.spawnTimer = 0.25;
    this.tempoPartida = 0;
    this.hitstopTimer = 0;
    this.acertoFlash = 0;
    this.abateFlash = 0;
    this.criticoCalorFlash = 0;
    this.ultimoEventoCalor = '';
    this.ultimoAnguloDanoDeg = null;
    this.pulsoLuzDano = 0;
    this.pulsoLuzCalor = 0;
    this.mirandoAds = false;
    this.alvoNaMira = 'nenhum';
    this.alvoNaMiraNome = '';

    // Etapa 1: 2 Sentinelas flanqueando 1 Pesado à frente da barreira central
    this.inimigos.spawnar(escolherArquetipoEtapa1(this.ordemSpawn++), this.jogador.pos, { x: -2.2, z: 4.4 });
    this.inimigos.spawnar(escolherArquetipoEtapa1(this.ordemSpawn++), this.jogador.pos, { x: 0.0, z: 1.9 });
    this.inimigos.spawnar(escolherArquetipoEtapa1(this.ordemSpawn++), this.jogador.pos, { x: 2.2, z: 3.3 });
    this.spawnTimer = CONFIG.tempoEntreSpawns;
    this.arma.viewModel.visible = true;

    if (tentarPointerLock && !('ontouchstart' in window)) {
      this.controles.solicitarPointerLock();
    }

    this.emitirHUD(true);
  }

  pausar(): void {
    if (this.estado !== 'playing') return;
    this.estado = 'paused';
    this.controles.sairPointerLock();
    this.controles.limparEstados();
    this.sincronizarDatasetEstado();
    this.emitirHUD(true);
  }

  retomar(): void {
    if (this.estado !== 'paused') return;
    this.audio.desbloquear();
    this.estado = 'playing';
    this.lastNow = performance.now();
    this.sincronizarDatasetEstado();
    this.emitirHUD(true);
  }

  voltarAoTitulo(): void {
    this.estado = 'title';
    this.controles.sairPointerLock();
    this.controles.limparEstados();
    this.inimigos.limpar();
    this.sincronizarDatasetEstado();
    this.emitirHUD(true);
  }

  alternarMudo(): void {
    this.audio.desbloquear();
    const mutado = !this.config.mutado;
    this.atualizarConfiguracao('mutado', mutado);
  }

  alternarMiraAssistida(): void {
    this.atualizarConfiguracao('miraAssistida', !this.config.miraAssistida);
  }

  definirSensibilidadeMira(valor: number): void {
    this.atualizarConfiguracao('sensGeral', valor);
  }

  definirPainelConfigAberto(aberto: boolean): void {
    this.controles.definirBloqueadoPorUi(aberto);
  }

  get configuracoes(): ConfiguracoesJogo {
    return this.config;
  }

  atualizarConfiguracao<K extends keyof ConfiguracoesJogo>(chave: K, valor: ConfiguracoesJogo[K]): void {
    const nova = atualizarCampoConfig(this.config, chave, valor);
    this.aplicarConfiguracoes(nova, true);
  }

  definirPresetGrafico(preset: Exclude<PresetGrafico, 'personalizado'>): void {
    const nova = aplicarPresetGrafico(this.config, preset);
    this.aplicarConfiguracoes(nova, true);
  }

  definirPresetHud(preset: Exclude<PresetHud, 'personalizado'>): void {
    const nova = aplicarPresetHud(this.config, preset);
    this.aplicarConfiguracoes(nova, true);
  }

  atualizarOffsetHud(bloco: IdBlocoHud, offset: OffsetHud): void {
    const nova = aplicarOffsetHud(this.config, bloco, offset);
    this.aplicarConfiguracoes(nova, true);
  }

  redefinirHud(): void {
    const nova = restaurarHudPadrao(this.config);
    this.aplicarConfiguracoes(nova, true);
  }

  restaurarConfiguracoesPadrao(): void {
    this.aplicarConfiguracoes({ ...CONFIG_PADRAO, hudOffsets: clonarOffsetsHudPadrao() }, true);
  }

  private aplicarConfiguracoes(cfg: ConfiguracoesJogo, persistir: boolean): void {
    this.config = cfg;
    if (persistir) {
      salvarConfiguracoes(cfg);
    }

    this.miraAssistida = cfg.miraAssistida;
    this.audio.definirVolumeMestre(cfg.volumeMestre);
    this.audio.definirMutado(cfg.mutado);

    this.controles.aplicarConfigControles({
      sensGeral: cfg.sensGeral,
      sensAds: cfg.sensAds,
      sensHorizontal: cfg.sensHorizontal,
      sensVertical: cfg.sensVertical,
      inverterY: cfg.inverterY,
      deadzoneGamepad: cfg.deadzoneGamepad,
      aceleracaoToque: cfg.aceleracaoToque,
    });

    this.renderer.toneMappingExposure = cfg.brilhoExposicao;
    const usarSombras = !this.isSoftwareGl && cfg.qualidadeSombras !== 'desligado';
    if (this.ultimaEscalaAplicada !== cfg.escalaResolucao || this.ultimoUsarSombras !== usarSombras) {
      this.ultimaEscalaAplicada = cfg.escalaResolucao;
      this.ultimoUsarSombras = usarSombras;
      this.renderer.setPixelRatio(
        calcularPixelRatioEfetivo(window.devicePixelRatio || 1, cfg.escalaResolucao, this.isSoftwareGl),
      );
      this.renderer.shadowMap.enabled = usarSombras;
      this.renderer.setSize(
        Math.max(1, this.container.clientWidth),
        Math.max(1, this.container.clientHeight),
      );
    }

    this.scene.environmentIntensity = cfg.reflexosAmbiente;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = calcularDensidadeNeblina(cfg.neblinaAtmosferica);
    }

    this.sala.aplicarGraficos({
      qualidadeSombras: cfg.qualidadeSombras,
      luzesDinamicas: cfg.luzesDinamicas,
      fumacaCones: cfg.fumacaCones,
      isSoftwareGl: this.isSoftwareGl,
    });

    this.arma.aplicarPreferencias({
      vmOffsetX: cfg.vmOffsetX,
      vmOffsetY: cfg.vmOffsetY,
      vmOffsetZ: cfg.vmOffsetZ,
      vmEscala: cfg.vmEscala,
      vmLado: cfg.vmLado,
      vmOscilacao: cfg.vmOscilacao,
      fatorParticulas: calcularFatorParticulas(cfg.efeitosParticulas),
      feixesLaser: cfg.feixesLaser,
    });

    this.inimigos.aplicarGraficos({
      ragdollFisico: cfg.ragdollFisico,
      feixesLaser: cfg.feixesLaser,
    });

    // Prévia instantânea de FOV e viewmodel mesmo com o jogo pausado ou na tela título
    if (this.estado === 'paused') {
      this.camera.fov = cfg.fovBase;
      this.camera.updateProjectionMatrix();
      this.arma.atualizar(0, 0, false, this.calor.bonus, 0, 0, false);
    } else if (this.estado === 'title') {
      this.camera.fov = cfg.fovBase;
      this.camera.updateProjectionMatrix();
    }

    this.emitirHUD(true);
  }

  selecionarArma(id: IdArma): void {
    if (this.arma.selecionarArma(id)) {
      this.audio.tocarTrocaArma();
      this.emitirHUD(true);
    }
  }

  ciclarArma(passo: number): void {
    const prox = ciclarArmaAtivaId(this.arma.armaId, passo);
    this.selecionarArma(prox);
  }

  private posicionarCameraTitulo(t: number): void {
    // Enquadramento cinematográfico destacando passarela, barreiras Jersey, balizadores e porta B1
    const cx = Math.sin(t * 0.24) * 2.1;
    const cz = 5.4 + Math.cos(t * 0.18) * 1.2;
    const cy = 2.05 + Math.sin(t * 0.4) * 0.12;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, 2.25, -13.5);
    this.arma.viewModel.visible = false;
  }

  private atualizarSimulacao(dt: number): void {
    // Pulso ambiente industrial nas luzes vermelhas do elevador + picos de dano/Calor
    this.pulsoLuzDano = Math.max(0, this.pulsoLuzDano - dt * 2.6);
    this.pulsoLuzCalor = Math.max(0, this.pulsoLuzCalor - dt * 2.4);

    const tempoSec = performance.now() * 0.001;
    this.sala.atualizar(dt, tempoSec);

    const baseElev = 20 + Math.sin(tempoSec * 2.8) * 3.8;
    this.sala.luzElevador.intensity = baseElev + this.pulsoLuzDano * 24 + this.pulsoLuzCalor * 18;
    if (this.pulsoLuzCalor > 0.05) {
      this.sala.luzElevador.color.setRGB(1.0, 0.08 + this.pulsoLuzCalor * 0.56, 0.05);
      this.sala.faixaAlertaMaterial.emissive.setRGB(0.95, 0.05 + this.pulsoLuzCalor * 0.45, 0.03);
      this.sala.faixaAlertaMaterial.emissiveIntensity = 1.25 + this.pulsoLuzCalor * 1.4;
    } else if (this.pulsoLuzDano > 0.05) {
      this.sala.luzElevador.color.setRGB(1.0, 0.03, 0.02);
      this.sala.faixaAlertaMaterial.emissive.setHex(0xff1008);
      this.sala.faixaAlertaMaterial.emissiveIntensity = 1.25 + this.pulsoLuzDano * 1.8;
    } else {
      this.sala.luzElevador.color.setHex(0xff1a10);
      this.sala.faixaAlertaMaterial.emissive.setHex(0xe6120a);
      this.sala.faixaAlertaMaterial.emissiveIntensity = 1.25;
    }

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setRGB(
        0.067 + this.pulsoLuzDano * 0.16 + this.pulsoLuzCalor * 0.08,
        0.047 + this.pulsoLuzCalor * 0.045,
        0.067,
      );
    }

    if (this.estado === 'title') {
      this.tempoMenu += dt;
      this.posicionarCameraTitulo(this.tempoMenu);
      return;
    }

    if (this.estado !== 'playing') {
      return;
    }

    this.acertoFlash = Math.max(0, this.acertoFlash - dt * 5.2);
    this.abateFlash = Math.max(0, this.abateFlash - dt * 3.1);
    this.criticoCalorFlash = Math.max(0, this.criticoCalorFlash - dt * 1.35);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.arma.atualizar(dt * 0.25, this.jogador.velocidadeHorizontal, this.jogador.deslizando, this.calor.bonus);
      return;
    }

    this.tempoPartida += dt;

    const entrada = this.controles.lerFrame(dt);
    this.mirandoAds = entrada.mirandoAds && !this.jogador.deslizando;

    // Avaliação de mira: encontra o alvo mais alinhado dentro do cone frontal com linha de visão livre
    const cfgArma = this.arma.config;
    const coneAssist =
      CONFIG.coneMiraAssistidaRad * cfgArma.multiplicadorConeAssist * (this.mirandoAds ? 1.2 : 1.0);
    let melhorAlvoMira: ResultadoAvaliacaoMira | null = null;
    for (const ini of this.inimigos.ativos) {
      const av = avaliarAlinhamentoMira(
        ini.id,
        this.jogador.pos.x,
        this.jogador.pos.y,
        this.jogador.pos.z,
        this.jogador.yaw,
        this.jogador.pitch,
        ini.centro.x,
        ini.centro.y,
        ini.centro.z,
        coneAssist,
        0.055,
      );
      if (!av) continue;
      if (!melhorAlvoMira || av.angulo < melhorAlvoMira.angulo) {
        // Checa linha de visão contra pilares/barreiras
        this._losDir.subVectors(ini.centro, this.jogador.pos);
        const distAlvo = this._losDir.length();
        this._losDir.divideScalar(Math.max(0.001, distAlvo));
        this.raycasterLoS.set(this.jogador.pos, this._losDir);
        this.raycasterLoS.far = Math.max(0.2, distAlvo - 0.35);
        const hitsObs = this.raycasterLoS.intersectObjects(this.sala.colisoresRaycast, false);
        if (hitsObs.length === 0) {
          melhorAlvoMira = av;
        }
      }
    }

    this.alvoNaMira = melhorAlvoMira ? melhorAlvoMira.estado : 'nenhum';
    if (melhorAlvoMira) {
      const iniMira = this.inimigos.ativos.find((i) => i.id === melhorAlvoMira!.id);
      this.alvoNaMiraNome = iniMira ? obterNomeInimigo(iniMira.arquetipo) : '';
    } else {
      this.alvoNaMiraNome = '';
    }

    // 1. Fricção / Reticle Slowdown ao passar sobre o inimigo (escalado pela força da mira assistida)
    const forcaAssist = this.config.forcaMiraAssistida;
    const pesoAssist = Math.min(1, melhorAlvoMira ? melhorAlvoMira.peso * forcaAssist : 0);
    const fatorFriccao = calcularFatorFriccaoMira(
      pesoAssist,
      this.miraAssistida && forcaAssist > 0,
      this.mirandoAds,
    );
    let yawAplicado = entrada.deltaYaw * fatorFriccao;
    let pitchAplicado = entrada.deltaPitch * fatorFriccao;

    // 2. Rastreio Rotacional suave enquanto o jogador se move ou mira em ADS
    if (melhorAlvoMira && forcaAssist > 0) {
      const emMovOuAds =
        this.mirandoAds || Math.hypot(entrada.moverX, entrada.moverY) > 0.15;
      const corr = calcularCorrecaoRotacional(
        melhorAlvoMira.deltaYaw,
        melhorAlvoMira.deltaPitch,
        pesoAssist,
        emMovOuAds,
        dt,
        this.miraAssistida,
        this.mirandoAds,
      );
      // Inverte sinal porque Jogador faz `this.yaw -= deltaYaw` e `this.pitch -= deltaPitch`
      yawAplicado -= corr.yaw;
      pitchAplicado -= corr.pitch;
    }

    const mov = this.jogador.atualizar(
      dt,
      {
        moverX: entrada.moverX,
        moverY: entrada.moverY,
        deltaYaw: yawAplicado,
        deltaPitch: pitchAplicado,
        mirandoAds: this.mirandoAds,
        fovAds: cfgArma.fovAds,
        fovBase: this.config.fovBase,
        fovDinamico: this.config.fovDinamico,
        fovAdsZoom: this.config.fovAdsZoom,
        balancoCamera: this.config.balancoCamera,
        tremorCamera: this.config.tremorCamera,
        deslizar: entrada.deslizar,
      },
      this.camera,
    );
    if (mov.iniciouDeslize) {
      this.audio.tocarDeslize();
    }

    const caiuCalor = this.calor.atualizar(dt, this.jogador.emMovimentoParaCalor);
    if (caiuCalor) {
      this.audio.tocarQuedaCalor();
    }

    // Disparo da arma ativa (suporta 6 bagos simultâneos na SG-12)
    if (entrada.atirar) {
      const alvos = this.inimigos.vivosParaRaycast.map((i) => ({
        id: i.id,
        centro: i.centro,
        meshAlvo: i.grupo,
      }));
      const tiro = this.arma.tentarAtirar(
        this.camera,
        alvos,
        this.sala.colisoresRaycast,
        this.miraAssistida && forcaAssist > 0,
        this.mirandoAds,
      );
      if (tiro.atirou) {
        this.audio.tocarTiro(this.calor.bonus, cfgArma.id);
        this.jogador.adicionarTrauma(cfgArma.recuoCamera * (this.mirandoAds ? 0.65 : 1.0));
        this.jogador.aplicarRecuoPitch(cfgArma.recuoPitchRad * (this.mirandoAds ? 0.45 : 1.0));

        if (tiro.acertos.length > 0) {
          const danoPorProjetil = calcularDanoArma(cfgArma.id, this.calor.bonus);
          const danoPorInimigo = new Map<number, number>();
          for (const ac of tiro.acertos) {
            danoPorInimigo.set(ac.inimigoId, (danoPorInimigo.get(ac.inimigoId) ?? 0) + danoPorProjetil);
          }

          this.acertoFlash = 1;
          this.audio.tocarAcerto(this.calor.bonus >= 0.3 || cfgArma.id === 'sr20');

          for (const [inimigoId, danoTotal] of danoPorInimigo) {
            const res = this.inimigos.aplicarDano(inimigoId, danoTotal, this.jogador.pos);
            if (res.morreu) {
              this.abates += 1;
              const emMov = this.jogador.emMovimentoParaCalor;
              if (emMov) this.abatesEmMovimento += 1;
              const subiuCalor = this.calor.registrarAbate(emMov);
              const criticoCalor = emMov || this.calor.bonus >= 0.2;
              this.abateFlash = 1;
              this.hitstopTimer = criticoCalor ? 0.056 : 0.04;
              this.audio.tocarAbate(subiuCalor || criticoCalor);

              if (criticoCalor) {
                this.criticoCalorFlash = 1;
                this.pulsoLuzCalor = 1;
                this.ultimoEventoCalor =
                  subiuCalor && this.calor.bonusPercentual >= 50
                    ? 'CALOR MÁX · +50%'
                    : subiuCalor
                      ? `+10% CALOR · CRÍTICO`
                      : `CRÍTICO · +${this.calor.bonusPercentual}%`;
                this.jogador.aplicarKickCalor();
                this.arma.acionarPulsoCalor();
                if (res.pos) {
                  this.arma.emitirOndaChoque(res.pos, 0xffc83d, this.camera);
                  this.arma.emitirFaiscas(res.pos, 26, 0xffd045);
                }
              } else {
                this.jogador.adicionarTrauma(0.28);
                if (res.pos) {
                  this.arma.emitirOndaChoque(res.pos, 0xff3b30, this.camera);
                  this.arma.emitirFaiscas(res.pos, 16, 0xff4536);
                }
              }
            }
          }
        }
      }
    }

    this.arma.atualizar(
      dt,
      this.jogador.velocidadeHorizontal,
      this.jogador.deslizando,
      this.calor.bonus,
      yawAplicado,
      pitchAplicado,
      this.mirandoAds,
    );

    // Spawn de inimigos da Etapa 1 (Sentinela e Pesado, máximo 3 ativos, total 10)
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && podeSpawnarInimigo(this.inimigos.quantidadeVivos, this.abates)) {
      this.inimigos.spawnar(escolherArquetipoEtapa1(this.ordemSpawn++), this.jogador.pos);
      this.spawnTimer = CONFIG.tempoEntreSpawns;
    }

    // Atualização dos inimigos e peças de ragdoll
    const evt = this.inimigos.atualizar(dt, this.jogador.pos, this.camera);
    for (const pImpacto of evt.impactosRagdoll) {
      this.arma.emitirFaiscas(pImpacto, 4, 0xff7b42);
    }
    if (evt.iniciouAviso) {
      this.audio.tocarAvisoAtaque();
    }
    if (evt.iniciouInvestida) {
      this.audio.tocarDeslize();
      if (evt.posInvestida) {
        this.arma.emitirFaiscas(evt.posInvestida, 12, 0xffd029);
      }
    }
    if (evt.desferiuGolpe) {
      const levou = this.jogador.receberDano(evt.dano);
      if (levou) {
        this.pulsoLuzDano = 1;
        this.arma.acionarFlinchDano();
        if (evt.posAtacante) {
          const dx = evt.posAtacante.x - this.jogador.pos.x;
          const dz = evt.posAtacante.z - this.jogador.pos.z;
          const angMundo = Math.atan2(-dx, -dz);
          const relRad = angMundo - this.jogador.yaw;
          this.ultimoAnguloDanoDeg = (-relRad * 180) / Math.PI;
        } else {
          this.ultimoAnguloDanoDeg = 0;
        }
        this.audio.tocarDanoJogador();
        this.hitstopTimer = 0.052;
      }
    }

    // Verifica vitória (10 abates) ou derrota (0 vida)
    const outcome = verificarResultadoPartida(this.jogador.vida, this.abates);
    if (outcome !== 'playing') {
      this.estado = outcome;
      this.controles.sairPointerLock();
      this.controles.limparEstados();
      this.audio.tocarResultado(outcome === 'victory');
      this.sincronizarDatasetEstado();
      this.emitirHUD(true);
    }
  }

  private emitirHUD(forcar = false): void {
    if (!forcar && this.estado === this.estadoEnviado && this.hudTimer < 0.075) return;
    this.hudTimer = 0;
    this.estadoEnviado = this.estado;

    const avisoInimigoProximo = this.inimigos.ativos.some((e) => e.estado === 'aviso');

    this.onHUD({
      estado: this.estado,
      vida: Math.round(this.jogador.vida),
      abates: this.abates,
      abatesMeta: CONFIG.abatesVitoria,
      abatesEmMovimento: this.abatesEmMovimento,
      inimigosAtivos: this.inimigos.quantidadeVivos,
      calorPercentual: this.calor.bonusPercentual,
      calorMaximoPercentual: this.calor.bonusMaximoPercentual,
      calorNiveis: this.calor.niveisAtivos,
      calorProgressoDecaimento: this.calor.progressoDecaimento,
      calorFlashSubida: this.calor.flashSubida,
      calorFlashQueda: this.calor.flashQueda,
      danoAtual: calcularDanoArma(this.arma.armaId, this.calor.bonus) * this.arma.config.projeteis,
      danoRecebidoTotal: Math.round(this.jogador.danoRecebidoTotal),
      emMovimento: this.jogador.emMovimentoParaCalor,
      deslizando: this.jogador.deslizando,
      recargaDeslizeFracao: this.jogador.recargaDeslizeFracao,
      flashDano: this.jogador.intensidadeFlashDano,
      ultimoAnguloDanoDeg: this.ultimoAnguloDanoDeg,
      acertoFlash: this.acertoFlash,
      abateFlash: this.abateFlash,
      criticoCalorFlash: this.criticoCalorFlash,
      ultimoEventoCalor: this.ultimoEventoCalor,
      tempoPartida: this.tempoPartida,
      fps: this.fpsAtual,
      miraAssistida: this.miraAssistida,
      mirandoAds: this.mirandoAds,
      lunetaAtiva: this.arma.lunetaAtiva,
      armaId: this.arma.armaId,
      armaCodigo: this.arma.config.codigo,
      armaNome: this.arma.config.nome,
      armaCategoria: this.arma.config.categoria,
      armaProjeteis: this.arma.config.projeteis,
      alvoNaMira: this.alvoNaMira,
      alvoNaMiraNome: this.alvoNaMiraNome,
      sensibilidadeMira: this.config.sensGeral,
      mutado: this.config.mutado,
      avisoInimigoProximo,
      config: this.config,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.desmontado) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private readonly loop = () => {
    if (this.desmontado) return;
    const now = performance.now();

    // Limite de FPS configurável (apenas em GPUs; software WebGL já usa pacing via afterDraw)
    if (!this.isSoftwareGl && this.config.limiteFps > 0) {
      const intervaloMin = 1000 / this.config.limiteFps;
      if (now - this.ultimoRenderFrameMs < intervaloMin - 1.5) {
        this.frameId = requestAnimationFrame(this.loop);
        return;
      }
    }
    this.ultimoRenderFrameMs = now;

    const rawDt = Math.max(0.001, (now - this.lastNow) / 1000);
    this.lastNow = now;
    const dt = Math.min(rawDt, 0.05);

    this.fpsAccum += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.45) {
      this.fpsAtual = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    this.hudTimer += dt;
    this.atualizarSimulacao(dt);
    this.renderer.render(this.scene, this.camera);
    this.emitirHUD(false);

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  descartar(): void {
    this.desmontado = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    this.controles.descartar();
    this.arma.descartar(this.scene, this.camera);
    this.inimigos.descartar();
    this.sala.descartar();
    this.audio.descartar();
    this.envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
