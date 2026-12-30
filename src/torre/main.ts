import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BONUS_CURA_PROXIMO_ANDAR,
  CONFIG,
  CONFIG_CHEFE_5,
  EstadoJogo,
  FaseChefe5,
  IdAndar,
  IdArma,
  OBSTACULO_PLATAFORMA_CHEFE_5,
  ResultadoAvaliacaoMira,
  avaliarAlinhamentoMira,
  calcularCorrecaoRotacional,
  calcularDanoArma,
  calcularFatorFriccaoMira,
  ciclarArmaAtivaId,
  escolherArquetipoAndar,
  obterConfigAndar,
  obterNomeInimigo,
  obterProximoAndar,
  podeSpawnarInimigo,
  verificarResultadoAndar,
} from './regras';
import { construirSala, SalaConstruida, TemaSala } from './sala';
import { CONFIG_TEMAS_SALA } from './temasSala';
import { ChefeAndar5, ID_ALVO_CHEFE_5, Z_CHEFE_5 } from './chefe5';
import { Jogador } from './jogador';
import { ArmaPistola } from './arma';
import { GerenciadorInimigos } from './inimigo';
import { SistemaCalor } from './calor';
import { AudioTorre } from './audio';
import { GerenciadorControles } from './controles';
import { TelemetriaSessao, coletarInfoDispositivo } from './telemetria';
import { GerenciadorAliados3D } from './aliado3d';
import type { EventoSalaCoop, MensagemClienteCoop, SnapshotSalaCoop } from './coopProtocolo';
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
  sanitizarConfiguracoes,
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
  andarId: IdAndar;
  andarNumero: number;
  andarNome: string;
  andarSubtitulo: string;
  andarEhChefe: boolean;
  andarCorHex: string;
  proximoAndarId: IdAndar | null;
  proximoAndarNome: string | null;
  modoCampanha: boolean;
  chefeVida: number;
  chefeVidaMax: number;
  chefeFase: FaseChefe5;
  chefeAbertura: number;
  chefeAvisoAtaque: boolean;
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
  private readonly maxAniso: number;

  private sala: SalaConstruida;
  private chefe5: ChefeAndar5 | null = null;
  private readonly jogador = new Jogador();
  private readonly arma: ArmaPistola;
  private readonly inimigos: GerenciadorInimigos;
  private readonly calor = new SistemaCalor();
  private readonly audio = new AudioTorre();
  readonly controles: GerenciadorControles;

  private estado: EstadoJogo = 'title';
  private andarAtualId: IdAndar = 'b1';
  private modoCampanha = true;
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
  private chefeAtaqueTimer = 2.6;
  private chefeAvisoAtivo = false;
  private chefeTorretaLado: 'esquerda' | 'direita' = 'esquerda';
  private readonly _baseCorLuz = new THREE.Color();
  private readonly _baseCorEmissivo = new THREE.Color();
  private readonly _baseCorFog = new THREE.Color();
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
  private readonly telemetria = new TelemetriaSessao();
  private readonly gpuRenderer: string;
  private readonly aliados3d: GerenciadorAliados3D;
  private modoCoop = false;
  private coopMeuId: string | null = null;
  private coopSnapshot: SnapshotSalaCoop | null = null;
  private coopAbatido = false;
  private coopOnEstadoJogador?: (estado: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    armaId: IdArma;
    deslizando: boolean;
    calorPct: number;
  }) => void;
  private coopOnTiroJogador?: (
    payload: Omit<Extract<MensagemClienteCoop, { tipo: 'player:tiro' }>, 'tipo'>
  ) => void;

  constructor(container: HTMLElement, onHUD: (snap: SnapshotHUD) => void) {
    this.container = container;
    this.onHUD = onHUD;
    this.config = carregarConfiguracoesSalvas();
    const glInfo = MotorTorreVermelha.detectarGpu();
    this.isSoftwareGl = glInfo.isSoftwareGl;
    this.gpuRenderer = glInfo.gpuRenderer;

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

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.sala = construirSala(this.scene, this.maxAniso, this.isSoftwareGl, 'b1');
    this.atualizarCoresBaseTema('b1');
    this.arma = new ArmaPistola(this.camera, this.scene);
    this.inimigos = new GerenciadorInimigos(this.scene, this.isSoftwareGl);
    this.aliados3d = new GerenciadorAliados3D(this.scene);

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

    this.controles.definirTelemetria(this.telemetria);
    this.aplicarConfiguracoes(this.config, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.onResize);
    window.addEventListener('error', this.onWindowError);
    window.addEventListener('unhandledrejection', this.onUnhandledRejection);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.sincronizarDatasetEstado();
    this.posicionarCameraTitulo(0);
    this.emitirHUD(true);

    this.lastNow = performance.now();
    this.ultimoRenderFrameMs = this.lastNow;
    this.loop();
  }

  private readonly onWindowError = (e: ErrorEvent) => {
    this.telemetria.registrarErro(`window.error: ${e.message || 'erro desconhecido'}`);
  };

  private readonly onUnhandledRejection = (e: PromiseRejectionEvent) => {
    this.telemetria.registrarErro(`unhandledrejection: ${String(e.reason)}`);
  };

  private readonly onContextLost = () => {
    this.telemetria.registrarErro('WebGL context lost');
  };

  gerarLogTxt(): string {
    const cfgAndar = obterConfigAndar(this.andarAtualId);
    const dispositivo = coletarInfoDispositivo({
      gpuRenderer: this.gpuRenderer,
      webgl2Ativo: this.renderer.capabilities.isWebGL2,
      isSoftwareGl: this.isSoftwareGl,
      maxAnisotropia: this.maxAniso,
      pixelRatioEfetivo: this.renderer.getPixelRatio(),
      sombrasAtivas: this.renderer.shadowMap.enabled,
    });
    return this.telemetria.gerarRelatorioTxt(
      dispositivo,
      {
        estado: this.estado,
        andarId: cfgAndar.id,
        andarNome: cfgAndar.nome,
        vida: Math.round(this.jogador.vida),
        abates: this.abates,
        abatesMeta: cfgAndar.metaAbates,
        inimigosAtivos: this.inimigos.quantidadeVivos,
        calorPercentual: this.calor.bonusPercentual,
        armaId: this.arma.armaId,
        chefeVida: this.chefe5 ? Math.round(this.chefe5.estado.vida) : null,
        chefeFase: this.chefe5 ? this.chefe5.estado.fase : null,
        tempoPartidaSeg: this.tempoPartida,
      },
      this.config,
    );
  }

  private static detectarGpu(): { isSoftwareGl: boolean; gpuRenderer: string } {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return { isSoftwareGl: true, gpuRenderer: 'WebGL2 indisponível' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      isSoftwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
      gpuRenderer: gpu,
    };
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

  private atualizarCoresBaseTema(tema: TemaSala): void {
    const cfgTema = CONFIG_TEMAS_SALA[tema];
    this._baseCorLuz.setHex(cfgTema.corLuzes[0]);
    this._baseCorEmissivo.setHex(cfgTema.corEmissivo);
    this._baseCorFog.setHex(cfgTema.corFog);
  }

  private garantirTemaSala(tema: TemaSala): void {
    if (this.sala.tema === tema) return;
    this.sala.descartar();
    this.sala = construirSala(this.scene, this.maxAniso, this.isSoftwareGl, tema);
    this.atualizarCoresBaseTema(tema);
    this.sala.aplicarGraficos({
      qualidadeSombras: this.config.qualidadeSombras,
      luzesDinamicas: this.config.luzesDinamicas,
      fumacaCones: this.config.fumacaCones,
      isSoftwareGl: this.isSoftwareGl,
    });
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = calcularDensidadeNeblina(this.config.neblinaAtmosferica);
      this.scene.fog.color.copy(this._baseCorFog);
    }
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private descartarChefe5(): void {
    if (this.chefe5) {
      this.chefe5.descartar();
      this.chefe5 = null;
    }
    this.chefeAvisoAtivo = false;
  }

  private garantirChefe5(exibir: boolean): void {
    if (exibir) {
      if (!this.chefe5) {
        this.chefe5 = new ChefeAndar5(this.scene, this.isSoftwareGl, Z_CHEFE_5);
      } else {
        this.chefe5.resetar();
      }
      this.chefeAtaqueTimer = 2.8;
      this.chefeAvisoAtivo = false;
    } else {
      this.descartarChefe5();
    }
  }

  selecionarAndar(id: IdAndar): void {
    const cfgAndar = obterConfigAndar(id);
    this.andarAtualId = cfgAndar.id;
    this.garantirTemaSala(cfgAndar.temaSala);
    if (this.estado === 'title') {
      this.garantirChefe5(cfgAndar.ehChefe);
    }
    this.emitirHUD(true);
  }

  iniciarPartida(tentarPointerLock = true, desbloquearAudio = true): void {
    this.iniciarAndar(this.andarAtualId, this.modoCampanha, tentarPointerLock, desbloquearAudio, false);
  }

  iniciarAndar(
    id: IdAndar,
    modoCampanha = true,
    tentarPointerLock = true,
    desbloquearAudio = true,
    preservarProgressoCampanha = false,
  ): void {
    if (desbloquearAudio) {
      this.audio.desbloquear();
    }
    const cfgAndar = obterConfigAndar(id);
    this.andarAtualId = cfgAndar.id;
    this.modoCampanha = modoCampanha;
    this.garantirTemaSala(cfgAndar.temaSala);

    const vidaAnterior = this.jogador.vida;
    const danoRecebidoAnterior = this.jogador.danoRecebidoTotal;
    const armaAnterior = this.arma.armaId;

    this.estado = 'playing';
    this.sincronizarDatasetEstado();

    this.jogador.resetar();
    if (preservarProgressoCampanha) {
      this.jogador.vida = Math.min(CONFIG.vidaMaxima, Math.max(1, vidaAnterior + BONUS_CURA_PROXIMO_ANDAR));
      this.jogador.danoRecebidoTotal = danoRecebidoAnterior;
      this.arma.resetar(armaAnterior);
    } else {
      this.calor.resetar();
      this.arma.resetar('ar04');
    }

    this.inimigos.limpar();
    this.controles.limparEstados();
    this.garantirChefe5(cfgAndar.ehChefe);

    this.abates = 0;
    this.abatesEmMovimento = 0;
    this.ordemSpawn = 0;
    this.spawnTimer = cfgAndar.ehChefe ? 2.4 : CONFIG.tempoEntreSpawns;
    if (!preservarProgressoCampanha) {
      this.tempoPartida = 0;
    }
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

    for (const pos of cfgAndar.spawnsIniciais) {
      this.inimigos.spawnar(escolherArquetipoAndar(cfgAndar.id, this.ordemSpawn++), this.jogador.pos, pos);
    }
    this.arma.viewModel.visible = true;
    this.telemetria.registrarInicioAndar(cfgAndar.id, cfgAndar.nome);

    if (tentarPointerLock && !('ontouchstart' in window)) {
      this.controles.solicitarPointerLock();
    }

    this.emitirHUD(true);
  }

  avancarProximoAndar(tentarPointerLock = true): void {
    const prox = obterProximoAndar(this.andarAtualId);
    if (!prox) {
      this.iniciarAndar('b1', true, tentarPointerLock, true, false);
      return;
    }
    this.iniciarAndar(prox.id, true, tentarPointerLock, true, true);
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
    this.garantirChefe5(obterConfigAndar(this.andarAtualId).ehChefe);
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

  aplicarConfiguracoesCompletas(entrada: unknown): void {
    const objeto =
      entrada && typeof entrada === 'object' && !Array.isArray(entrada)
        ? (entrada as Partial<ConfiguracoesJogo>)
        : null;
    const sanitizada = sanitizarConfiguracoes(objeto);
    this.aplicarConfiguracoes(sanitizada, true);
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
      this.sala.luzElevador.color.copy(this._baseCorLuz);
      this.sala.faixaAlertaMaterial.emissive.copy(this._baseCorEmissivo);
      this.sala.faixaAlertaMaterial.emissiveIntensity = 1.25;
    }

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setRGB(
        Math.min(1, this._baseCorFog.r + this.pulsoLuzDano * 0.16 + this.pulsoLuzCalor * 0.08),
        Math.min(1, this._baseCorFog.g + this.pulsoLuzCalor * 0.045),
        this._baseCorFog.b,
      );
    }

    if (this.estado === 'title') {
      this.tempoMenu += dt;
      this.posicionarCameraTitulo(this.tempoMenu);
      if (this.chefe5) {
        this.chefe5.atualizar(dt, this.camera.position, this.camera);
      }
      return;
    }

    if (this.estado !== 'playing') {
      return;
    }

    const cfgAndar = obterConfigAndar(this.andarAtualId);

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

    if (this.chefe5 && !this.chefe5.estado.derrotado) {
      const avChefe = avaliarAlinhamentoMira(
        ID_ALVO_CHEFE_5,
        this.jogador.pos.x,
        this.jogador.pos.y,
        this.jogador.pos.z,
        this.jogador.yaw,
        this.jogador.pitch,
        this.chefe5.centro.x,
        this.chefe5.centro.y,
        this.chefe5.centro.z,
        coneAssist * 1.2,
        0.075,
      );
      if (avChefe && (!melhorAlvoMira || avChefe.angulo < melhorAlvoMira.angulo)) {
        this._losDir.subVectors(this.chefe5.centro, this.jogador.pos);
        const distChefe = this._losDir.length();
        this._losDir.divideScalar(Math.max(0.001, distChefe));
        this.raycasterLoS.set(this.jogador.pos, this._losDir);
        this.raycasterLoS.far = Math.max(0.2, distChefe - 1.6);
        const hitsObs = this.raycasterLoS.intersectObjects(this.sala.colisoresRaycast, false);
        if (hitsObs.length === 0) {
          melhorAlvoMira = avChefe;
        }
      }
    }

    this.alvoNaMira = melhorAlvoMira ? melhorAlvoMira.estado : 'nenhum';
    if (melhorAlvoMira) {
      if (melhorAlvoMira.id === ID_ALVO_CHEFE_5) {
        this.alvoNaMiraNome = 'Sistema Central';
      } else {
        const iniMira = this.inimigos.ativos.find((i) => i.id === melhorAlvoMira!.id);
        this.alvoNaMiraNome = iniMira ? obterNomeInimigo(iniMira.arquetipo) : '';
      }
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
        moverX: this.modoCoop && this.coopAbatido ? 0 : entrada.moverX,
        moverY: this.modoCoop && this.coopAbatido ? 0 : entrada.moverY,
        deltaYaw: yawAplicado,
        deltaPitch: pitchAplicado,
        mirandoAds: this.modoCoop && this.coopAbatido ? false : this.mirandoAds,
        fovAds: cfgArma.fovAds,
        fovBase: this.config.fovBase,
        fovDinamico: this.config.fovDinamico,
        fovAdsZoom: this.config.fovAdsZoom,
        balancoCamera: this.config.balancoCamera,
        tremorCamera: this.config.tremorCamera,
        deslizar: this.modoCoop && this.coopAbatido ? false : entrada.deslizar,
      },
      this.camera,
      this.chefe5 && !this.chefe5.estado.derrotado ? [OBSTACULO_PLATAFORMA_CHEFE_5] : undefined,
    );
    if (mov.iniciouDeslize) {
      this.audio.tocarDeslize();
    }

    if (this.modoCoop && this.coopOnEstadoJogador) {
      this.coopOnEstadoJogador({
        x: this.jogador.pos.x,
        y: this.jogador.pos.y,
        z: this.jogador.pos.z,
        yaw: this.jogador.yaw,
        pitch: this.jogador.pitch,
        armaId: cfgArma.id,
        deslizando: this.jogador.deslizando,
        calorPct: this.calor.bonusPercentual,
      });
    }

    const caiuCalor = this.calor.atualizar(dt, this.jogador.emMovimentoParaCalor);
    if (caiuCalor) {
      this.audio.tocarQuedaCalor();
    }

    // Disparo da arma ativa (suporta 6 bagos simultâneos na SG-12 e pontos fracos do Chefe 5)
    if (entrada.atirar && !(this.modoCoop && this.coopAbatido)) {
      const alvos = this.inimigos.vivosParaRaycast.map((i) => ({
        id: i.id,
        centro: i.centro,
        meshAlvo: i.grupo,
      }));
      if (this.chefe5 && !this.chefe5.estado.derrotado) {
        alvos.push({
          id: ID_ALVO_CHEFE_5,
          centro: this.chefe5.centro,
          meshAlvo: this.chefe5.grupo,
        });
      }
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
          let acertouPontoFracoChefe = false;
          for (const ac of tiro.acertos) {
            if (ac.inimigoId === ID_ALVO_CHEFE_5 && this.chefe5 && !this.chefe5.estado.derrotado) {
              const pf = Boolean(ac.pontoFraco);
              const vulneravel = pf && this.chefe5.estado.abertura >= 0.45;
              if (vulneravel) acertouPontoFracoChefe = true;
              if (this.modoCoop) {
                this.coopOnTiroJogador?.({
                  armaId: cfgArma.id,
                  origemX: this.camera.position.x,
                  origemY: this.camera.position.y,
                  origemZ: this.camera.position.z,
                  dirX: 0,
                  dirY: 0,
                  dirZ: -1,
                  acertouChefe: true,
                  pontoFracoChefe: vulneravel,
                });
                if (vulneravel) {
                  this.ultimoEventoCalor = 'CRÍTICO';
                  this.criticoCalorFlash = Math.max(this.criticoCalorFlash, 0.55);
                }
              } else {
                const resChefe = this.chefe5.aplicarDano(danoPorProjetil, pf);
                this.telemetria.registrarAcertoChefe(
                  cfgAndar.id,
                  cfgAndar.nome,
                  vulneravel,
                  resChefe.danoAplicado,
                );
                if (resChefe.derrotadoAgora) {
                  this.abateFlash = 1;
                  this.criticoCalorFlash = 1;
                  this.pulsoLuzCalor = 1;
                  this.hitstopTimer = 0.09;
                  this.ultimoEventoCalor = 'NÚCLEO DESTRUÍDO';
                  this.arma.emitirOndaChoque(this.chefe5.centro, CONFIG_CHEFE_5.corPontoFraco, this.camera);
                  this.arma.emitirFaiscas(this.chefe5.centro, 42, CONFIG_CHEFE_5.corPontoFraco);
                  this.audio.tocarAbate(true);
                } else if (vulneravel) {
                  this.ultimoEventoCalor = `CRÍTICO · ${resChefe.danoAplicado}`;
                  this.criticoCalorFlash = Math.max(this.criticoCalorFlash, 0.55);
                }
              }
            } else {
              danoPorInimigo.set(ac.inimigoId, (danoPorInimigo.get(ac.inimigoId) ?? 0) + danoPorProjetil);
            }
          }

          this.acertoFlash = 1;
          this.audio.tocarAcerto(acertouPontoFracoChefe || this.calor.bonus >= 0.3 || cfgArma.id === 'sr20');

          for (const [inimigoId, danoTotal] of danoPorInimigo) {
            if (this.modoCoop) {
              this.coopOnTiroJogador?.({
                armaId: cfgArma.id,
                origemX: this.camera.position.x,
                origemY: this.camera.position.y,
                origemZ: this.camera.position.z,
                dirX: 0,
                dirY: 0,
                dirZ: -1,
                alvoInimigoId: inimigoId,
              });
              const resVis = this.inimigos.aplicarDano(inimigoId, 0, this.jogador.pos);
              if (resVis.pos) {
                this.arma.emitirFaiscas(resVis.pos, 8, 0xffc83d);
              }
            } else {
              const res = this.inimigos.aplicarDano(inimigoId, danoTotal, this.jogador.pos);
              if (res.morreu) {
                this.abates += 1;
                const emMov = this.jogador.emMovimentoParaCalor;
                if (emMov) this.abatesEmMovimento += 1;
                const subiuCalor = this.calor.registrarAbate(emMov);
                this.telemetria.registrarAbate(cfgAndar.id, cfgAndar.nome, this.calor.bonusPercentual);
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
        } else if (this.modoCoop) {
          this.coopOnTiroJogador?.({
            armaId: cfgArma.id,
            origemX: this.camera.position.x,
            origemY: this.camera.position.y,
            origemZ: this.camera.position.z,
            dirX: 0,
            dirY: 0,
            dirZ: -1,
          });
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

    if (this.modoCoop && this.coopSnapshot) {
      this.aliados3d.sincronizar(this.coopSnapshot.jogadores, this.coopMeuId, dt);
      this.inimigos.sincronizarRede(dt, this.coopSnapshot.inimigos, this.camera);
      if (this.chefe5 && this.coopSnapshot.chefe) {
        this.chefe5.atualizar(dt, this.jogador.pos, this.camera);
        this.chefe5.aplicarEstadoRede(
          this.coopSnapshot.chefe.vida,
          this.coopSnapshot.chefe.vidaMax,
          this.coopSnapshot.chefe.abertura,
          this.coopSnapshot.chefe.avisoAtaque,
        );
      }
      return;
    }

    // Spawn de inimigos conforme o andar (ou drones Vespa de escolta no Chefe 5)
    this.spawnTimer -= dt;
    if (cfgAndar.ehChefe) {
      const limiteEscolta =
        this.chefe5 && this.chefe5.estado.vida <= this.chefe5.estado.vidaMax * 0.5 ? 2 : 1;
      if (
        this.chefe5 &&
        !this.chefe5.estado.derrotado &&
        this.spawnTimer <= 0 &&
        this.inimigos.quantidadeVivos < limiteEscolta
      ) {
        this.inimigos.spawnar('drone', this.jogador.pos);
        this.spawnTimer = 6.5;
      }
    } else if (
      this.spawnTimer <= 0 &&
      podeSpawnarInimigo(this.inimigos.quantidadeVivos, this.abates, cfgAndar.maxAtivos, cfgAndar.metaAbates)
    ) {
      this.inimigos.spawnar(escolherArquetipoAndar(cfgAndar.id, this.ordemSpawn++), this.jogador.pos);
      this.spawnTimer = CONFIG.tempoEntreSpawns;
    }

    // Atualização e ataque telegrafado das torretas do Chefe 5
    if (this.chefe5 && !this.chefe5.estado.derrotado) {
      this.chefe5.atualizar(dt, this.jogador.pos, this.camera);
      this.chefeAtaqueTimer -= dt;
      const avisoAgora = this.chefeAtaqueTimer <= 0.72 && this.chefeAtaqueTimer > 0;
      if (avisoAgora && !this.chefeAvisoAtivo) {
        this.audio.tocarAvisoAtaque();
      }
      this.chefeAvisoAtivo = avisoAgora;
      this.chefe5.definirAvisoAtaque(avisoAgora);

      if (this.chefeAtaqueTimer <= 0) {
        const origem = this.chefe5.obterPosicaoTorreta(this.chefeTorretaLado);
        this.chefeTorretaLado = this.chefeTorretaLado === 'esquerda' ? 'direita' : 'esquerda';
        this.chefe5.acionarDisparoTorreta();
        this.arma.emitirTracadorExterno(origem, this.jogador.pos.clone());
        this.arma.emitirFaiscas(origem, 8, 0xffd045);

        // Checa se jogador está atrás de pilar/barreira (cobertura bloqueia o tiro)
        this._losDir.subVectors(this.jogador.pos, origem);
        const distTiro = this._losDir.length();
        this._losDir.divideScalar(Math.max(0.001, distTiro));
        this.raycasterLoS.set(origem, this._losDir);
        this.raycasterLoS.far = Math.max(0.2, distTiro - 0.35);
        const coberto = this.raycasterLoS.intersectObjects(this.sala.colisoresRaycast, false).length > 0;

        if (!coberto && !this.jogador.deslizando) {
          const levou = this.jogador.receberDano(CONFIG.danoInimigo);
          if (levou) {
            this.telemetria.registrarDanoJogador(cfgAndar.id, cfgAndar.nome, CONFIG.danoInimigo, 'torreta_chefe5');
            this.pulsoLuzDano = 1;
            this.arma.acionarFlinchDano();
            const dx = origem.x - this.jogador.pos.x;
            const dz = origem.z - this.jogador.pos.z;
            const angMundo = Math.atan2(-dx, -dz);
            this.ultimoAnguloDanoDeg = (-(angMundo - this.jogador.yaw) * 180) / Math.PI;
            this.audio.tocarDanoJogador();
            this.hitstopTimer = 0.048;
          }
        }
        this.chefeAtaqueTimer = this.chefe5.estado.vida <= this.chefe5.estado.vidaMax * 0.5 ? 2.5 : 3.4;
        this.chefeAvisoAtivo = false;
        this.chefe5.definirAvisoAtaque(false);
      }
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
        this.telemetria.registrarDanoJogador(cfgAndar.id, cfgAndar.nome, evt.dano, 'inimigo');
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

    // Verifica avanço de andar, vitória ou derrota
    const chefeDerrotado = Boolean(this.chefe5?.estado.derrotado);
    const outcome = verificarResultadoAndar(
      this.jogador.vida,
      this.abates,
      cfgAndar,
      chefeDerrotado,
      this.modoCampanha,
    );
    if (outcome !== 'playing') {
      this.telemetria.registrarResultadoAndar(cfgAndar.id, cfgAndar.nome, outcome);
      this.estado = outcome;
      this.controles.sairPointerLock();
      this.controles.limparEstados();
      this.audio.tocarResultado(outcome === 'victory' || outcome === 'floor_clear');
      this.sincronizarDatasetEstado();
      this.emitirHUD(true);
    }
  }

  private emitirHUD(forcar = false): void {
    if (!forcar && this.estado === this.estadoEnviado && this.hudTimer < 0.075) return;
    this.hudTimer = 0;
    this.estadoEnviado = this.estado;

    const cfgAndar = obterConfigAndar(this.andarAtualId);
    const proxAndar = obterProximoAndar(this.andarAtualId);
    const avisoInimigoProximo =
      this.chefeAvisoAtivo || this.inimigos.ativos.some((e) => e.estado === 'aviso');

    this.onHUD({
      estado: this.estado,
      vida: Math.round(this.jogador.vida),
      abates: this.abates,
      abatesMeta: cfgAndar.metaAbates,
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
      andarId: cfgAndar.id,
      andarNumero: cfgAndar.numero,
      andarNome: cfgAndar.nome,
      andarSubtitulo: cfgAndar.subtitulo,
      andarEhChefe: cfgAndar.ehChefe,
      andarCorHex: cfgAndar.corDestaqueHex,
      proximoAndarId: proxAndar?.id ?? null,
      proximoAndarNome: proxAndar?.nome ?? null,
      modoCampanha: this.modoCampanha,
      chefeVida: this.chefe5 ? Math.round(this.chefe5.estado.vida) : 0,
      chefeVidaMax: this.chefe5 ? this.chefe5.estado.vidaMax : CONFIG_CHEFE_5.vidaMax,
      chefeFase: this.chefe5 ? this.chefe5.estado.fase : 'fechado',
      chefeAbertura: this.chefe5 ? this.chefe5.estado.abertura : 0,
      chefeAvisoAtaque: this.chefeAvisoAtivo,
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
    if (this.estado === 'playing') {
      const cfgAndarFrame = obterConfigAndar(this.andarAtualId);
      this.telemetria.registrarFrameJogo(rawDt * 1000, cfgAndarFrame.id, cfgAndarFrame.nome);
    }
    this.atualizarSimulacao(dt);
    this.renderer.render(this.scene, this.camera);
    this.emitirHUD(false);

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  definirCallbacksCoop(callbacks: {
    onEstadoJogador?: (estado: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      armaId: IdArma;
      deslizando: boolean;
      calorPct: number;
    }) => void;
    onTiroJogador?: (
      payload: Omit<Extract<MensagemClienteCoop, { tipo: 'player:tiro' }>, 'tipo'>
    ) => void;
  }): void {
    this.coopOnEstadoJogador = callbacks.onEstadoJogador;
    this.coopOnTiroJogador = callbacks.onTiroJogador;
  }

  aplicarEstadoCoop(snapshot: SnapshotSalaCoop, meuId: string): void {
    const faseAnterior = this.coopSnapshot?.fase ?? null;
    const andarAnterior = this.andarAtualId;
    this.modoCoop = true;
    this.coopMeuId = meuId;
    this.coopSnapshot = snapshot;

    const eu = snapshot.jogadores.find((j) => j.id === meuId);
    if (eu) {
      this.jogador.vida = eu.vida;
      this.coopAbatido = eu.abatido;
    }
    this.abates = snapshot.abates;

    if (snapshot.andarId !== andarAnterior) {
      this.selecionarAndar(snapshot.andarId);
    }

    if (snapshot.fase === 'playing' && faseAnterior !== 'playing') {
      const cfgAndar = obterConfigAndar(snapshot.andarId);
      this.estado = 'playing';
      this.jogador.resetar();
      if (eu) {
        this.jogador.pos.x = eu.x;
        this.jogador.pos.z = eu.z;
        this.jogador.vida = eu.vida;
      }
      this.arma.resetar(this.arma.armaId);
      this.arma.viewModel.visible = true;
      this.controles.limparEstados();
      this.inimigos.limpar();
      this.aliados3d.limpar();
      this.garantirChefe5(cfgAndar.ehChefe);
      this.calor.resetar();
      this.abatesEmMovimento = 0;
      this.tempoPartida = 0;
      this.ultimoEventoCalor = '';
      this.audio.desbloquear();
      this.telemetria.registrarInicioAndar(snapshot.andarId, cfgAndar.nome);
      this.sincronizarDatasetEstado();
      this.emitirHUD(true);
    } else if (
      (snapshot.fase === 'floor_clear' || snapshot.fase === 'victory' || snapshot.fase === 'defeat') &&
      faseAnterior === 'playing'
    ) {
      this.estado = snapshot.fase;
      this.controles.sairPointerLock();
      this.controles.limparEstados();
      this.audio.tocarResultado(snapshot.fase === 'victory' || snapshot.fase === 'floor_clear');
      this.sincronizarDatasetEstado();
      this.emitirHUD(true);
    }
  }

  aplicarEventoCoop(ev: EventoSalaCoop): void {
    if (!this.modoCoop) return;
    if (ev.evento === 'inimigo_morto') {
      const ehMeu = ev.jogadorId === this.coopMeuId;
      if (ehMeu) {
        const emMov = this.jogador.emMovimentoParaCalor;
        if (emMov) this.abatesEmMovimento += 1;
        this.calor.registrarAbate(emMov);
        this.abateFlash = 1;
        this.criticoCalorFlash = Math.max(this.criticoCalorFlash, emMov ? 1 : 0.4);
        this.pulsoLuzCalor = emMov ? 0.9 : 0.35;
        this.ultimoEventoCalor = emMov ? '+10% CALOR · ABATE' : 'ABATE CONFIRMADO';
        this.audio.tocarAbate(emMov);
      }
      if (ev.pos) {
        this.arma.emitirOndaChoque(new THREE.Vector3(ev.pos.x, ev.pos.y, ev.pos.z), ehMeu ? 0xffc83d : 0xff4536, this.camera);
        this.arma.emitirFaiscas(new THREE.Vector3(ev.pos.x, ev.pos.y, ev.pos.z), 18, 0xffd045);
      }
      return;
    }

    if (ev.evento === 'dano_jogador' && ev.jogadorId === this.coopMeuId) {
      this.pulsoLuzDano = 1;
      this.arma.acionarFlinchDano();
      if (ev.pos) {
        const dx = ev.pos.x - this.jogador.pos.x;
        const dz = ev.pos.z - this.jogador.pos.z;
        const angMundo = Math.atan2(-dx, -dz);
        this.ultimoAnguloDanoDeg = (-(angMundo - this.jogador.yaw) * 180) / Math.PI;
      } else {
        this.ultimoAnguloDanoDeg = 0;
      }
      this.audio.tocarDanoJogador();
      return;
    }

    if (ev.evento === 'chefe_ataque' && ev.pos) {
      const origem = new THREE.Vector3(ev.pos.x, ev.pos.y, ev.pos.z);
      this.arma.emitirFaiscas(origem, 10, 0xffd045);
      this.chefe5?.acionarDisparoTorreta();
      if (ev.jogadorId === this.coopMeuId) {
        this.arma.emitirTracadorExterno(origem, this.jogador.pos.clone());
      }
      return;
    }

    if (ev.evento === 'reanimado' && ev.jogadorId === this.coopMeuId) {
      this.coopAbatido = false;
      this.audio.tocarResultado(true);
      this.ultimoEventoCalor = 'REANIMADO!';
      this.criticoCalorFlash = 0.85;
      return;
    }

    if (ev.evento === 'tiro_aliado' && ev.pos) {
      const origem = new THREE.Vector3(ev.pos.x, ev.pos.y - 0.15, ev.pos.z);
      this.arma.emitirFaiscas(origem, 3, 0xffd045);
    }
  }

  sairDoCoop(): void {
    this.modoCoop = false;
    this.coopMeuId = null;
    this.coopSnapshot = null;
    this.coopAbatido = false;
    this.aliados3d.limpar();
    this.inimigos.limpar();
    this.voltarAoTitulo();
  }

  descartar(): void {
    this.desmontado = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('error', this.onWindowError);
    window.removeEventListener('unhandledrejection', this.onUnhandledRejection);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.controles.descartar();
    this.arma.descartar(this.scene, this.camera);
    this.inimigos.descartar();
    this.aliados3d.descartar();
    this.descartarChefe5();
    this.sala.descartar();
    this.audio.descartar();
    this.envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
