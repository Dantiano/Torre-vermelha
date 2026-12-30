/**
 * Configurações puras de câmera, viewmodel, controles, gráficos, desempenho e jogabilidade.
 * Sem dependências de DOM ou Three.js para permitir testes unitários rápidos.
 */

export type PresetGrafico = 'baixo' | 'medio' | 'alto' | 'ultra' | 'personalizado';
export type QualidadeSombras = 'desligado' | 'media' | 'alta';
export type NivelNeblina = 'desligado' | 'baixa' | 'normal' | 'densa';
export type QualidadeParticulas = 'baixo' | 'medio' | 'alto';
export type LadoViewmodel = 'direita' | 'esquerda';
export type ModoControlesToque = 'auto' | 'sempre' | 'oculto';
export type EstiloReticulo = 'tatico' | 'cruz' | 'ponto';
export type CorReticulo = 'vermelho' | 'ambar' | 'branco' | 'verde';
export type LimiteFps = 0 | 30 | 60 | 90 | 120;
export type PresetHud = 'padrao' | 'compacto' | 'celular' | 'controle_tv' | 'minimalista' | 'personalizado';
export type PlataformaHud = 'desktop' | 'celular' | 'tablet' | 'tv';
export type PosicaoVidaHud = 'topo_esq' | 'base_esq' | 'topo_dir';
export type PosicaoCalorHud = 'topo_centro' | 'base_centro' | 'acima_mira';
export type PosicaoArmaHud = 'base_dir' | 'base_esq' | 'topo_dir';
export type IdBlocoHud = 'vida' | 'calor' | 'arma' | 'analogico' | 'acoes_toque';

export interface OffsetHud {
  x: number;
  y: number;
}

export type OffsetsHud = Record<IdBlocoHud, OffsetHud>;

export interface ContextoPlataformaHud {
  largura: number;
  altura: number;
  toque: boolean;
  gamepadAtivo: boolean;
}

export interface ConfiguracoesJogo {
  // Câmera & Viewmodel
  fovBase: number;
  fovDinamico: boolean;
  fovAdsZoom: number;
  vmOffsetX: number;
  vmOffsetY: number;
  vmOffsetZ: number;
  vmEscala: number;
  vmLado: LadoViewmodel;
  vmOscilacao: number;

  // Sensibilidade & Controles
  sensGeral: number;
  sensAds: number;
  sensHorizontal: number;
  sensVertical: number;
  inverterY: boolean;
  deadzoneGamepad: number;
  aceleracaoToque: number;
  controlesToqueAuto: ModoControlesToque;

  // Gráficos (Básicos e Avançados)
  presetGrafico: PresetGrafico;
  escalaResolucao: number;
  brilhoExposicao: number;
  qualidadeSombras: QualidadeSombras;
  neblinaAtmosferica: NivelNeblina;
  reflexosAmbiente: number;
  luzesDinamicas: boolean;
  efeitosParticulas: QualidadeParticulas;
  fumacaCones: boolean;
  feixesLaser: boolean;
  ragdollFisico: boolean;

  // Desempenho
  limiteFps: LimiteFps;
  mostrarFps: boolean;
  modoEconomia: boolean;

  // Jogabilidade & Áudio & Mira
  miraAssistida: boolean;
  forcaMiraAssistida: number;
  balancoCamera: number;
  tremorCamera: number;
  estiloReticulo: EstiloReticulo;
  corReticulo: CorReticulo;
  tamanhoReticulo: number;
  volumeMestre: number;
  mutado: boolean;
  mostrarDanoFlutuante: boolean;
  indicadorDanoDirecional: boolean;

  // HUD Personalizado (todas as plataformas)
  presetHud: PresetHud;
  hudEscala: number;
  hudOpacidade: number;
  hudMargemSegura: number;
  hudMostrarVida: boolean;
  hudMostrarAbates: boolean;
  hudMostrarCalor: boolean;
  hudMostrarArma: boolean;
  hudMostrarUtilitarios: boolean;
  hudMostrarAlvoNome: boolean;
  hudPosicaoVida: PosicaoVidaHud;
  hudPosicaoCalor: PosicaoCalorHud;
  hudPosicaoArma: PosicaoArmaHud;

