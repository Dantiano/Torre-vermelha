import { ArquetipoInimigo, IdAndar, IdArma, calcularDanoArma, obterConfigArma } from './regras.ts';

export const MAX_JOGADORES_SALA = 4;
export const RAIO_REANIMACAO = 2.8;
export const TEMPO_REANIMACAO_S = 2.5;
export const VIDA_POS_REANIMACAO = 55;
export const TICK_SIMULACAO_HZ = 20;
export const TICK_BROADCAST_HZ = 15;

export const CORES_COOP: readonly string[] = ['#ff4236', '#38bdf8', '#ffd045', '#4ade80'];

export type FaseSalaCoop = 'lobby' | 'playing' | 'floor_clear' | 'victory' | 'defeat';

export interface EstadoJogadorRede {
  id: string;
  nome: string;
  corHex: string;
  host: boolean;
  pronto: boolean;
  conectado: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  armaId: IdArma;
  vida: number;
  abatido: boolean;
  progressoReanimacao: number; // 0..1
  deslizando: boolean;
  calorPct: number;
  abates: number;
}

export interface EstadoInimigoRede {
  id: number;
  arquetipo: ArquetipoInimigo;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vida: number;
  vidaMax: number;
  atacando: boolean;
}

export interface EstadoChefeRede {
  vida: number;
  vidaMax: number;
  abertura: number;
  avisoAtaque: boolean;
  torretaLado: 'esquerda' | 'direita';
}

export interface SnapshotSalaCoop {
  codigo: string;
  andarId: IdAndar;
  fase: FaseSalaCoop;
  hostId: string;
  abates: number;
  metaAbates: number;
  tempoPartida: number;
  jogadores: EstadoJogadorRede[];
  inimigos: EstadoInimigoRede[];
  chefe: EstadoChefeRede | null;
}

export type MensagemClienteCoop =
  | { tipo: 'sala:criar'; nome: string; andarId?: IdAndar }
  | { tipo: 'sala:entrar'; codigo: string; nome: string; jogadorId?: string }
  | { tipo: 'sala:sair' }
  | { tipo: 'sala:andar'; andarId: IdAndar }
  | { tipo: 'sala:pronto'; pronto: boolean }
  | { tipo: 'sala:iniciar' }
  | { tipo: 'sala:avancar'; modo: 'proximo' | 'reiniciar' }
  | {
      tipo: 'player:estado';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      armaId: IdArma;
      deslizando: boolean;
      calorPct: number;
    }
  | {
      tipo: 'player:tiro';
      armaId: IdArma;
      origemX: number;
      origemY: number;
      origemZ: number;
      dirX: number;
      dirY: number;
      dirZ: number;
      alvoInimigoId?: number;
      acertouChefe?: boolean;
      pontoFracoChefe?: boolean;
    };

export type TipoEventoCoop =
  | 'tiro_aliado'
  | 'inimigo_morto'
  | 'chefe_ataque'
  | 'dano_jogador'
  | 'reanimado'
  | 'aviso';

export interface EventoSalaCoop {
  id: string;
  tipo: 'sala:evento';
  evento: TipoEventoCoop;
  texto: string;
  corHex?: string;
  jogadorId?: string;
  inimigoId?: number;
  dano?: number;
  pos?: { x: number; y: number; z: number };
  dir?: { x: number; y: number; z: number };
}

export type MensagemServidorCoop =
  | { tipo: 'sala:bem_vindo'; jogadorId: string; snapshot: SnapshotSalaCoop }
  | { tipo: 'sala:estado'; snapshot: SnapshotSalaCoop }
  | EventoSalaCoop
  | { tipo: 'sala:erro'; mensagem: string };

const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function gerarCodigoSala(rng: () => number = Math.random): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += ALFABETO_CODIGO[Math.floor(rng() * ALFABETO_CODIGO.length) % ALFABETO_CODIGO.length];
  }
  return out;
}

export function normalizarCodigoSala(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function sanitizarNomeJogador(raw: string, fallback = 'Operador'): string {
  const limpo = raw.replace(/\s+/g, ' ').replace(/[^\p{L}\p{N}\s._-]/gu, '').trim().slice(0, 18);
  return limpo || fallback;
}

/**
 * Calcula o dano máximo permitido pelo servidor para um disparo (evita spoofing no cliente).
 */
export function calcularDanoPermitidoRede(armaId: IdArma, calorPct: number): number {
  const cfg = obterConfigArma(armaId);
  const calorSeguro = Math.max(0, Math.min(0.5, Number.isFinite(calorPct) ? calorPct / 100 : 0));
  return calcularDanoArma(cfg.id, calorSeguro);
}
