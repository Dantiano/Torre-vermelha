/**
 * Regras puras do protótipo Torre Vermelha.
 * Sem dependências de DOM ou Three.js para permitir testes unitários rápidos.
 */

export type EstadoJogo = 'title' | 'playing' | 'paused' | 'floor_clear' | 'victory' | 'defeat';

export type ArquetipoInimigo = 'perseguidor' | 'flanqueador' | 'investida' | 'drone';

export type IdArma = 'p09' | 'ar04' | 'smg08' | 'sg12' | 'sr20' | 'mg45';

export interface ConfigArma {
  id: IdArma;
  tecla: number;
  codigo: string;
  nome: string;
  categoria: string;
  danoBase: number;
  cadencia: number;
  alcance: number;
  projeteis: number;
  dispersaoQuadrilRad: number;
  dispersaoAdsRad: number;
  recuoCamera: number;
  recuoPitchRad: number;
  fovAds: number;
  multiplicadorConeAssist: number;
}

export const ARSENAL: readonly ConfigArma[] = [
  {
    id: 'p09',
    tecla: 1,
    codigo: 'P-09',
    nome: 'Protetor',
    categoria: 'Pistola',
    danoBase: 34,
    cadencia: 0.19,
    alcance: 45,
    projeteis: 1,
    dispersaoQuadrilRad: 0.008,
    dispersaoAdsRad: 0.002,
    recuoCamera: 0.1,
    recuoPitchRad: 0.012,
    fovAds: 56,
    multiplicadorConeAssist: 1.0,
  },
  {
    id: 'ar04',
    tecla: 2,
    codigo: 'AR-04',
    nome: 'Sentinela',
    categoria: 'Rifle',
    danoBase: 26,
    cadencia: 0.125,
    alcance: 52,
    projeteis: 1,
    dispersaoQuadrilRad: 0.014,
    dispersaoAdsRad: 0.003,
    recuoCamera: 0.085,
    recuoPitchRad: 0.009,
    fovAds: 50,
    multiplicadorConeAssist: 1.0,
  },
  {
    id: 'smg08',
    tecla: 3,
    codigo: 'SMG-08',
    nome: 'Víbora',
    categoria: 'SMG',
    danoBase: 17,
    cadencia: 0.078,
    alcance: 34,
    projeteis: 1,
    dispersaoQuadrilRad: 0.024,
    dispersaoAdsRad: 0.009,
    recuoCamera: 0.055,
    recuoPitchRad: 0.007,
    fovAds: 58,
    multiplicadorConeAssist: 1.15,
  },
  {
    id: 'sg12',
    tecla: 4,
    codigo: 'SG-12',
    nome: 'Demolidora',
    categoria: 'Escopeta',
    danoBase: 16,
    cadencia: 0.62,
    alcance: 24,
    projeteis: 6,
    dispersaoQuadrilRad: 0.082,
    dispersaoAdsRad: 0.048,
    recuoCamera: 0.24,
    recuoPitchRad: 0.028,
    fovAds: 58,
    multiplicadorConeAssist: 1.25,
  },
  {
    id: 'sr20',
    tecla: 5,
    codigo: 'SR-20',
    nome: 'Alvorecer',
    categoria: 'Precisão',
    danoBase: 92,
    cadencia: 0.72,
    alcance: 72,
    projeteis: 1,
    dispersaoQuadrilRad: 0.026,
    dispersaoAdsRad: 0.0,
    recuoCamera: 0.28,
    recuoPitchRad: 0.032,
    fovAds: 34,
    multiplicadorConeAssist: 0.85,
  },
  {
    id: 'mg45',
    tecla: 6,
    codigo: 'MG-45',
    nome: 'Tormenta',
    categoria: 'Pesada',
    danoBase: 22,
    cadencia: 0.092,
    alcance: 46,
    projeteis: 1,
    dispersaoQuadrilRad: 0.028,
    dispersaoAdsRad: 0.011,
    recuoCamera: 0.095,
    recuoPitchRad: 0.011,
    fovAds: 52,
    multiplicadorConeAssist: 1.05,
  },
];

export const ARMAS_ETAPA_1: readonly IdArma[] = ['ar04', 'sg12'];

export function obterArsenalAtivo(): readonly ConfigArma[] {
  return ARMAS_ETAPA_1.map((id, idx) => ({
    ...obterConfigArma(id),
    tecla: idx + 1,
  }));
}

export function obterConfigArma(id: IdArma): ConfigArma {
  return ARSENAL.find((a) => a.id === id) ?? ARSENAL[0];
}

export function ciclarArmaId(atual: IdArma, passo: number): IdArma {
  const idx = Math.max(0, ARSENAL.findIndex((a) => a.id === atual));
  const total = ARSENAL.length;
  const prox = (((idx + passo) % total) + total) % total;
  return ARSENAL[prox].id;
}