  // HUD de Toque (celular / tablet)
  toqueEscala: number;
  toqueOpacidade: number;
  toqueMargemBorda: number;
  toqueInverterLados: boolean;
  toqueMostrarAds: boolean;
  toqueMostrarDeslize: boolean;
  toqueMostrarTrocaArma: boolean;

  // Ajuste fino de posição (arrastar-e-soltar)
  hudOffsets: OffsetsHud;
}

export const OFFSETS_HUD_PADRAO: OffsetsHud = {
  vida: { x: 0, y: 0 },
  calor: { x: 0, y: 0 },
  arma: { x: 0, y: 0 },
  analogico: { x: 0, y: 0 },
  acoes_toque: { x: 0, y: 0 },
};

export function clonarOffsetsHudPadrao(): OffsetsHud {
  return {
    vida: { x: 0, y: 0 },
    calor: { x: 0, y: 0 },
    arma: { x: 0, y: 0 },
    analogico: { x: 0, y: 0 },
    acoes_toque: { x: 0, y: 0 },
  };
}

export const STORAGE_KEY_CONFIG = 'torre_vermelha_config_v1';
export const STORAGE_KEY_SENS_LEGADO = 'torre_vermelha_sens';

export const CONFIG_PADRAO: ConfiguracoesJogo = {
  // Câmera & Viewmodel
  fovBase: 74,
  fovDinamico: true,
  fovAdsZoom: 1.0,
  vmOffsetX: 0,
  vmOffsetY: 0,
  vmOffsetZ: 0,
  vmEscala: 1.0,
  vmLado: 'direita',
  vmOscilacao: 1.0,

  // Sensibilidade & Controles
  sensGeral: 1.0,
  sensAds: 0.75,
  sensHorizontal: 1.0,
  sensVertical: 1.0,
  inverterY: false,
  deadzoneGamepad: 0.16,
  aceleracaoToque: 0.65,
  controlesToqueAuto: 'auto',

  // Gráficos
  presetGrafico: 'alto',
  escalaResolucao: 1.0,
  brilhoExposicao: 1.12,
  qualidadeSombras: 'media',
  neblinaAtmosferica: 'normal',
  reflexosAmbiente: 0.34,
  luzesDinamicas: true,
  efeitosParticulas: 'alto',
  fumacaCones: true,
  feixesLaser: true,
  ragdollFisico: true,

  // Desempenho
  limiteFps: 0,
  mostrarFps: true,
  modoEconomia: false,

  // Jogabilidade
  miraAssistida: true,
  forcaMiraAssistida: 1.0,
  balancoCamera: 1.0,
  tremorCamera: 1.0,
  estiloReticulo: 'tatico',
  corReticulo: 'vermelho',
  tamanhoReticulo: 1.0,
  volumeMestre: 1.0,
  mutado: false,
  mostrarDanoFlutuante: true,
  indicadorDanoDirecional: true,

  // HUD Personalizado
  presetHud: 'padrao',
  hudEscala: 1.0,
  hudOpacidade: 1.0,
  hudMargemSegura: 0,
  hudMostrarVida: true,
  hudMostrarAbates: true,
  hudMostrarCalor: true,
  hudMostrarArma: true,
  hudMostrarUtilitarios: true,
  hudMostrarAlvoNome: true,
  hudPosicaoVida: 'topo_esq',
  hudPosicaoCalor: 'topo_centro',
  hudPosicaoArma: 'base_dir',

  // HUD de Toque
  toqueEscala: 1.0,
  toqueOpacidade: 0.95,
  toqueMargemBorda: 20,
  toqueInverterLados: false,
  toqueMostrarAds: true,
  toqueMostrarDeslize: true,
  toqueMostrarTrocaArma: true,

  hudOffsets: clonarOffsetsHudPadrao(),
};

type CamposHudPreset = Pick<
  ConfiguracoesJogo,
  | 'hudEscala'
  | 'hudOpacidade'
  | 'hudMargemSegura'
  | 'hudMostrarVida'
  | 'hudMostrarAbates'
  | 'hudMostrarCalor'
  | 'hudMostrarArma'
  | 'hudMostrarUtilitarios'
  | 'hudMostrarAlvoNome'
  | 'hudPosicaoVida'
  | 'hudPosicaoCalor'
  | 'hudPosicaoArma'
  | 'toqueEscala'
  | 'toqueOpacidade'
  | 'toqueMargemBorda'
  | 'toqueMostrarAds'
  | 'toqueMostrarDeslize'
  | 'toqueMostrarTrocaArma'
>;

export const PRESETS_HUD: Record<Exclude<PresetHud, 'personalizado'>, CamposHudPreset> = {
  padrao: {
    hudEscala: 1.0,
    hudOpacidade: 1.0,
    hudMargemSegura: 0,
    hudMostrarVida: true,
    hudMostrarAbates: true,
    hudMostrarCalor: true,
    hudMostrarArma: true,
    hudMostrarUtilitarios: true,
    hudMostrarAlvoNome: true,
    hudPosicaoVida: 'topo_esq',
    hudPosicaoCalor: 'topo_centro',
    hudPosicaoArma: 'base_dir',
    toqueEscala: 1.0,
    toqueOpacidade: 0.95,
    toqueMargemBorda: 20,
    toqueMostrarAds: true,
    toqueMostrarDeslize: true,
    toqueMostrarTrocaArma: true,
  },
  compacto: {
    hudEscala: 0.85,
    hudOpacidade: 0.9,
    hudMargemSegura: 0,
    hudMostrarVida: true,
    hudMostrarAbates: true,
    hudMostrarCalor: true,
    hudMostrarArma: true,
    hudMostrarUtilitarios: true,
    hudMostrarAlvoNome: true,
    hudPosicaoVida: 'topo_esq',
    hudPosicaoCalor: 'topo_centro',
    hudPosicaoArma: 'base_dir',
    toqueEscala: 0.9,
    toqueOpacidade: 0.85,
    toqueMargemBorda: 14,
    toqueMostrarAds: true,
    toqueMostrarDeslize: true,
    toqueMostrarTrocaArma: true,
  },
  celular: {
    hudEscala: 0.9,
    hudOpacidade: 0.9,
    hudMargemSegura: 10,
    hudMostrarVida: true,
    hudMostrarAbates: true,
    hudMostrarCalor: true,
    hudMostrarArma: false,
    hudMostrarUtilitarios: true,
    hudMostrarAlvoNome: true,
    hudPosicaoVida: 'topo_esq',
    hudPosicaoCalor: 'topo_centro',
    hudPosicaoArma: 'base_dir',
    toqueEscala: 1.1,
    toqueOpacidade: 0.9,
    toqueMargemBorda: 24,
    toqueMostrarAds: true,
    toqueMostrarDeslize: true,
    toqueMostrarTrocaArma: true,
  },
  controle_tv: {
    hudEscala: 1.2,
    hudOpacidade: 0.95,
    hudMargemSegura: 28,
    hudMostrarVida: true,
    hudMostrarAbates: true,
    hudMostrarCalor: true,
    hudMostrarArma: true,
    hudMostrarUtilitarios: false,
    hudMostrarAlvoNome: true,
    hudPosicaoVida: 'topo_esq',
    hudPosicaoCalor: 'topo_centro',
    hudPosicaoArma: 'base_dir',
    toqueEscala: 1.0,
    toqueOpacidade: 0.9,
    toqueMargemBorda: 24,
    toqueMostrarAds: true,
    toqueMostrarDeslize: true,
    toqueMostrarTrocaArma: true,
  },
  minimalista: {
    hudEscala: 0.85,
    hudOpacidade: 0.7,
    hudMargemSegura: 4,
    hudMostrarVida: true,
    hudMostrarAbates: false,
    hudMostrarCalor: true,
    hudMostrarArma: false,
    hudMostrarUtilitarios: false,
    hudMostrarAlvoNome: false,
    hudPosicaoVida: 'topo_esq',
    hudPosicaoCalor: 'base_centro',
    hudPosicaoArma: 'base_dir',
    toqueEscala: 0.9,
    toqueOpacidade: 0.65,
    toqueMargemBorda: 16,
    toqueMostrarAds: true,
    toqueMostrarDeslize: true,
    toqueMostrarTrocaArma: true,
  },
};