export function ciclarArmaAtivaId(atual: IdArma, passo: number): IdArma {
  const lista = ARMAS_ETAPA_1;
  const idx = Math.max(0, lista.indexOf(atual));
  const total = lista.length;
  const prox = (((idx + passo) % total) + total) % total;
  return lista[prox];
}

export interface CaixaAABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  altura: number;
  tipo: 'pilar' | 'caixa' | 'barreira' | 'elevador';
}

export const CONFIG = {
  // Arena (metros)
  arenaMeiaLargura: 13.5,
  arenaMeioComprimento: 16.5,
  arenaAltura: 6.4,

  // Jogador
  vidaMaxima: 100,
  raioJogador: 0.48,
  alturaOlhos: 1.62,
  alturaOlhosDeslize: 0.96,
  velocidadeAndar: 7.4,
  aceleracao: 46,
  desaceleracao: 32,
  velocidadeDeslize: 14.8,
  duracaoDeslize: 0.38,
  recargaDeslize: 0.95,
  invencibilidadeAposDano: 0.55,
  limiarMovimentoCalor: 1.4,

  // Arma (pistola infinita)
  danoBasePistola: 34,
  cadenciaPistola: 0.19,
  alcancePistola: 45,
  coneMiraAssistidaRad: 0.16, // ~9.2 graus

  // Calor
  calorPasso: 0.10,
  calorMaximo: 0.50,
  calorTempoDecaimento: 3.0,

  // Inimigos
  maxInimigosAtivos: 3,
  abatesVitoria: 10,
  vidaInimigo: 100,
  danoInimigo: 20,
  raioInimigo: 0.56,
  alcanceAtaqueInimigo: 2.05,
  tempoAvisoAtaque: 0.55,
  tempoRecuperacaoAtaque: 0.95,
  tempoSpawnInicial: 0.7,
  tempoEntreSpawns: 1.35,
} as const;

/**
 * Obstáculos industriais simétricos com corredores amplos (>= 3 m)
 * e linha de visão aberta do spawn até a porta do elevador ao norte (-Z).
 */
export const OBSTACULOS_SALA: readonly CaixaAABB[] = [
  // Pilares estruturais flanqueando o corredor central
  { id: 'pilar-no', minX: -5.8, maxX: -4.2, minZ: -6.2, maxZ: -4.6, altura: 6.4, tipo: 'pilar' },
  { id: 'pilar-ne', minX: 4.2, maxX: 5.8, minZ: -6.2, maxZ: -4.6, altura: 6.4, tipo: 'pilar' },
  { id: 'pilar-so', minX: -5.8, maxX: -4.2, minZ: 4.6, maxZ: 6.2, altura: 6.4, tipo: 'pilar' },
  { id: 'pilar-se', minX: 4.2, maxX: 5.8, minZ: 4.6, maxZ: 6.2, altura: 6.4, tipo: 'pilar' },

  // Coberturas médias laterais (caixas de carga do Edifício Meridiano)
  { id: 'caixa-o1', minX: -10.8, maxX: -8.6, minZ: -1.6, maxZ: 0.8, altura: 1.75, tipo: 'caixa' },
  { id: 'caixa-l1', minX: 8.6, maxX: 10.8, minZ: -1.6, maxZ: 0.8, altura: 1.75, tipo: 'caixa' },
  { id: 'caixa-no', minX: -10.4, maxX: -8.2, minZ: -11.4, maxZ: -9.4, altura: 2.1, tipo: 'caixa' },
  { id: 'caixa-nl', minX: 8.2, maxX: 10.4, minZ: -11.4, maxZ: -9.4, altura: 2.1, tipo: 'caixa' },

  // Barreiras baixas para deslize e quebra de linha de avanço
  { id: 'barreira-c1', minX: -2.0, maxX: 2.0, minZ: -1.4, maxZ: -0.45, altura: 1.15, tipo: 'barreira' },
  { id: 'barreira-s1', minX: -9.6, maxX: -7.2, minZ: 9.2, maxZ: 10.1, altura: 1.15, tipo: 'barreira' },
  { id: 'barreira-s2', minX: 7.2, maxX: 9.6, minZ: 9.2, maxZ: 10.1, altura: 1.15, tipo: 'barreira' },

  // Marco visual ao fundo (-Z): base do elevador de serviço da torre
  { id: 'elevador-n', minX: -2.8, maxX: 2.8, minZ: -16.5, maxZ: -15.35, altura: 4.8, tipo: 'elevador' },
];

export const PONTOS_SPAWN_INIMIGOS: readonly { x: number; z: number }[] = [
  { x: -10.8, z: -13.6 },
  { x: 10.8, z: -13.6 },
  { x: 0, z: -11.8 },
  { x: -11.4, z: 3.4 },
  { x: 11.4, z: 3.4 },
];

export interface EstadoCalor {
  /** Bônus acumulado entre 0 e 0.5 (+0% a +50%). */
  bonus: number;
  /** Acumulador de segundos parado para decaimento de -10% a cada 3s. */
  tempoParado: number;
  /** Reserva para o Chefe 10 (Caio), quando janelas congelam o Calor. */
  congelado: boolean;
  /** Maior bônus atingido na partida atual. */
  bonusMaximo: number;
}