export const CAMPOS_HUD_CHAVES: readonly (keyof CamposHudPreset)[] = [
  'hudEscala',
  'hudOpacidade',
  'hudMargemSegura',
  'hudMostrarVida',
  'hudMostrarAbates',
  'hudMostrarCalor',
  'hudMostrarArma',
  'hudMostrarUtilitarios',
  'hudMostrarAlvoNome',
  'hudPosicaoVida',
  'hudPosicaoCalor',
  'hudPosicaoArma',
  'toqueEscala',
  'toqueOpacidade',
  'toqueMargemBorda',
  'toqueMostrarAds',
  'toqueMostrarDeslize',
  'toqueMostrarTrocaArma',
];

export const IDS_BLOCOS_HUD: readonly IdBlocoHud[] = [
  'vida',
  'calor',
  'arma',
  'analogico',
  'acoes_toque',
];

type CamposGraficos = Pick<
  ConfiguracoesJogo,
  | 'escalaResolucao'
  | 'qualidadeSombras'
  | 'neblinaAtmosferica'
  | 'reflexosAmbiente'
  | 'luzesDinamicas'
  | 'efeitosParticulas'
  | 'fumacaCones'
  | 'feixesLaser'
  | 'ragdollFisico'
>;

export const PRESETS_GRAFICOS: Record<Exclude<PresetGrafico, 'personalizado'>, CamposGraficos> = {
  baixo: {
    escalaResolucao: 0.75,
    qualidadeSombras: 'desligado',
    neblinaAtmosferica: 'desligado',
    reflexosAmbiente: 0.12,
    luzesDinamicas: false,
    efeitosParticulas: 'baixo',
    fumacaCones: false,
    feixesLaser: false,
    ragdollFisico: false,
  },
  medio: {
    escalaResolucao: 0.9,
    qualidadeSombras: 'desligado',
    neblinaAtmosferica: 'baixa',
    reflexosAmbiente: 0.24,
    luzesDinamicas: true,
    efeitosParticulas: 'medio',
    fumacaCones: false,
    feixesLaser: true,
    ragdollFisico: true,
  },
  alto: {
    escalaResolucao: 1.0,
    qualidadeSombras: 'media',
    neblinaAtmosferica: 'normal',
    reflexosAmbiente: 0.34,
    luzesDinamicas: true,
    efeitosParticulas: 'alto',
    fumacaCones: true,
    feixesLaser: true,
    ragdollFisico: true,
  },
  ultra: {
    escalaResolucao: 1.25,
    qualidadeSombras: 'alta',
    neblinaAtmosferica: 'densa',
    reflexosAmbiente: 0.52,
    luzesDinamicas: true,
    efeitosParticulas: 'alto',
    fumacaCones: true,
    feixesLaser: true,
    ragdollFisico: true,
  },
};

export const CAMPOS_GRAFICOS_CHAVES: readonly (keyof CamposGraficos)[] = [
  'escalaResolucao',
  'qualidadeSombras',
  'neblinaAtmosferica',
  'reflexosAmbiente',
  'luzesDinamicas',
  'efeitosParticulas',
  'fumacaCones',
  'feixesLaser',
  'ragdollFisico',
];

export const CORES_RETICULO_HEX: Record<CorReticulo, string> = {
  vermelho: '#ff3b30',
  ambar: '#fbbf24',
  branco: '#f5f5f4',
  verde: '#4ade80',
};

function clampNum(val: unknown, min: number, max: number, fallback: number, step = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  const clamped = Math.max(min, Math.min(max, val));
  if (step > 0) {
    const rounded = Math.round(clamped / step) * step;
    return Math.max(min, Math.min(max, rounded));
  }
  return clamped;
}

function clampEnum<T extends string | number>(val: unknown, permitidos: readonly T[], fallback: T): T {
  return permitidos.includes(val as T) ? (val as T) : fallback;
}

export function sanitizarConfiguracoes(parcial: Partial<ConfiguracoesJogo> | null | undefined): ConfiguracoesJogo {
  const p = parcial ?? {};
  const d = CONFIG_PADRAO;
  return {
    fovBase: Math.round(clampNum(p.fovBase, 60, 105, d.fovBase, 1)),
    fovDinamico: typeof p.fovDinamico === 'boolean' ? p.fovDinamico : d.fovDinamico,
    fovAdsZoom: Number(clampNum(p.fovAdsZoom, 0.7, 1.2, d.fovAdsZoom, 0.05).toFixed(2)),
    vmOffsetX: Number(clampNum(p.vmOffsetX, -0.12, 0.12, d.vmOffsetX, 0.01).toFixed(2)),
    vmOffsetY: Number(clampNum(p.vmOffsetY, -0.12, 0.12, d.vmOffsetY, 0.01).toFixed(2)),
    vmOffsetZ: Number(clampNum(p.vmOffsetZ, -0.15, 0.15, d.vmOffsetZ, 0.01).toFixed(2)),
    vmEscala: Number(clampNum(p.vmEscala, 0.75, 1.25, d.vmEscala, 0.01).toFixed(2)),
    vmLado: clampEnum(p.vmLado, ['direita', 'esquerda'] as const, d.vmLado),
    vmOscilacao: Number(clampNum(p.vmOscilacao, 0, 1.5, d.vmOscilacao, 0.05).toFixed(2)),

    sensGeral: Number(clampNum(p.sensGeral, 0.4, 2.5, d.sensGeral, 0.05).toFixed(2)),
    sensAds: Number(clampNum(p.sensAds, 0.3, 1.5, d.sensAds, 0.05).toFixed(2)),
    sensHorizontal: Number(clampNum(p.sensHorizontal, 0.5, 1.8, d.sensHorizontal, 0.05).toFixed(2)),
    sensVertical: Number(clampNum(p.sensVertical, 0.5, 1.8, d.sensVertical, 0.05).toFixed(2)),
    inverterY: typeof p.inverterY === 'boolean' ? p.inverterY : d.inverterY,
    deadzoneGamepad: Number(clampNum(p.deadzoneGamepad, 0.05, 0.35, d.deadzoneGamepad, 0.01).toFixed(2)),
    aceleracaoToque: Number(clampNum(p.aceleracaoToque, 0, 1.0, d.aceleracaoToque, 0.05).toFixed(2)),
    controlesToqueAuto: clampEnum(p.controlesToqueAuto, ['auto', 'sempre', 'oculto'] as const, d.controlesToqueAuto),

    presetGrafico: clampEnum(
      p.presetGrafico,
      ['baixo', 'medio', 'alto', 'ultra', 'personalizado'] as const,
      d.presetGrafico,
    ),
    escalaResolucao: Number(clampNum(p.escalaResolucao, 0.5, 1.5, d.escalaResolucao, 0.05).toFixed(2)),
    brilhoExposicao: Number(clampNum(p.brilhoExposicao, 0.7, 1.6, d.brilhoExposicao, 0.02).toFixed(2)),
    qualidadeSombras: clampEnum(p.qualidadeSombras, ['desligado', 'media', 'alta'] as const, d.qualidadeSombras),
    neblinaAtmosferica: clampEnum(
      p.neblinaAtmosferica,
      ['desligado', 'baixa', 'normal', 'densa'] as const,
      d.neblinaAtmosferica,
    ),
    reflexosAmbiente: Number(clampNum(p.reflexosAmbiente, 0, 1.0, d.reflexosAmbiente, 0.02).toFixed(2)),
    luzesDinamicas: typeof p.luzesDinamicas === 'boolean' ? p.luzesDinamicas : d.luzesDinamicas,
    efeitosParticulas: clampEnum(p.efeitosParticulas, ['baixo', 'medio', 'alto'] as const, d.efeitosParticulas),
    fumacaCones: typeof p.fumacaCones === 'boolean' ? p.fumacaCones : d.fumacaCones,
    feixesLaser: typeof p.feixesLaser === 'boolean' ? p.feixesLaser : d.feixesLaser,
    ragdollFisico: typeof p.ragdollFisico === 'boolean' ? p.ragdollFisico : d.ragdollFisico,

    limiteFps: clampEnum(p.limiteFps, [0, 30, 60, 90, 120] as const, d.limiteFps),
    mostrarFps: typeof p.mostrarFps === 'boolean' ? p.mostrarFps : d.mostrarFps,
    modoEconomia: typeof p.modoEconomia === 'boolean' ? p.modoEconomia : d.modoEconomia,

    miraAssistida: typeof p.miraAssistida === 'boolean' ? p.miraAssistida : d.miraAssistida,
    forcaMiraAssistida: Number(clampNum(p.forcaMiraAssistida, 0, 1.5, d.forcaMiraAssistida, 0.05).toFixed(2)),
    balancoCamera: Number(clampNum(p.balancoCamera, 0, 1.5, d.balancoCamera, 0.05).toFixed(2)),
    tremorCamera: Number(clampNum(p.tremorCamera, 0, 1.5, d.tremorCamera, 0.05).toFixed(2)),
    estiloReticulo: clampEnum(p.estiloReticulo, ['tatico', 'cruz', 'ponto'] as const, d.estiloReticulo),
    corReticulo: clampEnum(p.corReticulo, ['vermelho', 'ambar', 'branco', 'verde'] as const, d.corReticulo),
    tamanhoReticulo: Number(clampNum(p.tamanhoReticulo, 0.7, 1.5, d.tamanhoReticulo, 0.05).toFixed(2)),
    volumeMestre: Number(clampNum(p.volumeMestre, 0, 1.0, d.volumeMestre, 0.05).toFixed(2)),
    mutado: typeof p.mutado === 'boolean' ? p.mutado : d.mutado,
    mostrarDanoFlutuante:
      typeof p.mostrarDanoFlutuante === 'boolean' ? p.mostrarDanoFlutuante : d.mostrarDanoFlutuante,
    indicadorDanoDirecional:
      typeof p.indicadorDanoDirecional === 'boolean' ? p.indicadorDanoDirecional : d.indicadorDanoDirecional,

    presetHud: clampEnum(
      p.presetHud,
      ['padrao', 'compacto', 'celular', 'controle_tv', 'minimalista', 'personalizado'] as const,
      d.presetHud,
    ),
    hudEscala: Number(clampNum(p.hudEscala, 0.7, 1.4, d.hudEscala, 0.05).toFixed(2)),
    hudOpacidade: Number(clampNum(p.hudOpacidade, 0.35, 1.0, d.hudOpacidade, 0.05).toFixed(2)),
    hudMargemSegura: Math.round(clampNum(p.hudMargemSegura, 0, 48, d.hudMargemSegura, 2)),
    hudMostrarVida: typeof p.hudMostrarVida === 'boolean' ? p.hudMostrarVida : d.hudMostrarVida,
    hudMostrarAbates: typeof p.hudMostrarAbates === 'boolean' ? p.hudMostrarAbates : d.hudMostrarAbates,
    hudMostrarCalor: typeof p.hudMostrarCalor === 'boolean' ? p.hudMostrarCalor : d.hudMostrarCalor,
    hudMostrarArma: typeof p.hudMostrarArma === 'boolean' ? p.hudMostrarArma : d.hudMostrarArma,
    hudMostrarUtilitarios:
      typeof p.hudMostrarUtilitarios === 'boolean' ? p.hudMostrarUtilitarios : d.hudMostrarUtilitarios,
    hudMostrarAlvoNome: typeof p.hudMostrarAlvoNome === 'boolean' ? p.hudMostrarAlvoNome : d.hudMostrarAlvoNome,
    hudPosicaoVida: clampEnum(p.hudPosicaoVida, ['topo_esq', 'base_esq', 'topo_dir'] as const, d.hudPosicaoVida),
    hudPosicaoCalor: clampEnum(
      p.hudPosicaoCalor,
      ['topo_centro', 'base_centro', 'acima_mira'] as const,
      d.hudPosicaoCalor,
    ),
    hudPosicaoArma: clampEnum(p.hudPosicaoArma, ['base_dir', 'base_esq', 'topo_dir'] as const, d.hudPosicaoArma),

    toqueEscala: Number(clampNum(p.toqueEscala, 0.75, 1.35, d.toqueEscala, 0.05).toFixed(2)),
    toqueOpacidade: Number(clampNum(p.toqueOpacidade, 0.35, 1.0, d.toqueOpacidade, 0.05).toFixed(2)),
    toqueMargemBorda: Math.round(clampNum(p.toqueMargemBorda, 8, 48, d.toqueMargemBorda, 2)),
    toqueInverterLados: typeof p.toqueInverterLados === 'boolean' ? p.toqueInverterLados : d.toqueInverterLados,
    toqueMostrarAds: typeof p.toqueMostrarAds === 'boolean' ? p.toqueMostrarAds : d.toqueMostrarAds,
    toqueMostrarDeslize:
      typeof p.toqueMostrarDeslize === 'boolean' ? p.toqueMostrarDeslize : d.toqueMostrarDeslize,
    toqueMostrarTrocaArma:
      typeof p.toqueMostrarTrocaArma === 'boolean' ? p.toqueMostrarTrocaArma : d.toqueMostrarTrocaArma,

    hudOffsets: sanitizarOffsetsHud(p.hudOffsets),
  };
}