export function criarEstadoCalor(): EstadoCalor {
  return { bonus: 0, tempoParado: 0, congelado: false, bonusMaximo: 0 };
}

/**
 * Arredonda o bônus para passos limpos de 10% evitando drift de ponto flutuante.
 */
export function normalizarCalor(valor: number): number {
  const clamped = Math.max(0, Math.min(CONFIG.calorMaximo, valor));
  return Math.round(clamped * 10) / 10;
}

export function registrarAbateCalor(estado: EstadoCalor, emMovimento: boolean): EstadoCalor {
  if (!emMovimento || estado.congelado) {
    return estado;
  }
  const novoBonus = normalizarCalor(estado.bonus + CONFIG.calorPasso);
  return {
    ...estado,
    bonus: novoBonus,
    tempoParado: 0,
    bonusMaximo: Math.max(estado.bonusMaximo, novoBonus),
  };
}

export function atualizarCalor(
  estado: EstadoCalor,
  dt: number,
  emMovimento: boolean,
): { estado: EstadoCalor; caiuNivel: boolean } {
  if (estado.congelado || estado.bonus <= 0) {
    return {
      estado: { ...estado, tempoParado: 0 },
      caiuNivel: false,
    };
  }

  if (emMovimento) {
    return {
      estado: { ...estado, tempoParado: 0 },
      caiuNivel: false,
    };
  }

  let novoTempo = estado.tempoParado + Math.max(0, dt);
  let novoBonus = estado.bonus;
  let caiuNivel = false;

  while (novoTempo >= CONFIG.calorTempoDecaimento && novoBonus > 0) {
    novoTempo -= CONFIG.calorTempoDecaimento;
    novoBonus = normalizarCalor(novoBonus - CONFIG.calorPasso);
    caiuNivel = true;
  }

  if (novoBonus <= 0) {
    novoTempo = 0;
  }

  return {
    estado: {
      ...estado,
      bonus: novoBonus,
      tempoParado: novoTempo,
    },
    caiuNivel,
  };
}

export function calcularDanoArma(id: IdArma, bonusCalor: number): number {
  const cfg = obterConfigArma(id);
  const mult = 1 + Math.max(0, Math.min(CONFIG.calorMaximo, bonusCalor));
  return Math.round(cfg.danoBase * mult);
}

export function calcularDanoPistola(bonusCalor: number): number {
  return calcularDanoArma('p09', bonusCalor);
}

export function aplicarDanoJogador(vidaAtual: number, dano: number): number {
  return Math.max(0, vidaAtual - Math.max(0, dano));
}

export function verificarResultadoPartida(
  vidaJogador: number,
  abates: number,
): 'playing' | 'victory' | 'defeat' {
  if (vidaJogador <= 0) return 'defeat';
  if (abates >= CONFIG.abatesVitoria) return 'victory';
  return 'playing';
}

export function podeSpawnarInimigo(
  ativos: number,
  abates: number,
  maxAtivos: number = CONFIG.maxInimigosAtivos,
  metaAbates: number = CONFIG.abatesVitoria,
): boolean {
  if (ativos >= maxAtivos) return false;
  return abates + ativos < metaAbates;
}

export function escolherArquetipoPorIndice(ordemSpawn: number): ArquetipoInimigo {
  const ciclo: readonly ArquetipoInimigo[] = ['perseguidor', 'flanqueador', 'investida'];
  return ciclo[((ordemSpawn % ciclo.length) + ciclo.length) % ciclo.length];
}

/**
 * Etapa 1: somente Sentinela ('perseguidor') e Pesado ('investida').
 * Mantém equilíbrio constante alternando dois Sentinelas para cada Pesado.
 */
export function escolherArquetipoEtapa1(ordemSpawn: number): ArquetipoInimigo {
  const ciclo: readonly ArquetipoInimigo[] = ['perseguidor', 'investida', 'perseguidor'];
  return ciclo[((ordemSpawn % ciclo.length) + ciclo.length) % ciclo.length];
}

export function obterVidaMaximaInimigo(arquetipo: ArquetipoInimigo): number {
  if (arquetipo === 'investida') return Math.round(CONFIG.vidaInimigo * 1.4);
  if (arquetipo === 'flanqueador') return 80;
  if (arquetipo === 'drone') return 40;
  return CONFIG.vidaInimigo;
}

export function obterNomeInimigo(arquetipo: ArquetipoInimigo): string {
  if (arquetipo === 'investida') return 'Pesado';
  if (arquetipo === 'flanqueador') return 'Patrulheiro';
  if (arquetipo === 'drone') return 'Vespa';
  return 'Sentinela';
}

export interface ResultadoColisao {
  x: number;
  z: number;
  colidiu: boolean;
}

/**
 * Resolve colisão círculo vs limites da sala + caixas AABB.
 * Mantém movimento fluido deslizando ao longo das paredes.
 */
export function resolverColisaoCirculoArena(
  x: number,
  z: number,
  raio: number,
  obstaculos: readonly CaixaAABB[] = OBSTACULOS_SALA,
  meiaLargura = CONFIG.arenaMeiaLargura,
  meioComprimento = CONFIG.arenaMeioComprimento,
): ResultadoColisao {
  let rx = x;
  let rz = z;
  let colidiu = false;

  const limX = meiaLargura - raio;
  const limZ = meioComprimento - raio;
  if (rx < -limX) {
    rx = -limX;
    colidiu = true;
  } else if (rx > limX) {
    rx = limX;
    colidiu = true;
  }
  if (rz < -limZ) {
    rz = -limZ;
    colidiu = true;
  } else if (rz > limZ) {
    rz = limZ;
    colidiu = true;
  }

  for (let i = 0; i < obstaculos.length; i++) {
    const b = obstaculos[i];
    const nearX = Math.max(b.minX, Math.min(rx, b.maxX));
    const nearZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
    const dx = rx - nearX;
    const dz = rz - nearZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < raio * raio) {
      colidiu = true;
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = raio - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        // Centro dentro da caixa: empurra pela face mais próxima
        const distL = rx - b.minX;
        const distR = b.maxX - rx;
        const distN = rz - b.minZ;
        const distS = b.maxZ - rz;
        const minD = Math.min(distL, distR, distN, distS);
        if (minD === distL) rx = b.minX - raio;
        else if (minD === distR) rx = b.maxX + raio;
        else if (minD === distN) rz = b.minZ - raio;
        else rz = b.maxZ + raio;
      }
    }
  }

  return { x: rx, z: rz, colidiu };
}

/**
 * Calcula se um ponto alvo está dentro do cone de mira assistida.
 * Retorna o ângulo (rad) caso esteja dentro, ou null caso contrário.
 */
export function anguloDentroConeMiraAssistida(
  origemX: number,
  origemY: number,
  origemZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  alvoX: number,
  alvoY: number,
  alvoZ: number,
  coneRad: number = CONFIG.coneMiraAssistidaRad,
): number | null {
  const tx = alvoX - origemX;
  const ty = alvoY - origemY;
  const tz = alvoZ - origemZ;
  const dist = Math.hypot(tx, ty, tz);
  if (dist < 0.01) return 0;

  const dot = (tx * dirX + ty * dirY + tz * dirZ) / dist;
  const clamped = Math.max(-1, Math.min(1, dot));
  const ang = Math.acos(clamped);
  return ang <= coneRad ? ang : null;
}

export function formatarTempo(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const min = Math.floor(s / 60);
  const seg = s % 60;
  return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
}