function sanitizarOffsetsHud(bruto: unknown): OffsetsHud {
  const res = clonarOffsetsHudPadrao();
  if (!bruto || typeof bruto !== 'object') return res;
  const mapa = bruto as Record<string, Partial<OffsetHud> | undefined>;
  for (const id of IDS_BLOCOS_HUD) {
    const item = mapa[id];
    if (!item || typeof item !== 'object') continue;
    res[id] = {
      x: Math.round(clampNum(item.x, -300, 300, 0, 1)),
      y: Math.round(clampNum(item.y, -300, 300, 0, 1)),
    };
  }
  return res;
}

export function offsetsHudZerados(offsets: OffsetsHud): boolean {
  return IDS_BLOCOS_HUD.every((id) => offsets[id].x === 0 && offsets[id].y === 0);
}

export function aplicarPresetGrafico(
  atual: ConfiguracoesJogo,
  preset: Exclude<PresetGrafico, 'personalizado'>,
): ConfiguracoesJogo {
  return sanitizarConfiguracoes({
    ...atual,
    ...PRESETS_GRAFICOS[preset],
    presetGrafico: preset,
    modoEconomia: preset === 'baixo',
  });
}

export function detectarPresetGrafico(cfg: ConfiguracoesJogo): PresetGrafico {
  for (const nome of ['baixo', 'medio', 'alto', 'ultra'] as const) {
    const p = PRESETS_GRAFICOS[nome];
    const igual = CAMPOS_GRAFICOS_CHAVES.every((k) => cfg[k] === p[k]);
    if (igual) return nome;
  }
  return 'personalizado';
}

export function atualizarCampoConfig<K extends keyof ConfiguracoesJogo>(
  atual: ConfiguracoesJogo,
  chave: K,
  valor: ConfiguracoesJogo[K],
): ConfiguracoesJogo {
  const proximo = sanitizarConfiguracoes({ ...atual, [chave]: valor });
  if (chave === 'modoEconomia' && valor === true) {
    return sanitizarConfiguracoes({
      ...proximo,
      ...PRESETS_GRAFICOS.baixo,
      presetGrafico: 'baixo',
      limiteFps: proximo.limiteFps === 0 ? 60 : proximo.limiteFps,
      modoEconomia: true,
    });
  }
  if ((CAMPOS_GRAFICOS_CHAVES as readonly string[]).includes(chave)) {
    proximo.presetGrafico = detectarPresetGrafico(proximo);
    if (proximo.presetGrafico !== 'baixo' && proximo.modoEconomia) {
      proximo.modoEconomia = false;
    }
  }
  if ((CAMPOS_HUD_CHAVES as readonly string[]).includes(chave) || chave === 'hudOffsets') {
    proximo.presetHud = detectarPresetHud(proximo);
  }
  return proximo;
}

export function aplicarPresetHud(
  atual: ConfiguracoesJogo,
  preset: Exclude<PresetHud, 'personalizado'>,
): ConfiguracoesJogo {
  return sanitizarConfiguracoes({
    ...atual,
    ...PRESETS_HUD[preset],
    presetHud: preset,
    hudOffsets: clonarOffsetsHudPadrao(),
  });
}