export function normalizarAngulo(angulo: number): number {
  let a = angulo;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Interpolação angular exponencial pelo caminho mais curto (-PI..PI).
 * Evita giros bruscos dos inimigos.
 */
export function interpolarAngulo(
  atual: number,
  alvo: number,
  suavidade: number,
  dt: number,
): number {
  const diff = normalizarAngulo(alvo - atual);
  const fator = 1 - Math.exp(-Math.max(0, suavidade) * Math.max(0, dt));
  return normalizarAngulo(atual + diff * fator);
}

/**
 * Calcula força de desvio suave para contornar obstáculos AABB
 * combinando repulsão radial e deslizamento tangencial.
 */
export function calcularDesvioObstaculos(
  x: number,
  z: number,
  desejoX: number,
  desejoZ: number,
  margem: number,
  obstaculos: readonly CaixaAABB[] = OBSTACULOS_SALA,
): { x: number; z: number } {
  let pushX = 0;
  let pushZ = 0;

  for (let i = 0; i < obstaculos.length; i++) {
    const b = obstaculos[i];
    const nearX = Math.max(b.minX, Math.min(x, b.maxX));
    const nearZ = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = x - nearX;
    const dz = z - nearZ;
    const dist = Math.hypot(dx, dz);

    if (dist < margem && dist > 0.0001) {
      const peso = (margem - dist) / margem;
      const nx = dx / dist;
      const nz = dz / dist;

      // Repulsão suave para fora da caixa
      pushX += nx * peso * 1.45;
      pushZ += nz * peso * 1.45;

      // Componente tangencial guiada pela intenção de movimento
      const t1x = -nz;
      const t1z = nx;
      const dot = t1x * desejoX + t1z * desejoZ;
      const sinal = dot >= 0 ? 1 : -1;
      pushX += t1x * sinal * peso * 1.15;
      pushZ += t1z * sinal * peso * 1.15;
    }
  }

  return { x: pushX, z: pushZ };
}

/**
 * Define a direção desejada de deslocamento conforme o arquétipo do inimigo,
 * garantindo leitura clara e variedade real de movimentação.
 */
export function calcularDirecaoArquetipo(
  arquetipo: ArquetipoInimigo,
  dirParaJogadorX: number,
  dirParaJogadorZ: number,
  distJogador: number,
  ladoFlanco: number,
  faseTempo: number,
): { x: number; z: number } {
  const perpX = -dirParaJogadorZ * ladoFlanco;
  const perpZ = dirParaJogadorX * ladoFlanco;

  if (arquetipo === 'drone') {
    // Vespa: flanqueamento aéreo ágil com órbita ampla e leve aproximação
    const pesoFechar = distJogador > 7.5 ? 0.68 : distJogador > 3.5 ? 0.28 : -0.15;
    const pesoOrbita = distJogador > 2.4 ? 1.0 : 0.45;
    const vx = dirParaJogadorX * pesoFechar + perpX * pesoOrbita;
    const vz = dirParaJogadorZ * pesoFechar + perpZ * pesoOrbita;
    const m = Math.hypot(vx, vz) || 1;
    return { x: vx / m, z: vz / m };
  }

  if (arquetipo === 'flanqueador') {
    // Orbita mantendo pressão constante e fecha rápido quando longe
    const pesoFechar = distJogador > 6.5 ? 0.72 : distJogador > 3.2 ? 0.42 : 0.85;
    const pesoOrbita = distJogador > 2.8 ? 0.92 : 0.25;
    const vx = dirParaJogadorX * pesoFechar + perpX * pesoOrbita;
    const vz = dirParaJogadorZ * pesoFechar + perpZ * pesoOrbita;
    const m = Math.hypot(vx, vz) || 1;
    return { x: vx / m, z: vz / m };
  }

  if (arquetipo === 'investida') {
    // Aproxima direto mantendo leve oscilação antes do bote
    const balanco = Math.sin(faseTempo * 2.1) * 0.22;
    const vx = dirParaJogadorX + perpX * balanco;
    const vz = dirParaJogadorZ + perpZ * balanco;
    const m = Math.hypot(vx, vz) || 1;
    return { x: vx / m, z: vz / m };
  }

  // Perseguidor: avança firme com ziguezague suave para não parecer robótico
  const onda = Math.sin(faseTempo * 2.6) * (distJogador > 3.0 ? 0.34 : 0.08);
  const vx = dirParaJogadorX + perpX * onda;
  const vz = dirParaJogadorZ + perpZ * onda;
  const m = Math.hypot(vx, vz) || 1;
  return { x: vx / m, z: vz / m };
}

export interface CorpoRagdollSim {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  alturaMin: number;
  raio: number;
}

/**
 * Avança uma peça de ragdoll articulado com gravidade, quique no piso,
 * atrito e colisão com as paredes/caixas da arena.
 */
export function simularCorpoRagdoll(
  c: CorpoRagdollSim,
  dt: number,
  gravidade = -18.5,
  restituicao = 0.36,
  obstaculos: readonly CaixaAABB[] = OBSTACULOS_SALA,
): { quicouChao: boolean; velocidadeImpacto: number } {
  let quicouChao = false;
  let velocidadeImpacto = 0;

  c.vy += gravidade * dt;
  const nx = c.x + c.vx * dt;
  const nz = c.z + c.vz * dt;
  const col = resolverColisaoCirculoArena(nx, nz, c.raio, obstaculos);
  if (col.colidiu) {
    // Reversão amortecida ao chocar contra obstáculo/parede
    if (Math.abs(col.x - nx) > 0.001) c.vx *= -0.45;
    if (Math.abs(col.z - nz) > 0.001) c.vz *= -0.45;
  }
  c.x = col.x;
  c.z = col.z;
  c.y += c.vy * dt;

  if (c.y <= c.alturaMin) {
    c.y = c.alturaMin;
    if (c.vy < -1.1) {
      quicouChao = true;
      velocidadeImpacto = Math.abs(c.vy);
      c.vy = -c.vy * restituicao;
      c.vx *= 0.68;
      c.vz *= 0.68;
      c.vrx *= 0.62;
      c.vry *= 0.62;
      c.vrz *= 0.62;
    } else {
      c.vy = 0;
      const atrito = Math.exp(-7.5 * dt);
      c.vx *= atrito;
      c.vz *= atrito;
      c.vrx *= atrito;
      c.vry *= atrito;
      c.vrz *= atrito;
    }
  } else {
    const dragAr = Math.exp(-0.7 * dt);
    c.vx *= dragAr;
    c.vz *= dragAr;
  }

  c.rx += c.vrx * dt;
  c.ry += c.vry * dt;
  c.rz += c.vrz * dt;

  return { quicouChao, velocidadeImpacto };
}

export interface PassoProcedural {
  bobY: number;
  balancoX: number;
  twistY: number;
  bracoE: number;
  bracoD: number;
}

/**
 * Calcula curva procedural de passada em figura-8 sincronizada à distância.
 * Evita efeito de "patinação" e entrega peso natural para jogador e inimigos.
 */
export function calcularPassoProcedural(
  fase: number,
  velocidade: number,
  velocidadeRef: number,
): PassoProcedural {
  const peso = Math.max(0, Math.min(1, velocidade / Math.max(0.1, velocidadeRef)));
  return {
    bobY: Math.abs(Math.sin(fase)) * peso,
    balancoX: Math.cos(fase) * peso,
    twistY: Math.sin(fase) * peso * 0.06,
    bracoE: Math.sin(fase) * peso * 0.48,
    bracoD: -Math.sin(fase) * peso * 0.48,
  };
}

/**
 * Remove a deadzone do analógico de forma contínua (sem salto brusco)
 * e aplica curva de resposta exponencial para micro-mira precisa + giro rápido.
 */
export function calcularCurvaRespostaGamepad(
  valor: number,
  deadzone = 0.16,
  expoente = 1.9,
): number {
  const abs = Math.abs(valor);
  if (abs <= deadzone) return 0;
  const norm = Math.min(1, (abs - deadzone) / (1 - deadzone));
  return Math.sign(valor) * Math.pow(norm, expoente);
}

/**
 * Curva de aceleração suave para arrasto de mira no toque (Galaxy S20 FE):
 * movimentos curtos ficam precisos; puxadas rápidas giram ágil.
 */
export function calcularAceleracaoToque(
  deltaPx: number,
  dt: number,
  baseSens: number,
  forcaAceleracao = 0.65,
): number {
  const velPxSeg = Math.abs(deltaPx) / Math.max(0.008, dt);
  const maxGanho = Math.max(0, Math.min(1.0, forcaAceleracao));
  // Entre 1.0x (arrasto fino) e 1 + maxGanho (giro rápido de 180°)
  const ganho = 1 + Math.min(maxGanho, Math.max(0, (velPxSeg - 180) / 950) * maxGanho);
  return deltaPx * baseSens * ganho;
}

/**
 * Calcula o fator de fricção (reticle slowdown) ao passar a mira sobre um inimigo.
 * Retorna 1.0 sem redução ou valores menores (ex.: 0.52) quando bem alinhado ao alvo.
 */
export function calcularFatorFriccaoMira(
  pesoProximidadeAlvo: number,
  miraAssistida: boolean,
  mirandoAds: boolean,
): number {
  if (!miraAssistida || pesoProximidadeAlvo <= 0) {
    return mirandoAds ? 0.62 : 1.0;
  }
  const p = Math.max(0, Math.min(1, pesoProximidadeAlvo));
  const reducaoMax = mirandoAds ? 0.58 : 0.44;
  const fatorAlvo = 1 - p * reducaoMax;
  return mirandoAds ? fatorAlvo * 0.66 : fatorAlvo;
}

/**
 * Calcula um leve ajuste angular (rastreio rotacional / magnetismo suave)
 * enquanto o jogador está em movimento ou em ADS, nunca travando como aimbot.
 */
export function calcularCorrecaoRotacional(
  deltaYawParaAlvo: number,
  deltaPitchParaAlvo: number,
  pesoProximidadeAlvo: number,
  emMovimentoOuAds: boolean,
  dt: number,
  miraAssistida: boolean,
  mirandoAds: boolean,
): { yaw: number; pitch: number } {
  if (!miraAssistida || !emMovimentoOuAds || pesoProximidadeAlvo <= 0) {
    return { yaw: 0, pitch: 0 };
  }
  const p = Math.max(0, Math.min(1, pesoProximidadeAlvo));
  const forca = (mirandoAds ? 5.2 : 2.8) * p;
  const fator = 1 - Math.exp(-forca * Math.max(0, dt));
  const maxStep = (mirandoAds ? 2.4 : 1.5) * Math.max(0, dt);

  const yaw = Math.max(-maxStep, Math.min(maxStep, deltaYawParaAlvo * fator));
  const pitch = Math.max(-maxStep * 0.65, Math.min(maxStep * 0.65, deltaPitchParaAlvo * fator * 0.65));
  return { yaw, pitch };
}

export interface ResultadoAvaliacaoMira {
  id: number;
  angulo: number;
  /** Peso normalizado de 0 (borda do cone) a 1 (exatamente sobre o centro). */
  peso: number;
  deltaYaw: number;
  deltaPitch: number;
  estado: 'assistido' | 'travado';
}

/**
 * Converte a diferença angular entre a câmera e o alvo em yaw/pitch relativos
 * com classificação clara ('travado' perto do centro, 'assistido' no cone externo).
 */
export function avaliarAlinhamentoMira(
  id: number,
  origemX: number,
  origemY: number,
  origemZ: number,
  yawCamera: number,
  pitchCamera: number,
  alvoX: number,
  alvoY: number,
  alvoZ: number,
  coneAssistRad: number,
  coneTravadoRad = 0.055,
): ResultadoAvaliacaoMira | null {
  const tx = alvoX - origemX;
  const ty = alvoY - origemY;
  const tz = alvoZ - origemZ;
  const distHoriz = Math.hypot(tx, tz);
  const dist = Math.hypot(tx, ty, tz);
  if (dist < 0.25) return null;

  const yawAlvo = Math.atan2(-tx, -tz);
  const pitchAlvo = Math.atan2(ty, Math.max(0.01, distHoriz));
  const deltaYaw = normalizarAngulo(yawAlvo - yawCamera);
  const deltaPitch = pitchAlvo - pitchCamera;
  const angulo = Math.hypot(deltaYaw, deltaPitch);

  if (angulo > coneAssistRad) return null;
  const peso = 1 - angulo / coneAssistRad;
  return {
    id,
    angulo,
    peso,
    deltaYaw,
    deltaPitch,
    estado: angulo <= coneTravadoRad ? 'travado' : 'assistido',
  };
}

// ============================================================
// Etapa D: Chefe Andar 5 (Sistema Central intermediário)
// ============================================================

export type FaseChefe5 = 'fechado' | 'abrindo' | 'vulneravel' | 'fechando';

export interface EstadoChefe5 {
  vida: number;
  vidaMax: number;
  fase: FaseChefe5;
  timerFase: number;
  /** 0 = blindagem totalmente fechada; 1 = pontos fracos dourados expostos. */
  abertura: number;
  derrotado: boolean;
}

export const CONFIG_CHEFE_5 = {
  vidaMax: 600,
  duracaoFechado: 3.0,
  duracaoAbrindo: 0.7,
  duracaoVulneravel: 4.0,
  duracaoFechando: 0.7,
  multDanoBlindado: 0.15,
  multDanoPontoFraco: 1.5,
  corPontoFraco: 0xffd045,
} as const;

export function criarEstadoChefe5(): EstadoChefe5 {
  return {
    vida: CONFIG_CHEFE_5.vidaMax,
    vidaMax: CONFIG_CHEFE_5.vidaMax,
    fase: 'fechado',
    timerFase: CONFIG_CHEFE_5.duracaoFechado,
    abertura: 0,
    derrotado: false,
  };
}

export function avancarCicloChefe5(estado: EstadoChefe5, dt: number): EstadoChefe5 {
  if (estado.derrotado) return estado;
  const passo = Math.max(0, dt);
  let fase = estado.fase;
  let timer = estado.timerFase - passo;
  let abertura = estado.abertura;

  if (fase === 'fechado') {
    abertura = 0;
    if (timer <= 0) {
      fase = 'abrindo';
      timer = CONFIG_CHEFE_5.duracaoAbrindo + timer;
    }
  } else if (fase === 'abrindo') {
    const progresso = 1 - Math.max(0, timer / CONFIG_CHEFE_5.duracaoAbrindo);
    abertura = Math.max(0, Math.min(1, progresso));
    if (timer <= 0) {
      fase = 'vulneravel';
      abertura = 1;
      timer = CONFIG_CHEFE_5.duracaoVulneravel + timer;
    }
  } else if (fase === 'vulneravel') {
    abertura = 1;
    if (timer <= 0) {
      fase = 'fechando';
      timer = CONFIG_CHEFE_5.duracaoFechando + timer;
    }
  } else {
    const progresso = Math.max(0, timer / CONFIG_CHEFE_5.duracaoFechando);
    abertura = Math.max(0, Math.min(1, progresso));
    if (timer <= 0) {
      fase = 'fechado';
      abertura = 0;
      timer = CONFIG_CHEFE_5.duracaoFechado + timer;
    }
  }

  return {
    ...estado,
    fase,
    timerFase: Math.max(0, timer),
    abertura,
  };
}

export function aplicarDanoChefe5(
  estado: EstadoChefe5,
  danoBase: number,
  atingiuPontoFraco: boolean,
): { estado: EstadoChefe5; danoAplicado: number; derrotadoAgora: boolean } {
  if (estado.derrotado || danoBase <= 0) {
    return { estado, danoAplicado: 0, derrotadoAgora: false };
  }
  const vulneravel = atingiuPontoFraco && estado.abertura >= 0.45;
  const mult = vulneravel ? CONFIG_CHEFE_5.multDanoPontoFraco : CONFIG_CHEFE_5.multDanoBlindado;
  const danoAplicado = Math.max(1, Math.round(danoBase * mult));
  const novaVida = Math.max(0, estado.vida - danoAplicado);
  const derrotado = novaVida <= 0;

  return {
    estado: {
      ...estado,
      vida: novaVida,
      derrotado,
    },
    danoAplicado,
    derrotadoAgora: derrotado,
  };
}// ============================================================
// Progressão Jogável: B1 → Data Center → Arsenal → Escritórios → Chefe 5
// ============================================================

export type IdAndar = 'b1' | 'datacenter' | 'arsenal' | 'escritorios' | 'chefe5';

export interface ConfigAndar {
  id: IdAndar;
  numero: number;
  nome: string;
  nomeCurto: string;
  subtitulo: string;
  temaSala: 'b1' | 'datacenter' | 'arsenal' | 'escritorios';
  metaAbates: number;
  arquetipos: readonly ArquetipoInimigo[];
  maxAtivos: number;
  ehChefe: boolean;
  corDestaqueHex: string;
  spawnsIniciais: readonly { x: number; z: number }[];
}

export const OBSTACULO_PLATAFORMA_CHEFE_5: CaixaAABB = {
  id: 'chefe5-plataforma',
  minX: -2.85,
  maxX: 2.85,
  minZ: -10.35,
  maxZ: -4.65,
  altura: 4.5,
  tipo: 'caixa',
};

export const ANDARES_CAMPANHA: readonly ConfigAndar[] = [
  {
    id: 'b1',
    numero: 1,
    nome: 'Setor B1',
    nomeCurto: 'B1',
    subtitulo: 'Sentinela & Pesado',
    temaSala: 'b1',
    metaAbates: 6,
    arquetipos: ['perseguidor', 'investida', 'perseguidor'],
    maxAtivos: 3,
    ehChefe: false,
    corDestaqueHex: '#ff3b30',
    spawnsIniciais: [
      { x: -2.2, z: 4.4 },
      { x: 0.0, z: 1.9 },
      { x: 2.2, z: 3.3 },
    ],
  },
  {
    id: 'datacenter',
    numero: 2,
    nome: 'Data Center',
    nomeCurto: 'Data Center',
    subtitulo: 'Patrulheiro & Vespa',
    temaSala: 'datacenter',
    metaAbates: 8,
    arquetipos: ['flanqueador', 'drone', 'perseguidor'],
    maxAtivos: 3,
    ehChefe: false,
    corDestaqueHex: '#38bdf8',
    spawnsIniciais: [
      { x: -3.2, z: 2.6 },
      { x: 0.4, z: -2.8 },
      { x: 3.2, z: 2.2 },
    ],
  },
  {
    id: 'arsenal',
    numero: 3,
    nome: 'Arsenal',
    nomeCurto: 'Arsenal',
    subtitulo: 'Pesado & Patrulheiro',
    temaSala: 'arsenal',
    metaAbates: 8,
    arquetipos: ['investida', 'flanqueador', 'perseguidor'],
    maxAtivos: 3,
    ehChefe: false,
    corDestaqueHex: '#fb923c',
    spawnsIniciais: [
      { x: -2.6, z: 3.4 },
      { x: 0.0, z: 1.6 },
      { x: 2.8, z: 3.6 },
    ],
  },
  {
    id: 'escritorios',
    numero: 4,
    nome: 'Escritórios',
    nomeCurto: 'Escritórios',
    subtitulo: 'Assalto Completo',
    temaSala: 'escritorios',
    metaAbates: 10,
    arquetipos: ['flanqueador', 'drone', 'investida'],
    maxAtivos: 3,
    ehChefe: false,
    corDestaqueHex: '#cbd5e1',
    spawnsIniciais: [
      { x: -3.0, z: 2.8 },
      { x: 0.0, z: -2.6 },
      { x: 3.0, z: 2.8 },
    ],
  },
  {
    id: 'chefe5',
    numero: 5,
    nome: 'Sistema Central',
    nomeCurto: 'Chefe 5',
    subtitulo: 'Blindagem & Pontos Fracos',
    temaSala: 'b1',
    metaAbates: 0,
    arquetipos: ['drone'],
    maxAtivos: 2,
    ehChefe: true,
    corDestaqueHex: '#ffd045',
    spawnsIniciais: [{ x: -3.4, z: -3.8 }],
  },
];

export const BONUS_CURA_PROXIMO_ANDAR = 35;

export function obterConfigAndar(id?: string | null): ConfigAndar {
  return ANDARES_CAMPANHA.find((a) => a.id === id) ?? ANDARES_CAMPANHA[0];
}

export function obterProximoAndar(id: IdAndar): ConfigAndar | null {
  const idx = ANDARES_CAMPANHA.findIndex((a) => a.id === id);
  if (idx < 0 || idx >= ANDARES_CAMPANHA.length - 1) return null;
  return ANDARES_CAMPANHA[idx + 1];
}

export function escolherArquetipoAndar(id: IdAndar, ordemSpawn: number): ArquetipoInimigo {
  const cfg = obterConfigAndar(id);
  const lista = cfg.arquetipos;
  return lista[((ordemSpawn % lista.length) + lista.length) % lista.length];
}

export function verificarResultadoAndar(
  vidaJogador: number,
  abates: number,
  andar: ConfigAndar,
  chefeDerrotado: boolean,
  modoCampanha: boolean,
): 'playing' | 'floor_clear' | 'victory' | 'defeat' {
  if (vidaJogador <= 0) return 'defeat';
  const concluiu = andar.ehChefe ? chefeDerrotado : abates >= andar.metaAbates;
  if (!concluiu) return 'playing';
  if (modoCampanha && obterProximoAndar(andar.id) !== null) {
    return 'floor_clear';
  }
  return 'victory';
}