export function detectarPresetHud(cfg: ConfiguracoesJogo): PresetHud {
  if (!offsetsHudZerados(cfg.hudOffsets)) return 'personalizado';
  for (const nome of ['padrao', 'compacto', 'celular', 'controle_tv', 'minimalista'] as const) {
    const p = PRESETS_HUD[nome];
    const igual = CAMPOS_HUD_CHAVES.every((k) => cfg[k] === p[k]);
    if (igual) return nome;
  }
  return 'personalizado';
}

export function aplicarOffsetHud(
  atual: ConfiguracoesJogo,
  bloco: IdBlocoHud,
  offset: OffsetHud,
): ConfiguracoesJogo {
  const novosOffsets = {
    ...atual.hudOffsets,
    [bloco]: {
      x: Math.round(clampNum(offset.x, -300, 300, 0, 1)),
      y: Math.round(clampNum(offset.y, -300, 300, 0, 1)),
    },
  };
  const proximo = sanitizarConfiguracoes({
    ...atual,
    hudOffsets: novosOffsets,
  });
  proximo.presetHud = detectarPresetHud(proximo);
  return proximo;
}

export function restaurarHudPadrao(atual: ConfiguracoesJogo): ConfiguracoesJogo {
  return sanitizarConfiguracoes({
    ...atual,
    ...PRESETS_HUD.padrao,
    presetHud: 'padrao',
    toqueInverterLados: false,
    hudOffsets: clonarOffsetsHudPadrao(),
  });
}

export function detectarPlataformaHud(ctx: ContextoPlataformaHud): PlataformaHud {
  if (ctx.toque) {
    const menorLado = Math.min(ctx.largura, ctx.altura);
    return menorLado <= 560 ? 'celular' : 'tablet';
  }
  if (ctx.gamepadAtivo) return 'tv';
  return 'desktop';
}

export function obterPresetHudPorPlataforma(
  plataforma: PlataformaHud,
): Exclude<PresetHud, 'personalizado'> {
  if (plataforma === 'celular') return 'celular';
  if (plataforma === 'tablet') return 'compacto';
  if (plataforma === 'tv') return 'controle_tv';
  return 'padrao';
}

export function calcularDensidadeNeblina(nivel: NivelNeblina): number {
  if (nivel === 'desligado') return 0;
  if (nivel === 'baixa') return 0.012;
  if (nivel === 'densa') return 0.04;
  return 0.025;
}

export function calcularFatorParticulas(qualidade: QualidadeParticulas): number {
  if (qualidade === 'baixo') return 0.35;
  if (qualidade === 'medio') return 0.65;
  return 1.0;
}

export function calcularFovAdsAjustado(fovBase: number, fovAdsArma: number, multiplicadorZoom: number): number {
  // Mantém a proporção da arma em relação ao FOV padrão (74°), respeitando limites confortáveis
  const deltaBase = fovBase - 74;
  const alvo = (fovAdsArma + deltaBase * 0.45) * multiplicadorZoom;
  return Math.max(24, Math.min(Math.max(30, fovBase - 6), alvo));
}

export function calcularPixelRatioEfetivo(
  devicePixelRatio: number,
  escalaResolucao: number,
  isSoftwareGl: boolean,
): number {
  if (isSoftwareGl) return 1;
  const dpr = Math.max(1, Math.min(2, devicePixelRatio || 1));
  return Math.max(0.5, Math.min(2.0, dpr * escalaResolucao));
}

export function carregarConfiguracoesSalvas(): ConfiguracoesJogo {
  if (typeof window === 'undefined') return { ...CONFIG_PADRAO };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ConfiguracoesJogo>;
      return sanitizarConfiguracoes(parsed);
    }
    // Migração suave da chave antiga de sensibilidade
    const sensLegado = window.localStorage.getItem(STORAGE_KEY_SENS_LEGADO);
    if (sensLegado) {
      const val = Number.parseFloat(sensLegado);
      if (Number.isFinite(val)) {
        return sanitizarConfiguracoes({ sensGeral: val });
      }
    }
  } catch {
    // Fallback seguro caso localStorage esteja bloqueado ou corrompido
  }
  return { ...CONFIG_PADRAO };
}

export function salvarConfiguracoes(cfg: ConfiguracoesJogo): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(cfg));
  } catch {
    // Ignora falha de escrita em modo privado/restrito
  }
}
