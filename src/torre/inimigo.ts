import * as THREE from 'three';
import {
  ArquetipoInimigo,
  CONFIG,
  CorpoRagdollSim,
  PONTOS_SPAWN_INIMIGOS,
  calcularDesvioObstaculos,
  calcularDirecaoArquetipo,
  calcularPassoProcedural,
  interpolarAngulo,
  normalizarAngulo,
  obterVidaMaximaInimigo,
  resolverColisaoCirculoArena,
  simularCorpoRagdoll,
} from './regras';

type EstadoInimigo =
  | 'aproximar'
  | 'preparo_investida'
  | 'investida'
  | 'aviso'
  | 'recuperacao';

interface DonoMateriaisRagdoll {
  refs: number;
  materiais: THREE.Material[];
}

interface PecaRagdollAtiva {
  obj: THREE.Object3D;
  sim: CorpoRagdollSim;
  donoMat: DonoMateriaisRagdoll;
  vida: number;
  vidaMax: number;
  escalaInicial: number;
}

export interface InimigoAtivo {
  id: number;
  arquetipo: ArquetipoInimigo;
  grupo: THREE.Group;
  corpoPivot: THREE.Group;
  cabecaPivot: THREE.Group;
  bracoEPivot: THREE.Group;
  bracoDPivot: THREE.Group;
  pernaEPivot: THREE.Group;
  pernaDPivot: THREE.Group;
  troncoGrupo: THREE.Group;
  corpoMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  escudo?: THREE.Object3D;
  drone?: THREE.Object3D;
  barraVidaFill: THREE.Mesh;
  pos: THREE.Vector3;
  centro: THREE.Vector3;
  velX: number;
  velZ: number;
  knockX: number;
  knockZ: number;
  yawAtual: number;
  inclinacaoX: number;
  inclinacaoZ: number;
  escalaBase: number;
  escalaYAtual: number;
  cabecaBaseY: number;
  recoilHit: number;
  vida: number;
  vidaMax: number;
  estado: EstadoInimigo;
  timerEstado: number;
  recargaInvestida: number;
  timerTrocaFlanco: number;
  investidaDirX: number;
  investidaDirZ: number;
  hitFlashTimer: number;
  ladoFlanco: number;
  passoFase: number;
  faseTempo: number;
  velocidadeBase: number;
}

export interface EventoInimigo {
  iniciouAviso: boolean;
  iniciouInvestida: boolean;
  posInvestida: THREE.Vector3 | null;
  desferiuGolpe: boolean;
  posAtacante: THREE.Vector3 | null;
  dano: number;
  impactosRagdoll: THREE.Vector3[];
}

const MAX_RAGDOLLS_PECAS = 48;
const _wPos = new THREE.Vector3();
const _wQuat = new THREE.Quaternion();
const _wEuler = new THREE.Euler();

/**
 * Textura procedural da blindagem peitoral (placas cinza-aço chanfradas,
 * costuras escuras, rebites e listras diagonais vermelhas de alerta).
 */
function criarTexturaPeito(variante: 'inf' | 'pat' | 'pes'): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = variante === 'pat' ? '#635947' : variante === 'pes' ? '#494d54' : '#535862';
  ctx.fillRect(0, 0, s, s);

  // Grão sutil metálico / tecido
  for (let i = 0; i < 900; i++) {
    const x = (((Math.sin(i * 17.3) * 43758.5) % 1) + 1) % 1 * s;
    const y = (((Math.sin(i * 49.1) * 19341.2) % 1) + 1) % 1 * s;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Painéis segmentados e contornos industriais estilo HQ
  ctx.strokeStyle = '#1b1d22';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, s - 16, s - 16);

  if (variante === 'pat') {
    // Colete tático com bolsos verticais (Patrulheiro / Reconhecimento)
    ctx.fillStyle = '#4a4235';
    ctx.fillRect(16, 130, s - 32, 92);
    for (let px = 22; px < s - 36; px += 54) {
      ctx.fillStyle = '#6f634f';
      ctx.fillRect(px, 138, 46, 76);
      ctx.strokeStyle = '#242019';
      ctx.lineWidth = 4;
      ctx.strokeRect(px, 138, 46, 76);
      ctx.fillStyle = '#383126';
      ctx.fillRect(px + 6, 162, 34, 8);
    }
    // Faixa superior escura no peito
    ctx.fillStyle = '#32363e';
    ctx.fillRect(16, 20, s - 32, 84);
  } else {
    // Placa peitoral blindada angular
    ctx.fillStyle = '#383c44';
    ctx.fillRect(24, 150, s - 48, 88);
    ctx.strokeStyle = '#1c1e24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(22, 136);
    ctx.lineTo(s - 22, 136);
    ctx.moveTo(s / 2, 14);
    ctx.lineTo(s / 2, 240);
    ctx.stroke();

    // Listras diagonais vermelhas de alerta fiéis às duas folhas conceituais
    ctx.fillStyle = '#cf2a20';
    for (let i = 0; i < (variante === 'pes' ? 3 : 2); i++) {
      const x0 = variante === 'pes' ? 148 + i * 24 : 156 + i * 24;
      ctx.beginPath();
      ctx.moveTo(x0, 96);
      ctx.lineTo(x0 + 13, 96);
      ctx.lineTo(x0 + 34, 42);
      ctx.lineTo(x0 + 21, 42);
      ctx.closePath();
      ctx.fill();
    }
    if (variante === 'inf') {
      // Listras sutis do lado esquerdo superior
      ctx.beginPath();
      ctx.moveTo(46, 86);
      ctx.lineTo(86, 114);
      ctx.lineTo(94, 102);
      ctx.lineTo(54, 74);
      ctx.closePath();
      ctx.fill();
    }
    // Placa de luz central no pesado
    if (variante === 'pes') {
      ctx.fillStyle = '#ff3828';
      ctx.fillRect(s / 2 - 22, 112, 44, 12);
    }
  }

  // Rebites
  ctx.fillStyle = '#737985';
  for (const [rx, ry] of [
    [22, 22], [s - 22, 22], [22, 124], [s - 22, 124],
    [22, s - 22], [s - 22, s - 22],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Textura procedural das ombreiras (triângulo vermelho invertido + listras).
 */
function criarTexturaOmbreira(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#535861';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#1b1d22';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, s - 8, s - 8);

  // Insígnia triangular vermelha invertida (assinatura da Torre Vermelha)
  ctx.fillStyle = '#d42c22';
  ctx.beginPath();
  ctx.moveTo(32, 34);
  ctx.lineTo(96, 34);
  ctx.lineTo(64, 92);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#201516';
  ctx.lineWidth = 3;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Textura procedural do escudo balístico pesado (listras de perigo + desgaste).
 */
function criarTexturaEscudo(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#40444d';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#1a1c22';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Listras de alerta diagonais inferiores
  ctx.fillStyle = '#c92820';
  for (let x = -40; x < w + 40; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, h - 22);
    ctx.lineTo(x + 14, h - 22);
    ctx.lineTo(x + 30, h - 54);
    ctx.lineTo(x + 16, h - 54);
    ctx.closePath();
    ctx.fill();
  }

  // Triângulo vermelho abaixo da fenda
  ctx.fillStyle = '#d42c22';
  ctx.beginPath();
  ctx.moveTo(46, 114);
  ctx.lineTo(82, 114);
  ctx.lineTo(64, 146);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Textura procedural para o antebraço com faixa de alerta diagonal vermelha.
 */
function criarTexturaBraco(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#4b5059';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#191b20';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, s - 6, s - 6);

  ctx.fillStyle = '#d1291f';
  for (let i = 0; i < 3; i++) {
    const x = 16 + i * 32;
    ctx.beginPath();
    ctx.moveTo(x, 92);
    ctx.lineTo(x + 16, 92);
    ctx.lineTo(x + 34, 36);
    ctx.lineTo(x + 18, 36);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class GerenciadorInimigos {
  private readonly scene: THREE.Scene;
  private readonly isSoftwareGl: boolean;
  private readonly geometrias: THREE.BufferGeometry[] = [];
  private readonly texturas: THREE.Texture[] = [];
  private readonly materiaisBase: THREE.Material[] = [];

  // Texturas compartilhadas entre todos os inimigos
  private readonly texPeitoInf: THREE.CanvasTexture;
  private readonly texPeitoPat: THREE.CanvasTexture;
  private readonly texPeitoPes: THREE.CanvasTexture;
  private readonly texOmbreira: THREE.CanvasTexture;
  private readonly texEscudo: THREE.CanvasTexture;
  private readonly texBraco: THREE.CanvasTexture;

  // Materiais compartilhados
  private readonly matTrajeEscuro: THREE.MeshStandardMaterial;
  private readonly matAcoArmadura: THREE.MeshStandardMaterial;
  private readonly matCaqui: THREE.MeshStandardMaterial;
  private readonly matBota: THREE.MeshStandardMaterial;
  private readonly matOmbreira: THREE.MeshStandardMaterial;
  private readonly matBracoAlerta: THREE.MeshStandardMaterial;
  private readonly matEscudo: THREE.MeshStandardMaterial;
  private readonly matArma: THREE.MeshStandardMaterial;
  private readonly matLaserBeam: THREE.MeshBasicMaterial;
  private ragdollHabilitado = true;
  private feixesLaserVisiveis = true;
  private readonly matSombra: THREE.MeshBasicMaterial;
  private readonly matBarraBg: THREE.MeshBasicMaterial;
  private readonly matBarraFill: THREE.MeshBasicMaterial;

  // Geometrias compartilhadas (proporções humanas realistas ~1.84 m)
  private readonly geos: {
    pelve: THREE.BufferGeometry;
    cinto: THREE.BufferGeometry;
    pouch: THREE.BufferGeometry;
    troncoSub: THREE.BufferGeometry;
    peitoInf: THREE.BufferGeometry;
    peitoPes: THREE.BufferGeometry;
    gola: THREE.BufferGeometry;
    mochila: THREE.BufferGeometry;
    mochilaPes: THREE.BufferGeometry;
    mochilaLed: THREE.BufferGeometry;
    capBase: THREE.BufferGeometry;
    capTopo: THREE.BufferGeometry;
    capQueixo: THREE.BufferGeometry;
    capOuvido: THREE.BufferGeometry;
    capCrista: THREE.BufferGeometry;
    visorSlit: THREE.BufferGeometry;
    antenaHaste: THREE.BufferGeometry;
    antenaPonta: THREE.BufferGeometry;
    ombreira: THREE.BufferGeometry;
    coxa: THREE.BufferGeometry;
    fitaCoxa: THREE.BufferGeometry;
    coldre: THREE.BufferGeometry;
    joelheira: THREE.BufferGeometry;
    canela: THREE.BufferGeometry;
    bota: THREE.BufferGeometry;
    bracoSup: THREE.BufferGeometry;
    antebraco: THREE.BufferGeometry;
    luva: THREE.BufferGeometry;
    rifleCorpo: THREE.BufferGeometry;
    rifleGuarda: THREE.BufferGeometry;
    rifleCoronha: THREE.BufferGeometry;
    rifleMag: THREE.BufferGeometry;
    rifleOptic: THREE.BufferGeometry;
    rifleCano: THREE.BufferGeometry;
    rifleLaser: THREE.BufferGeometry;
    laserFeixe: THREE.BufferGeometry;
    escudoCorpo: THREE.BufferGeometry;
    escudoFenda: THREE.BufferGeometry;
    droneCorpo: THREE.BufferGeometry;
    droneAsa: THREE.BufferGeometry;
    droneOlho: THREE.BufferGeometry;
    sombra: THREE.BufferGeometry;
    barraBg: THREE.BufferGeometry;
    barraFill: THREE.BufferGeometry;
    patPerna: THREE.BufferGeometry;
    patTronco: THREE.BufferGeometry;
    patCapacete: THREE.BufferGeometry;
    patVisor: THREE.BufferGeometry;
    patBraco: THREE.BufferGeometry;
    patArmaCurta: THREE.BufferGeometry;
    vespaCorpo: THREE.BufferGeometry;
    vespaPropulsor: THREE.BufferGeometry;
    vespaOlho: THREE.BufferGeometry;
  };

  readonly ativos: InimigoAtivo[] = [];
  private readonly ragdolls: PecaRagdollAtiva[] = [];
  private proximoId = 1;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    this.scene = scene;
    this.isSoftwareGl = isSoftwareGl;

    this.texPeitoInf = criarTexturaPeito('inf');
    this.texPeitoPat = criarTexturaPeito('pat');
    this.texPeitoPes = criarTexturaPeito('pes');
    this.texOmbreira = criarTexturaOmbreira();
    this.texEscudo = criarTexturaEscudo();
    this.texBraco = criarTexturaBraco();
    this.texturas.push(
      this.texPeitoInf,
      this.texPeitoPat,
      this.texPeitoPes,
      this.texOmbreira,
      this.texEscudo,
      this.texBraco,
    );

    this.matTrajeEscuro = new THREE.MeshStandardMaterial({
      color: 0x262930,
      roughness: 0.78,
      metalness: 0.22,
    });
    this.matAcoArmadura = new THREE.MeshStandardMaterial({
      color: 0x4c515a,
      roughness: 0.44,
      metalness: 0.68,
    });
    this.matCaqui = new THREE.MeshStandardMaterial({
      color: 0x625745,
      roughness: 0.82,
      metalness: 0.14,
    });
    this.matBota = new THREE.MeshStandardMaterial({
      color: 0x3b3530,
      roughness: 0.85,
      metalness: 0.18,
    });
    this.matOmbreira = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.texOmbreira,
      roughness: 0.48,
      metalness: 0.56,
    });
    this.matBracoAlerta = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.texBraco,
      roughness: 0.48,
      metalness: 0.58,
    });
    this.matEscudo = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.texEscudo,
      roughness: 0.46,
      metalness: 0.64,
    });
    this.matArma = new THREE.MeshStandardMaterial({
      color: 0x22252b,
      roughness: 0.36,
      metalness: 0.84,
    });
    this.matLaserBeam = new THREE.MeshBasicMaterial({
      color: 0xff1c12,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.matSombra = new THREE.MeshBasicMaterial({
      color: 0x050305,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.matBarraBg = new THREE.MeshBasicMaterial({
      color: 0x120b0d,
      side: THREE.DoubleSide,
    });
    this.matBarraFill = new THREE.MeshBasicMaterial({
      color: 0xff4236,
      side: THREE.DoubleSide,
    });

    this.materiaisBase.push(
      this.matTrajeEscuro,
      this.matAcoArmadura,
      this.matCaqui,
      this.matBota,
      this.matOmbreira,
      this.matBracoAlerta,
      this.matEscudo,
      this.matArma,
      this.matLaserBeam,
      this.matSombra,
      this.matBarraBg,
      this.matBarraFill,
    );

    const reg = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometrias.push(g);
      return g;
    };

    this.geos = {
      pelve: reg(new THREE.BoxGeometry(0.4, 0.2, 0.24)),
      cinto: reg(new THREE.BoxGeometry(0.44, 0.08, 0.28)),
      pouch: reg(new THREE.BoxGeometry(0.11, 0.14, 0.08)),
      troncoSub: reg(new THREE.BoxGeometry(0.42, 0.54, 0.24)),
      peitoInf: reg(new THREE.BoxGeometry(0.46, 0.44, 0.3)),
      peitoPes: reg(new THREE.BoxGeometry(0.56, 0.5, 0.36)),
      gola: reg(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 8)),
      mochila: reg(new THREE.BoxGeometry(0.32, 0.42, 0.2)),
      mochilaPes: reg(new THREE.BoxGeometry(0.42, 0.48, 0.26)),
      mochilaLed: reg(new THREE.BoxGeometry(0.12, 0.06, 0.04)),
      capBase: reg(new THREE.BoxGeometry(0.28, 0.26, 0.29)),
      capTopo: reg(new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      capQueixo: reg(new THREE.BoxGeometry(0.24, 0.12, 0.16)),
      capOuvido: reg(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 8)),
      capCrista: reg(new THREE.BoxGeometry(0.08, 0.05, 0.26)),
      visorSlit: reg(new THREE.BoxGeometry(0.24, 0.072, 0.06)),
      antenaHaste: reg(new THREE.CylinderGeometry(0.01, 0.012, 0.3, 5)),
      antenaPonta: reg(new THREE.SphereGeometry(0.024, 6, 6)),
      ombreira: reg(new THREE.BoxGeometry(0.22, 0.21, 0.24)),
      coxa: reg(new THREE.CylinderGeometry(0.095, 0.082, 0.42, 7)),
      fitaCoxa: reg(new THREE.CylinderGeometry(0.102, 0.098, 0.055, 7)),
      coldre: reg(new THREE.BoxGeometry(0.09, 0.19, 0.14)),
      joelheira: reg(new THREE.BoxGeometry(0.13, 0.14, 0.09)),
      canela: reg(new THREE.CylinderGeometry(0.086, 0.074, 0.38, 7)),
      bota: reg(new THREE.BoxGeometry(0.14, 0.12, 0.26)),
      bracoSup: reg(new THREE.CylinderGeometry(0.072, 0.064, 0.28, 6)),
      antebraco: reg(new THREE.BoxGeometry(0.12, 0.28, 0.12)),
      luva: reg(new THREE.BoxGeometry(0.1, 0.11, 0.1)),
      rifleCorpo: reg(new THREE.BoxGeometry(0.07, 0.11, 0.42)),
      rifleGuarda: reg(new THREE.BoxGeometry(0.075, 0.085, 0.26)),
      rifleCoronha: reg(new THREE.BoxGeometry(0.06, 0.1, 0.2)),
      rifleMag: reg(new THREE.BoxGeometry(0.05, 0.15, 0.075)),
      rifleOptic: reg(new THREE.BoxGeometry(0.048, 0.045, 0.1)),
      rifleCano: reg(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 6)),
      rifleLaser: reg(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 6)),
      laserFeixe: reg(new THREE.CylinderGeometry(0.006, 0.006, 2.2, 4)),
      escudoCorpo: reg(new THREE.BoxGeometry(0.56, 1.24, 0.09)),
      escudoFenda: reg(new THREE.BoxGeometry(0.28, 0.075, 0.11)),
      droneCorpo: reg(new THREE.BoxGeometry(0.32, 0.18, 0.28)),
      droneAsa: reg(new THREE.BoxGeometry(0.62, 0.05, 0.1)),
      droneOlho: reg(new THREE.BoxGeometry(0.11, 0.08, 0.05)),
      sombra: reg(new THREE.CircleGeometry(0.7, 16)),
      barraBg: reg(new THREE.PlaneGeometry(0.78, 0.08)),
      barraFill: reg(new THREE.PlaneGeometry(0.72, 0.05)),
      patPerna: reg(new THREE.BoxGeometry(0.14, 0.78, 0.17)),
      patTronco: reg(new THREE.BoxGeometry(0.42, 0.66, 0.25)),
      patCapacete: reg(new THREE.BoxGeometry(0.27, 0.24, 0.27)),
      patVisor: reg(
        (() => {
          const shape = new THREE.Shape();
          shape.moveTo(-0.125, 0.04);
          shape.lineTo(0, -0.008);
          shape.lineTo(0.125, 0.04);
          shape.lineTo(0.115, -0.028);
          shape.lineTo(0, -0.068);
          shape.lineTo(-0.115, -0.028);
          shape.closePath();
          const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
          g.center();
          return g;
        })(),
      ),
      patBraco: reg(new THREE.BoxGeometry(0.11, 0.44, 0.12)),
      patArmaCurta: reg(new THREE.BoxGeometry(0.065, 0.1, 0.36)),
      vespaCorpo: reg(
        (() => {
          const g = new THREE.SphereGeometry(0.32, 12, 8);
          g.scale(1.18, 0.56, 1.05);
          return g;
        })(),
      ),
      vespaPropulsor: reg(new THREE.CylinderGeometry(0.085, 0.068, 0.14, 8)),
      vespaOlho: reg(new THREE.SphereGeometry(0.09, 8, 6)),
    };
  }

  get vivosParaRaycast(): InimigoAtivo[] {
    return this.ativos;
  }

  get quantidadeVivos(): number {
    return this.ativos.length;
  }

  private criarRifleTatico(visorMat: THREE.MeshStandardMaterial, pesado: boolean): THREE.Group {
    const r = new THREE.Group();
    const s = pesado ? 1.3 : 1.18;

    const corpo = new THREE.Mesh(this.geos.rifleCorpo, this.matArma);
    r.add(corpo);

    const guarda = new THREE.Mesh(this.geos.rifleGuarda, this.matAcoArmadura);
    guarda.position.set(0, 0.005, 0.28);
    r.add(guarda);

    const faixaArma = new THREE.Mesh(this.geos.mochilaLed, visorMat);
    faixaArma.scale.set(0.7, 0.35, 3.6);
    faixaArma.position.set(0.036, 0.005, 0.27);
    r.add(faixaArma);

    const coronha = new THREE.Mesh(this.geos.rifleCoronha, this.matTrajeEscuro);
    coronha.position.set(0, -0.01, -0.26);
    r.add(coronha);

    const mag = new THREE.Mesh(this.geos.rifleMag, this.matTrajeEscuro);
    mag.position.set(0, -0.1, 0.06);
    mag.rotation.x = 0.22;
    r.add(mag);

    const optic = new THREE.Mesh(this.geos.rifleOptic, this.matAcoArmadura);
    optic.position.set(0, 0.075, -0.02);
    r.add(optic);

    const cano = new THREE.Mesh(this.geos.rifleCano, this.matArma);
    cano.rotation.x = Math.PI / 2;
    cano.position.set(0, 0.02, 0.45);
    r.add(cano);

    // Módulo laser sob o guarda-mão + feixe fino vermelho (como nas artes conceituais)
    const laserMod = new THREE.Mesh(this.geos.rifleLaser, this.matArma);
    laserMod.rotation.x = Math.PI / 2;
    laserMod.position.set(0, -0.045, 0.32);
    r.add(laserMod);

    const laserTip = new THREE.Mesh(this.geos.antenaPonta, visorMat);
    laserTip.scale.setScalar(0.85);
    laserTip.position.set(0, -0.045, 0.4);
    r.add(laserTip);

    const feixe = new THREE.Mesh(this.geos.laserFeixe, this.matLaserBeam);
    feixe.rotation.x = Math.PI / 2;
    feixe.scale.set(1, 0.78, 1);
    feixe.position.set(0, -0.045, 1.25);
    feixe.visible = this.feixesLaserVisiveis;
    feixe.userData.ignorarRaycast = true;
    r.add(feixe);

    r.scale.setScalar(s);
    return r;
  }

  private criarPernaArticulada(lado: -1 | 1, pesado: boolean): THREE.Group {
    const hip = new THREE.Group();
    hip.position.set(lado * (pesado ? 0.165 : 0.135), 0.88, 0);

    const coxa = new THREE.Mesh(this.geos.coxa, this.matTrajeEscuro);
    coxa.position.y = -0.21;
    coxa.castShadow = !this.isSoftwareGl;
    hip.add(coxa);

    // Tiras cáqui na coxa + coldre lateral (como nas vistas frontal/lateral da arte)
    const fita1 = new THREE.Mesh(this.geos.fitaCoxa, this.matCaqui);
    fita1.position.y = -0.15;
    hip.add(fita1);

    const fita2 = new THREE.Mesh(this.geos.fitaCoxa, this.matCaqui);
    fita2.position.y = -0.28;
    hip.add(fita2);

    const coldre = new THREE.Mesh(this.geos.coldre, this.matCaqui);
    coldre.position.set(lado * 0.11, -0.22, 0.01);
    hip.add(coldre);

    // Joelheira blindada
    const joelho = new THREE.Mesh(this.geos.joelheira, this.matAcoArmadura);
    joelho.position.set(0, -0.43, 0.08);
    hip.add(joelho);

    // Canela / exo-estrutura blindada
    const canela = new THREE.Mesh(this.geos.canela, this.matAcoArmadura);
    canela.position.set(0, -0.63, -0.01);
    canela.castShadow = !this.isSoftwareGl;
    hip.add(canela);

    // Bota tática pesada apoiada no chão (y ≈ -0.88 -> 0 no mundo)
    const bota = new THREE.Mesh(this.geos.bota, this.matBota);
    bota.position.set(0, -0.82, 0.06);
    hip.add(bota);

    return hip;
  }

  private criarBracoArticulado(
    lado: -1 | 1,
    usaAlerta: boolean,
    pesado: boolean,
  ): THREE.Group {
    const ombroPivot = new THREE.Group();
    ombroPivot.position.set(lado * (pesado ? 0.34 : 0.285), 1.44, 0);

    // Ombreira blindada com triângulo vermelho invertido
    const ombreira = new THREE.Mesh(this.geos.ombreira, this.matOmbreira);
    ombreira.scale.setScalar(pesado ? 1.24 : 1.0);
    ombreira.position.set(lado * 0.05, 0.03, 0);
    ombreira.rotation.z = -lado * 0.22;
    ombroPivot.add(ombreira);

    // Braço superior
    const sup = new THREE.Mesh(this.geos.bracoSup, this.matTrajeEscuro);
    sup.position.set(lado * 0.04, -0.14, 0);
    ombroPivot.add(sup);

    // Antebraço blindado (com listras vermelhas de alerta no lado direito ou ambos)
    const ante = new THREE.Mesh(
      this.geos.antebraco,
      usaAlerta ? this.matBracoAlerta : this.matAcoArmadura,
    );
    ante.position.set(lado * 0.04, -0.36, 0.09);
    ante.rotation.x = -0.58;
    ante.castShadow = !this.isSoftwareGl;
    ombroPivot.add(ante);

    // Luva tática
    const luva = new THREE.Mesh(this.geos.luva, this.matTrajeEscuro);
    luva.position.set(0, -0.17, 0.0);
    ante.add(luva);

    return ombroPivot;
  }

  spawnar(
    arquetipo: ArquetipoInimigo,
    posJogador: THREE.Vector3,
    pontoForcado?: { x: number; z: number },
    idForcado?: number,
  ): void {
    let melhorPonto = pontoForcado ?? PONTOS_SPAWN_INIMIGOS[0];
    if (!pontoForcado) {
      let maiorDist = -1;
      for (const p of PONTOS_SPAWN_INIMIGOS) {
        const d = Math.hypot(p.x - posJogador.x, p.z - posJogador.z);
        const jitter = Math.random() * 2.5;
        if (d + jitter > maiorDist) {
          maiorDist = d + jitter;
          melhorPonto = p;
        }
      }
    }

    const isPatrulheiro = arquetipo === 'flanqueador';
    const isPesado = arquetipo === 'investida';
    const isDrone = arquetipo === 'drone';

    // Materiais individuais apenas para peito (permite hit flash branco por inimigo) e visor
    const corVisor = isDrone ? 0xff4a1c : isPatrulheiro ? 0xee2e18 : isPesado ? 0xf22810 : 0xe6140c;
    const corpoMat = isDrone
      ? new THREE.MeshStandardMaterial({
          color: 0x3f444e,
          roughness: 0.38,
          metalness: 0.72,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: isPatrulheiro
            ? this.texPeitoPat
            : isPesado
              ? this.texPeitoPes
              : this.texPeitoInf,
          roughness: isPatrulheiro ? 0.68 : 0.44,
          metalness: isPatrulheiro ? 0.28 : 0.62,
        });
    const visorMat = new THREE.MeshStandardMaterial({
      color: isPatrulheiro ? 0x6b1208 : 0x5c0a06,
      emissive: corVisor,
      emissiveIntensity: isDrone ? 1.85 : 1.38,
      roughness: 0.16,
    });

    const id = idForcado ?? this.proximoId++;
    if (idForcado !== undefined && idForcado >= this.proximoId) {
      this.proximoId = idForcado + 1;
    }
    const grupo = new THREE.Group();
    grupo.userData.inimigoId = id;
    grupo.position.set(melhorPonto.x, isDrone ? 1.65 : 0, melhorPonto.z);

    if (isDrone) {
      // Vespa (Etapa B): esfera achatada + 4 propulsores + olho emissivo + barra HP = 8 meshes totais
      const corpoPivot = new THREE.Group();
      grupo.add(corpoPivot);

      const troncoGrupo = new THREE.Group();
      const corpo = new THREE.Mesh(this.geos.vespaCorpo, corpoMat);
      corpo.castShadow = !this.isSoftwareGl;
      troncoGrupo.add(corpo);
      corpoPivot.add(troncoGrupo);

      const cabecaPivot = new THREE.Group();
      const olho = new THREE.Mesh(this.geos.vespaOlho, visorMat);
      olho.position.set(0, 0, 0.31);
      cabecaPivot.add(olho);
      corpoPivot.add(cabecaPivot);

      const criarPropulsor = (x: number, z: number): THREE.Group => {
        const piv = new THREE.Group();
        piv.position.set(x, -0.06, z);
        const prop = new THREE.Mesh(this.geos.vespaPropulsor, this.matAcoArmadura);
        prop.castShadow = !this.isSoftwareGl;
        piv.add(prop);
        return piv;
      };
      const bracoEPivot = criarPropulsor(-0.36, 0.24);
      const bracoDPivot = criarPropulsor(0.36, 0.24);
      const pernaEPivot = criarPropulsor(-0.36, -0.24);
      const pernaDPivot = criarPropulsor(0.36, -0.24);
      corpoPivot.add(bracoEPivot, bracoDPivot, pernaEPivot, pernaDPivot);

      const barraGrupo = new THREE.Group();
      barraGrupo.position.set(0, 0.48, 0);
      barraGrupo.userData.ignorarRaycast = true;
      const barraBg = new THREE.Mesh(this.geos.barraBg, this.matBarraBg);
      barraBg.userData.ignorarRaycast = true;
      const barraVidaFill = new THREE.Mesh(this.geos.barraFill, this.matBarraFill);
      barraVidaFill.position.set(0, 0, 0.01);
      barraVidaFill.userData.ignorarRaycast = true;
      barraGrupo.add(barraBg, barraVidaFill);
      grupo.add(barraGrupo);

      this.scene.add(grupo);
      const yawInicial = Math.atan2(posJogador.x - melhorPonto.x, posJogador.z - melhorPonto.z);
      grupo.rotation.y = yawInicial;
      const vidaMax = obterVidaMaximaInimigo(arquetipo);

      this.ativos.push({
        id,
        arquetipo,
        grupo,
        corpoPivot,
        cabecaPivot,
        bracoEPivot,
        bracoDPivot,
        pernaEPivot,
        pernaDPivot,
        troncoGrupo,
        corpoMat,
        visorMat,
        barraVidaFill,
        pos: new THREE.Vector3(melhorPonto.x, 1.65, melhorPonto.z),
        centro: new THREE.Vector3(melhorPonto.x, 1.65, melhorPonto.z),
        velX: 0,
        velZ: 0,
        knockX: 0,
        knockZ: 0,
        yawAtual: yawInicial,
        inclinacaoX: 0,
        inclinacaoZ: 0,
        escalaBase: 1.0,
        escalaYAtual: 1,
        cabecaBaseY: 0,
        recoilHit: 0,
        vida: vidaMax,
        vidaMax,
        estado: 'aproximar',
        timerEstado: 0,
        recargaInvestida: 2.0 + Math.random() * 1.4,
        timerTrocaFlanco: 2.2 + Math.random() * 1.8,
        investidaDirX: 0,
        investidaDirZ: 1,
        hitFlashTimer: 0,
        ladoFlanco: Math.random() < 0.5 ? -1 : 1,
        passoFase: Math.random() * Math.PI * 2,
        faseTempo: Math.random() * 6.28,
        velocidadeBase: 5.9,
      });
      return;
    }

    if (isPatrulheiro) {
      // Patrulheiro (Etapa A): altura exata 1,78 m, 10 meshes totais (8 corpo/arma + 2 barra HP)
      const corpoPivot = new THREE.Group();
      grupo.add(corpoPivot);

      const pernaEPivot = new THREE.Group();
      pernaEPivot.position.set(-0.12, 0.78, 0);
      const pernaE = new THREE.Mesh(this.geos.patPerna, this.matTrajeEscuro);
      pernaE.position.y = -0.39;
      pernaE.castShadow = !this.isSoftwareGl;
      pernaEPivot.add(pernaE);

      const pernaDPivot = new THREE.Group();
      pernaDPivot.position.set(0.12, 0.78, 0);
      const pernaD = new THREE.Mesh(this.geos.patPerna, this.matTrajeEscuro);
      pernaD.position.y = -0.39;
      pernaD.castShadow = !this.isSoftwareGl;
      pernaDPivot.add(pernaD);
      corpoPivot.add(pernaEPivot, pernaDPivot);

      const troncoGrupo = new THREE.Group();
      const tronco = new THREE.Mesh(this.geos.patTronco, corpoMat);
      tronco.position.y = 1.11;
      tronco.castShadow = !this.isSoftwareGl;
      troncoGrupo.add(tronco);
      corpoPivot.add(troncoGrupo);

      const cabecaBaseY = 1.56;
      const cabecaPivot = new THREE.Group();
      cabecaPivot.position.set(0, cabecaBaseY, 0);
      const capacete = new THREE.Mesh(this.geos.patCapacete, this.matAcoArmadura);
      capacete.position.y = 0.1; // topo exato em 1,56 + 0,10 + 0,12 = 1,78 m
      capacete.castShadow = !this.isSoftwareGl;
      const visor = new THREE.Mesh(this.geos.patVisor, visorMat);
      visor.position.set(0, 0.105, 0.135);
      cabecaPivot.add(capacete, visor);
      corpoPivot.add(cabecaPivot);

      const bracoEPivot = new THREE.Group();
      bracoEPivot.position.set(-0.265, 1.38, 0);
      const bracoE = new THREE.Mesh(this.geos.patBraco, this.matBracoAlerta);
      bracoE.position.set(0, -0.2, 0.04);
      bracoE.rotation.x = -0.35;
      bracoE.castShadow = !this.isSoftwareGl;
      bracoEPivot.add(bracoE);

      const bracoDPivot = new THREE.Group();
      bracoDPivot.position.set(0.265, 1.38, 0);
      const bracoD = new THREE.Mesh(this.geos.patBraco, this.matBracoAlerta);
      bracoD.position.set(0, -0.2, 0.04);
      bracoD.rotation.x = -0.35;
      bracoD.castShadow = !this.isSoftwareGl;
      const armaCurta = new THREE.Mesh(this.geos.patArmaCurta, this.matArma);
      armaCurta.position.set(-0.09, -0.34, 0.24);
      bracoDPivot.add(bracoD, armaCurta);
      corpoPivot.add(bracoEPivot, bracoDPivot);

      const barraGrupo = new THREE.Group();
      barraGrupo.position.set(0, 2.04, 0);
      barraGrupo.userData.ignorarRaycast = true;
      const barraBg = new THREE.Mesh(this.geos.barraBg, this.matBarraBg);
      barraBg.userData.ignorarRaycast = true;
      const barraVidaFill = new THREE.Mesh(this.geos.barraFill, this.matBarraFill);
      barraVidaFill.position.set(0, 0, 0.01);
      barraVidaFill.userData.ignorarRaycast = true;
      barraGrupo.add(barraBg, barraVidaFill);
      grupo.add(barraGrupo);

      this.scene.add(grupo);
      const yawInicial = Math.atan2(posJogador.x - melhorPonto.x, posJogador.z - melhorPonto.z);
      grupo.rotation.y = yawInicial;
      const vidaMax = obterVidaMaximaInimigo(arquetipo);

      this.ativos.push({
        id,
        arquetipo,
        grupo,
        corpoPivot,
        cabecaPivot,
        bracoEPivot,
        bracoDPivot,
        pernaEPivot,
        pernaDPivot,
        troncoGrupo,
        corpoMat,
        visorMat,
        barraVidaFill,
        pos: new THREE.Vector3(melhorPonto.x, 0, melhorPonto.z),
        centro: new THREE.Vector3(melhorPonto.x, 1.05, melhorPonto.z),
        velX: 0,
        velZ: 0,
        knockX: 0,
        knockZ: 0,
        yawAtual: yawInicial,
        inclinacaoX: 0,
        inclinacaoZ: 0,
        escalaBase: 1.0,
        escalaYAtual: 1,
        cabecaBaseY,
        recoilHit: 0,
        vida: vidaMax,
        vidaMax,
        estado: 'aproximar',
        timerEstado: 0,
        recargaInvestida: 2.0 + Math.random() * 1.4,
        timerTrocaFlanco: 2.4 + Math.random() * 2.0,
        investidaDirX: 0,
        investidaDirZ: 1,
        hitFlashTimer: 0,
        ladoFlanco: Math.random() < 0.5 ? -1 : 1,
        passoFase: Math.random() * Math.PI * 2,
        faseTempo: Math.random() * 6.28,
        velocidadeBase: 5.6,
      });
      return;
    }

    // Sombra de contato rente ao piso
    const sombra = new THREE.Mesh(this.geos.sombra, this.matSombra);
    sombra.rotation.x = -Math.PI / 2;
    sombra.position.y = 0.018;
    sombra.userData.ignorarRaycast = true;
    grupo.add(sombra);

    const corpoPivot = new THREE.Group();
    grupo.add(corpoPivot);

    // Pernas humanas articuladas (pivô no quadril em y=0.88)
    const pernaEPivot = this.criarPernaArticulada(-1, isPesado);
    const pernaDPivot = this.criarPernaArticulada(1, isPesado);
    corpoPivot.add(pernaEPivot, pernaDPivot);

    // Tronco composto (pelve, cinto cáqui com bolsos, colete/peitoral, gola e mochila com bateria)
    const troncoGrupo = new THREE.Group();
    corpoPivot.add(troncoGrupo);

    const pelve = new THREE.Mesh(this.geos.pelve, this.matTrajeEscuro);
    pelve.position.y = 0.9;
    troncoGrupo.add(pelve);

    const cinto = new THREE.Mesh(this.geos.cinto, this.matCaqui);
    cinto.position.y = 0.98;
    troncoGrupo.add(cinto);

    for (const px of [-0.18, -0.06, 0.06, 0.18]) {
      const pouch = new THREE.Mesh(this.geos.pouch, this.matCaqui);
      pouch.position.set(px, 0.99, 0.145);
      troncoGrupo.add(pouch);
    }

    const sub = new THREE.Mesh(this.geos.troncoSub, this.matTrajeEscuro);
    sub.position.y = 1.26;
    troncoGrupo.add(sub);

    const peito = new THREE.Mesh(
      isPesado ? this.geos.peitoPes : this.geos.peitoInf,
      corpoMat,
    );
    peito.position.y = 1.3;
    peito.castShadow = !this.isSoftwareGl;
    troncoGrupo.add(peito);

    const gola = new THREE.Mesh(this.geos.gola, this.matAcoArmadura);
    gola.position.y = 1.54;
    troncoGrupo.add(gola);

    // Mochila de suporte / bateria traseira (idêntica à Vista Traseira das duas folhas!)
    const mochila = new THREE.Mesh(
      isPesado ? this.geos.mochilaPes : this.geos.mochila,
      this.matAcoArmadura,
    );
    mochila.position.set(0, 1.31, isPesado ? -0.26 : -0.22);
    troncoGrupo.add(mochila);

    const ledMochila1 = new THREE.Mesh(this.geos.mochilaLed, visorMat);
    ledMochila1.position.set(0, 0.06, isPesado ? -0.14 : -0.11);
    mochila.add(ledMochila1);

    const ledMochila2 = new THREE.Mesh(this.geos.mochilaLed, visorMat);
    ledMochila2.scale.set(0.65, 0.7, 1);
    ledMochila2.position.set(0, -0.08, isPesado ? -0.14 : -0.11);
    mochila.add(ledMochila2);

    // Cabeça / Capacete tático fiel às folhas conceituais
    const cabecaPivot = new THREE.Group();
    cabecaPivot.position.set(0, 1.71, 0);
    corpoPivot.add(cabecaPivot);

    const capBase = new THREE.Mesh(this.geos.capBase, this.matAcoArmadura);
    cabecaPivot.add(capBase);

    const capTopo = new THREE.Mesh(this.geos.capTopo, this.matAcoArmadura);
    capTopo.position.y = 0.07;
    cabecaPivot.add(capTopo);

    const crista = new THREE.Mesh(this.geos.capCrista, this.matTrajeEscuro);
    crista.position.set(0, 0.19, 0.02);
    cabecaPivot.add(crista);

    const queixo = new THREE.Mesh(this.geos.capQueixo, this.matTrajeEscuro);
    queixo.position.set(0, -0.075, 0.1);
    cabecaPivot.add(queixo);

    for (const side of [-1, 1]) {
      const ouvido = new THREE.Mesh(this.geos.capOuvido, this.matTrajeEscuro);
      ouvido.rotation.z = Math.PI / 2;
      ouvido.position.set(side * 0.155, -0.01, -0.01);
      cabecaPivot.add(ouvido);
    }

    const visor = new THREE.Mesh(this.geos.visorSlit, visorMat);
    visor.position.set(0, 0.015, 0.145);
    cabecaPivot.add(visor);

    // Antena tática com LED vermelho na ponta (1 no soldado/patrulheiro, 2 no pesado)
    const antLados = isPesado ? [-0.14, 0.14] : [0.15];
    for (const ax of antLados) {
      const haste = new THREE.Mesh(this.geos.antenaHaste, this.matArma);
      haste.position.set(ax, 0.22, -0.09);
      cabecaPivot.add(haste);

      const ponta = new THREE.Mesh(this.geos.antenaPonta, visorMat);
      ponta.position.set(ax, 0.37, -0.09);
      cabecaPivot.add(ponta);
    }

    // Braços articulados nos ombros + Rifle Tático + Escudo Balístico no Pesado
    const bracoEPivot = this.criarBracoArticulado(-1, !isPesado, isPesado);
    const bracoDPivot = this.criarBracoArticulado(1, true, isPesado);
    corpoPivot.add(bracoEPivot, bracoDPivot);

    const rifle = this.criarRifleTatico(visorMat, isPesado);
    rifle.position.set(isPesado ? -0.14 : -0.16, -0.34, 0.34);
    rifle.rotation.set(0.02, 0.18, 0);
    bracoDPivot.add(rifle);

    let escudoObj: THREE.Object3D | undefined;
    let droneObj: THREE.Object3D | undefined;
    if (isPesado) {
      // Escudo balístico reforçado com fenda luminosa (variante pesada da Folha 1!)
      const escGrupo = new THREE.Group();
      const escCorpo = new THREE.Mesh(this.geos.escudoCorpo, this.matEscudo);
      escGrupo.add(escCorpo);
      const fenda = new THREE.Mesh(this.geos.escudoFenda, visorMat);
      fenda.position.set(0, 0.34, 0.01);
      escGrupo.add(fenda);
      escGrupo.position.set(-0.18, -0.34, 0.38);
      escGrupo.rotation.y = 0.28;
      bracoEPivot.add(escGrupo);
      escudoObj = escGrupo;

      // Drone compacto de escolta (referência da arte da sala)
      const drone = new THREE.Group();
      const dc = new THREE.Mesh(this.geos.droneCorpo, this.matAcoArmadura);
      drone.add(dc);
      const asas = new THREE.Mesh(this.geos.droneAsa, this.matTrajeEscuro);
      asas.position.set(0, 0.05, -0.02);
      drone.add(asas);
      const olho = new THREE.Mesh(this.geos.droneOlho, visorMat);
      olho.position.set(0, 0, 0.145);
      drone.add(olho);
      drone.position.set(0.76, 2.08, 0.12);
      grupo.add(drone);
      droneObj = drone;
    }

    // Barra de vida compacta acima da antena sempre voltada para a câmera
    const barraGrupo = new THREE.Group();
    barraGrupo.position.set(0, isPesado ? 2.48 : 2.32, 0);
    barraGrupo.userData.ignorarRaycast = true;
    const barraBg = new THREE.Mesh(this.geos.barraBg, this.matBarraBg);
    barraBg.userData.ignorarRaycast = true;
    barraGrupo.add(barraBg);

    const barraVidaFill = new THREE.Mesh(this.geos.barraFill, this.matBarraFill);
    barraVidaFill.position.set(0, 0, 0.01);
    barraVidaFill.userData.ignorarRaycast = true;
    barraGrupo.add(barraVidaFill);
    grupo.add(barraGrupo);

    const escalaBase = isPesado ? 1.1 : isPatrulheiro ? 0.96 : 1.02;
    grupo.scale.setScalar(escalaBase);

    this.scene.add(grupo);

    const yawInicial = Math.atan2(posJogador.x - melhorPonto.x, posJogador.z - melhorPonto.z);
    grupo.rotation.y = yawInicial;

    const velBase = isPesado ? 4.35 : isPatrulheiro ? 5.6 : 4.25;

    this.ativos.push({
      id,
      arquetipo,
      grupo,
      corpoPivot,
      cabecaPivot,
      bracoEPivot,
      bracoDPivot,
      pernaEPivot,
      pernaDPivot,
      troncoGrupo,
      corpoMat,
      visorMat,
      escudo: escudoObj,
      drone: droneObj,
      barraVidaFill,
      pos: new THREE.Vector3(melhorPonto.x, 0, melhorPonto.z),
      centro: new THREE.Vector3(melhorPonto.x, 1.15, melhorPonto.z),
      velX: 0,
      velZ: 0,
      knockX: 0,
      knockZ: 0,
      yawAtual: yawInicial,
      inclinacaoX: 0,
      inclinacaoZ: 0,
      escalaBase,
      escalaYAtual: 1,
      cabecaBaseY: 1.71,
      recoilHit: 0,
      vida: obterVidaMaximaInimigo(arquetipo),
      vidaMax: obterVidaMaximaInimigo(arquetipo),
      estado: 'aproximar',
      timerEstado: 0,
      recargaInvestida: 2.0 + Math.random() * 1.4,
      timerTrocaFlanco: 2.4 + Math.random() * 2.0,
      investidaDirX: 0,
      investidaDirZ: 1,
      hitFlashTimer: 0,
      ladoFlanco: Math.random() < 0.5 ? -1 : 1,
      passoFase: Math.random() * Math.PI * 2,
      faseTempo: Math.random() * 6.28,
      velocidadeBase: velBase,
    });
  }

  /**
   * Desmonta o soldado em grupos articulados completos (tronco+mochila, capacete+antena,
   * braços+rifle, pernas+botas, escudo/drone) com física real de ragdoll.
   */
  aplicarGraficos(opts: { ragdollFisico: boolean; feixesLaser: boolean }): void {
    this.ragdollHabilitado = opts.ragdollFisico;
    this.feixesLaserVisiveis = opts.feixesLaser;
    this.matLaserBeam.opacity = opts.feixesLaser ? 0.46 : 0;
    this.matLaserBeam.visible = opts.feixesLaser;
  }

  private detonarRagdoll(e: InimigoAtivo, dirX: number, dirZ: number): void {
    if (!this.ragdollHabilitado) {
      this.scene.remove(e.grupo);
      e.corpoMat.dispose();
      e.visorMat.dispose();
      return;
    }
    e.grupo.updateMatrixWorld(true);
    e.corpoMat.emissive.setHex(0x000000);
    e.corpoMat.emissiveIntensity = 0;
    e.visorMat.emissiveIntensity = 0.25;

    const specs: Array<{
      obj: THREE.Object3D;
      alturaMin: number;
      raio: number;
      impulsoMult: number;
      upPop: number;
    }> = [
      { obj: e.troncoGrupo, alturaMin: 0.34, raio: 0.36, impulsoMult: 1.0, upPop: 3.6 },
      { obj: e.cabecaPivot, alturaMin: 0.18, raio: 0.2, impulsoMult: 1.35, upPop: 5.8 },
      { obj: e.pernaEPivot, alturaMin: 0.18, raio: 0.18, impulsoMult: 0.85, upPop: 3.0 },
      { obj: e.pernaDPivot, alturaMin: 0.18, raio: 0.18, impulsoMult: 0.85, upPop: 3.0 },
      { obj: e.bracoEPivot, alturaMin: 0.16, raio: 0.16, impulsoMult: 1.35, upPop: 4.8 },
      { obj: e.bracoDPivot, alturaMin: 0.16, raio: 0.16, impulsoMult: 1.45, upPop: 5.1 },
    ];
    if (e.drone) {
      specs.push({ obj: e.drone, alturaMin: 0.15, raio: 0.2, impulsoMult: 1.55, upPop: 6.4 });
    }

    while (this.ragdolls.length + specs.length > MAX_RAGDOLLS_PECAS) {
      const antiga = this.ragdolls.shift();
      if (antiga) {
        this.liberarPecaRagdoll(antiga);
      }
    }

    const donoMat: DonoMateriaisRagdoll = {
      refs: specs.length,
      materiais: [e.corpoMat, e.visorMat],
    };

    for (const spec of specs) {
      spec.obj.getWorldPosition(_wPos);
      spec.obj.getWorldQuaternion(_wQuat);
      _wEuler.setFromQuaternion(_wQuat);

      spec.obj.removeFromParent();
      this.scene.add(spec.obj);
      spec.obj.position.copy(_wPos);
      spec.obj.quaternion.copy(_wQuat);
      spec.obj.scale.setScalar(e.escalaBase);

      const spreadX = (Math.random() - 0.5) * 4.4;
      const spreadZ = (Math.random() - 0.5) * 4.4;
      const forca = (4.8 + Math.random() * 2.4) * spec.impulsoMult;

      const sim: CorpoRagdollSim = {
        x: _wPos.x,
        y: Math.max(spec.alturaMin + 0.04, _wPos.y),
        z: _wPos.z,
        vx: e.velX * 0.4 + dirX * forca + spreadX,
        vy: spec.upPop + Math.random() * 2.0,
        vz: e.velZ * 0.4 + dirZ * forca + spreadZ,
        rx: _wEuler.x,
        ry: _wEuler.y,
        rz: _wEuler.z,
        vrx: (Math.random() - 0.5) * 12,
        vry: (Math.random() - 0.5) * 10,
        vrz: (Math.random() - 0.5) * 12,
        alturaMin: spec.alturaMin * e.escalaBase,
        raio: spec.raio * e.escalaBase,
      };

      const vidaMax = 1.4 + Math.random() * 0.45;
      this.ragdolls.push({
        obj: spec.obj,
        sim,
        donoMat,
        vida: vidaMax,
        vidaMax,
        escalaInicial: e.escalaBase,
      });
    }

    this.scene.remove(e.grupo);
  }

  private liberarPecaRagdoll(peca: PecaRagdollAtiva): void {
    this.scene.remove(peca.obj);
    peca.donoMat.refs -= 1;
    if (peca.donoMat.refs <= 0) {
      peca.donoMat.materiais.forEach((m) => m.dispose());
    }
  }

  aplicarDano(
    id: number,
    dano: number,
    origemTiro?: THREE.Vector3,
  ): { morreu: boolean; pos: THREE.Vector3 | null } {
    const idx = this.ativos.findIndex((e) => e.id === id);
    if (idx === -1) return { morreu: false, pos: null };
    const ini = this.ativos[idx];

    ini.vida = Math.max(0, ini.vida - dano);
    ini.hitFlashTimer = 0.09;
    ini.recoilHit = 1.0;
    ini.corpoMat.emissive.setHex(0xffffff);
    ini.corpoMat.emissiveIntensity = 1.5;

    let dirX = 0;
    let dirZ = -1;
    if (origemTiro) {
      const kx = ini.pos.x - origemTiro.x;
      const kz = ini.pos.z - origemTiro.z;
      const kd = Math.hypot(kx, kz) || 1;
      dirX = kx / kd;
      dirZ = kz / kd;

      const forca = ini.arquetipo === 'investida' ? 2.6 : 4.2;
      ini.knockX += dirX * forca;
      ini.knockZ += dirZ * forca;

      if (ini.arquetipo === 'flanqueador' && ini.vida > 0) {
        ini.ladoFlanco *= -1;
        const perpX = -dirZ * ini.ladoFlanco;
        const perpZ = dirX * ini.ladoFlanco;
        ini.knockX += perpX * 4.8;
        ini.knockZ += perpZ * 4.8;
        ini.timerTrocaFlanco = 2.0 + Math.random() * 1.5;
      }
    }

    const frac = ini.vida / ini.vidaMax;
    ini.barraVidaFill.scale.x = Math.max(0.001, frac);
    ini.barraVidaFill.position.x = -0.36 * (1 - frac);

    if (ini.vida <= 0) {
      const posMorte = ini.centro.clone();
      this.ativos.splice(idx, 1);
      this.detonarRagdoll(ini, dirX, dirZ);
      return { morreu: true, pos: posMorte };
    }
    return { morreu: false, pos: ini.centro.clone() };
  }

  atualizar(dt: number, posJogador: THREE.Vector3, camera: THREE.Camera): EventoInimigo {
    let iniciouAviso = false;
    let iniciouInvestida = false;
    let posInvestida: THREE.Vector3 | null = null;
    let desferiuGolpe = false;
    let posAtacante: THREE.Vector3 | null = null;
    const impactosRagdoll: THREE.Vector3[] = [];

    for (let r = this.ragdolls.length - 1; r >= 0; r--) {
      const p = this.ragdolls[r];
      p.vida -= dt;
      if (p.vida <= 0) {
        this.liberarPecaRagdoll(p);
        this.ragdolls.splice(r, 1);
        continue;
      }

      const evtPeca = simularCorpoRagdoll(p.sim, dt);
      if (evtPeca.quicouChao && evtPeca.velocidadeImpacto > 2.8) {
        impactosRagdoll.push(new THREE.Vector3(p.sim.x, p.sim.y, p.sim.z));
      }

      p.obj.position.set(p.sim.x, p.sim.y, p.sim.z);
      p.obj.rotation.set(p.sim.rx, p.sim.ry, p.sim.rz);

      if (p.vida < 0.35) {
        const s = Math.max(0.02, (p.vida / 0.35) * p.escalaInicial);
        p.obj.scale.setScalar(s);
      }
    }

    for (let i = this.ativos.length - 1; i >= 0; i--) {
      const e = this.ativos[i];
      e.faseTempo += dt;

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) {
          e.corpoMat.emissive.setHex(0x000000);
          e.corpoMat.emissiveIntensity = 0;
        }
      }

      e.recoilHit = THREE.MathUtils.damp(e.recoilHit, 0, 14, dt);

      const decayKnock = Math.exp(-9.5 * dt);
      e.knockX *= decayKnock;
      e.knockZ *= decayKnock;

      const dx = posJogador.x - e.pos.x;
      const dz = posJogador.z - e.pos.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirJX = dx / dist;
      const dirJZ = dz / dist;
      const angAlvo = Math.atan2(dx, dz);

      e.recargaInvestida = Math.max(0, e.recargaInvestida - dt);
      e.timerTrocaFlanco -= dt;
      if (e.arquetipo === 'drone' && e.timerTrocaFlanco <= 0) {
        e.ladoFlanco *= -1;
        e.timerTrocaFlanco = 2.2 + Math.random() * 1.8;
      }
      if (e.arquetipo === 'flanqueador' && e.timerTrocaFlanco <= 0) {
        e.ladoFlanco *= -1;
        e.timerTrocaFlanco = 2.6 + Math.random() * 2.2;
      }

      let alvoVx = 0;
      let alvoVz = 0;
      let taxaAcel = 7.5;
      let suavidadeGiro = 9.0;
      let escalaYAlvo = 1.0;

      if (e.estado === 'aproximar') {
        const arqDir = calcularDirecaoArquetipo(
          e.arquetipo,
          dirJX,
          dirJZ,
          dist,
          e.ladoFlanco,
          e.faseTempo,
        );

        let dirX = arqDir.x;
        let dirZ = arqDir.z;

        const desvio = calcularDesvioObstaculos(e.pos.x, e.pos.z, dirX, dirZ, 1.55);
        dirX += desvio.x;
        dirZ += desvio.z;

        for (let j = 0; j < this.ativos.length; j++) {
          if (i === j) continue;
          const o = this.ativos[j];
          const sx = e.pos.x - o.pos.x;
          const sz = e.pos.z - o.pos.z;
          const sd = Math.hypot(sx, sz);
          if (sd > 0.001 && sd < 2.2) {
            const pesoSep = (2.2 - sd) / 2.2;
            dirX += (sx / sd) * pesoSep * 1.35;
            dirZ += (sz / sd) * pesoSep * 1.35;
          }
        }

        const norm = Math.hypot(dirX, dirZ) || 1;
        alvoVx = (dirX / norm) * e.velocidadeBase;
        alvoVz = (dirZ / norm) * e.velocidadeBase;
        e.visorMat.emissiveIntensity = 1.38;

        if (
          e.arquetipo === 'investida' &&
          e.recargaInvestida <= 0 &&
          dist >= 3.6 &&
          dist <= 9.8
        ) {
          e.estado = 'preparo_investida';
          e.timerEstado = 0.38;
          e.investidaDirX = dirJX;
          e.investidaDirZ = dirJZ;
          iniciouAviso = true;
        } else if (dist <= CONFIG.alcanceAtaqueInimigo) {
          e.estado = 'aviso';
          e.timerEstado = CONFIG.tempoAvisoAtaque;
          iniciouAviso = true;
        }
      } else if (e.estado === 'preparo_investida') {
        e.timerEstado -= dt;
        const t = 1 - Math.max(0, e.timerEstado / 0.38);
        e.investidaDirX = THREE.MathUtils.lerp(e.investidaDirX, dirJX, dt * 3.5);
        e.investidaDirZ = THREE.MathUtils.lerp(e.investidaDirZ, dirJZ, dt * 3.5);
        const im = Math.hypot(e.investidaDirX, e.investidaDirZ) || 1;
        e.investidaDirX /= im;
        e.investidaDirZ /= im;

        alvoVx = -e.investidaDirX * 0.9;
        alvoVz = -e.investidaDirZ * 0.9;
        taxaAcel = 12;
        escalaYAlvo = 0.84;
        e.visorMat.color.setHex(0xffe066);
        e.visorMat.emissiveIntensity = 2.5 + Math.sin(t * 28) * 1.8;
        e.bracoEPivot.rotation.x = -0.35;
        e.bracoDPivot.rotation.x = -0.7;

        if (e.timerEstado <= 0) {
          e.estado = 'investida';
          e.timerEstado = 0.42;
          e.recargaInvestida = 3.2;
          e.velX = e.investidaDirX * 12.6;
          e.velZ = e.investidaDirZ * 12.6;
          iniciouInvestida = true;
          posInvestida = e.centro.clone();
        }
      } else if (e.estado === 'investida') {
        e.timerEstado -= dt;
        const t = Math.max(0, e.timerEstado / 0.42);
        const velDash = THREE.MathUtils.lerp(4.8, 12.6, t);
        alvoVx = e.investidaDirX * velDash;
        alvoVz = e.investidaDirZ * velDash;
        taxaAcel = 18;
        suavidadeGiro = 14;
        escalaYAlvo = 0.92;
        e.bracoEPivot.rotation.x = 0.25;
        e.bracoDPivot.rotation.x = 0.35;
        e.visorMat.emissiveIntensity = 3.2;

        if (dist <= CONFIG.alcanceAtaqueInimigo + 0.25) {
          e.estado = 'aviso';
          e.timerEstado = CONFIG.tempoAvisoAtaque * 0.65;
          iniciouAviso = true;
        } else if (e.timerEstado <= 0) {
          e.estado = 'recuperacao';
          e.timerEstado = 0.5;
          e.visorMat.color.setHex(0x5c0a06);
          e.visorMat.emissive.setHex(0xf22810);
        }
      } else if (e.estado === 'aviso') {
        e.timerEstado -= dt;
        const t = 1 - Math.max(0, e.timerEstado / CONFIG.tempoAvisoAtaque);
        alvoVx = -dirJX * 0.4;
        alvoVz = -dirJZ * 0.4;
        taxaAcel = 11;
        escalaYAlvo = 1.0 + t * 0.08;
        if (e.arquetipo !== 'drone') {
          e.bracoEPivot.rotation.x = -1.45 * t - 0.15;
          e.bracoDPivot.rotation.x = -1.45 * t - 0.15;
        }
        e.visorMat.emissiveIntensity = 2.6 + Math.sin(t * 24) * 2.0;
        e.visorMat.color.setHex(0xffe066);

        if (e.timerEstado <= 0) {
          if (dist <= CONFIG.alcanceAtaqueInimigo + 0.6) {
            desferiuGolpe = true;
            posAtacante = e.pos.clone();
          }
          e.velX += dirJX * 4.5;
          e.velZ += dirJZ * 4.5;
          e.estado = 'recuperacao';
          e.timerEstado = CONFIG.tempoRecuperacaoAtaque;
          if (e.arquetipo !== 'drone') {
            e.bracoEPivot.rotation.x = 0.62;
            e.bracoDPivot.rotation.x = 0.62;
          }
          e.visorMat.color.setHex(
            e.arquetipo === 'flanqueador' ? 0x6b1208 : 0x5c0a06,
          );
          e.visorMat.emissive.setHex(
            e.arquetipo === 'drone'
              ? 0xff4a1c
              : e.arquetipo === 'flanqueador'
                ? 0xee2e18
                : e.arquetipo === 'investida'
                  ? 0xf22810
                  : 0xe6140c,
          );
        }
      } else if (e.estado === 'recuperacao') {
        e.timerEstado -= dt;
        alvoVx = 0;
        alvoVz = 0;
        taxaAcel = 5.5;
        if (e.arquetipo !== 'drone') {
          e.bracoEPivot.rotation.x = THREE.MathUtils.damp(e.bracoEPivot.rotation.x, 0, 8, dt);
          e.bracoDPivot.rotation.x = THREE.MathUtils.damp(e.bracoDPivot.rotation.x, 0, 8, dt);
        }
        e.visorMat.emissiveIntensity = e.arquetipo === 'drone' ? 1.85 : 1.35;
        if (e.timerEstado <= 0) {
          e.estado = 'aproximar';
        }
      }

      const blendVel = 1 - Math.exp(-taxaAcel * dt);
      e.velX = THREE.MathUtils.lerp(e.velX, alvoVx, blendVel);
      e.velZ = THREE.MathUtils.lerp(e.velZ, alvoVz, blendVel);

      const moveX = e.velX + e.knockX;
      const moveZ = e.velZ + e.knockZ;
      const res = resolverColisaoCirculoArena(
        e.pos.x + moveX * dt,
        e.pos.z + moveZ * dt,
        CONFIG.raioInimigo,
      );
      e.pos.x = res.x;
      e.pos.z = res.z;

      if (e.estado === 'investida' && res.colidiu) {
        e.estado = 'recuperacao';
        e.timerEstado = 0.45;
        e.velX *= 0.25;
        e.velZ *= 0.25;
        e.visorMat.color.setHex(0x5c0a06);
        e.visorMat.emissive.setHex(0xf22810);
      }

      const angDesejado =
        e.estado === 'investida' ? Math.atan2(e.investidaDirX, e.investidaDirZ) : angAlvo;
      const yawAntes = e.yawAtual;
      e.yawAtual = interpolarAngulo(e.yawAtual, angDesejado, suavidadeGiro, dt);
      const taxaGiro = normalizarAngulo(e.yawAtual - yawAntes) / Math.max(0.001, dt);

      const sinY = Math.sin(e.yawAtual);
      const cosY = Math.cos(e.yawAtual);
      const velFrente = moveX * sinY + moveZ * cosY;
      const velDireita = moveX * cosY - moveZ * sinY;
      const velocidadeTotal = Math.hypot(moveX, moveZ);

      if (e.arquetipo === 'drone') {
        const hoverY = 1.65 + Math.sin(e.faseTempo * 3.4) * 0.16;
        const leanXAlvo = THREE.MathUtils.clamp(velFrente * 0.048 - e.recoilHit * 0.3, -0.35, 0.35);
        const leanZAlvo = THREE.MathUtils.clamp(-velDireita * 0.048 - taxaGiro * 0.03, -0.32, 0.32);

        e.inclinacaoX = THREE.MathUtils.damp(e.inclinacaoX, leanXAlvo, 10, dt);
        e.inclinacaoZ = THREE.MathUtils.damp(e.inclinacaoZ, leanZAlvo, 10, dt);
        e.escalaYAtual = THREE.MathUtils.damp(e.escalaYAtual, escalaYAlvo, 12, dt);

        e.pos.y = hoverY;
        e.grupo.position.set(e.pos.x, hoverY, e.pos.z);
        e.grupo.rotation.y = e.yawAtual;
        e.corpoPivot.position.set(0, 0, 0);
        e.corpoPivot.rotation.set(e.inclinacaoX, 0, e.inclinacaoZ);
        e.corpoPivot.scale.set(1, e.escalaYAtual, 1);

        e.barraVidaFill.parent?.lookAt(camera.position);
        e.centro.set(e.pos.x, hoverY, e.pos.z);
        continue;
      }

      // Movimentação procedural nos pivôs humanos (quadris, ombros, pescoço e drone)
      e.passoFase += velocidadeTotal * dt * 2.25;
      const gait = calcularPassoProcedural(e.passoFase, velocidadeTotal, e.velocidadeBase);
      const resp = Math.sin(e.faseTempo * 3.0) * 0.018;

      e.pernaEPivot.rotation.x = THREE.MathUtils.damp(e.pernaEPivot.rotation.x, -gait.bracoE * 1.15, 14, dt);
      e.pernaDPivot.rotation.x = THREE.MathUtils.damp(e.pernaDPivot.rotation.x, -gait.bracoD * 1.15, 14, dt);

      if (e.estado === 'aproximar') {
        if (e.escudo) {
          // Pesado avança firmando o escudo balístico à frente
          e.bracoEPivot.rotation.x = THREE.MathUtils.damp(e.bracoEPivot.rotation.x, -0.18 + gait.bracoE * 0.14, 12, dt);
          e.bracoDPivot.rotation.x = THREE.MathUtils.damp(e.bracoDPivot.rotation.x, -0.28 + gait.bracoD * 0.16, 12, dt);
        } else {
          // Infantaria/Patrulheiro avança com postura tática de rifle empunhado
          e.bracoEPivot.rotation.x = THREE.MathUtils.damp(e.bracoEPivot.rotation.x, -0.24 + gait.bracoE * 0.24, 12, dt);
          e.bracoDPivot.rotation.x = THREE.MathUtils.damp(e.bracoDPivot.rotation.x, -0.32 + gait.bracoD * 0.16, 12, dt);
        }
      }

      const yawCabecaAlvo = THREE.MathUtils.clamp(normalizarAngulo(angAlvo - e.yawAtual), -0.45, 0.45);
      e.cabecaPivot.rotation.y = THREE.MathUtils.damp(e.cabecaPivot.rotation.y, yawCabecaAlvo, 10, dt);
      e.cabecaPivot.rotation.z = THREE.MathUtils.damp(
        e.cabecaPivot.rotation.z,
        THREE.MathUtils.clamp(-taxaGiro * 0.05, -0.2, 0.2),
        10,
        dt,
      );
      e.cabecaPivot.position.y = e.cabecaBaseY + resp * 0.9;

      if (e.drone) {
        e.drone.position.x = 0.72 + Math.sin(e.faseTempo * 2.2) * 0.14;
        e.drone.position.y = 2.08 + Math.sin(e.faseTempo * 4.1) * 0.1;
        e.drone.position.z = 0.14 + Math.cos(e.faseTempo * 1.7) * 0.12;
        e.drone.rotation.z = Math.sin(e.faseTempo * 2.2) * 0.18;
        e.drone.rotation.y = yawCabecaAlvo * 0.7;
      }

      const bobVertical =
        e.estado === 'investida' ? 0.035 : gait.bobY * 0.075 + resp * 0.5;

      const leanXAlvo = THREE.MathUtils.clamp(velFrente * 0.032 - e.recoilHit * 0.26, -0.3, 0.32);
      const leanZAlvo = THREE.MathUtils.clamp(-velDireita * 0.032 - taxaGiro * 0.025, -0.24, 0.24);

      e.inclinacaoX = THREE.MathUtils.damp(e.inclinacaoX, leanXAlvo, 11, dt);
      e.inclinacaoZ = THREE.MathUtils.damp(e.inclinacaoZ, leanZAlvo, 11, dt);
      e.escalaYAtual = THREE.MathUtils.damp(e.escalaYAtual, escalaYAlvo, 12, dt);

      e.grupo.position.set(e.pos.x, 0, e.pos.z);
      e.grupo.rotation.y = e.yawAtual;
      e.corpoPivot.position.set(gait.balancoX * 0.03, bobVertical, 0);
      e.corpoPivot.rotation.set(e.inclinacaoX, gait.twistY, e.inclinacaoZ);
      e.corpoPivot.scale.set(
        1 + (1 - e.escalaYAtual) * 0.45,
        e.escalaYAtual,
        1 + (1 - e.escalaYAtual) * 0.45,
      );

      e.barraVidaFill.parent?.lookAt(camera.position);
      const alturaCentro = e.arquetipo === 'flanqueador' ? 1.05 : 1.15;
      e.centro.set(e.pos.x, alturaCentro * e.escalaYAtual + bobVertical, e.pos.z);
    }

    return {
      iniciouAviso,
      iniciouInvestida,
      posInvestida,
      desferiuGolpe,
      posAtacante,
      dano: desferiuGolpe ? CONFIG.danoInimigo : 0,
      impactosRagdoll,
    };
  }

  /**
   * Sincroniza os inimigos locais com o snapshot autoritativo do servidor Co-op,
   * preservando hit flash, barras de vida e ragdoll real na morte.
   */
  sincronizarRede(
    dt: number,
    lista: readonly {
      id: number;
      arquetipo: ArquetipoInimigo;
      x: number;
      y: number;
      z: number;
      yaw: number;
      vida: number;
      vidaMax: number;
      atacando: boolean;
    }[],
    camera: THREE.Camera,
  ): void {
    // Atualiza ragdolls ativos
    for (let r = this.ragdolls.length - 1; r >= 0; r--) {
      const p = this.ragdolls[r];
      p.vida -= dt;
      if (p.vida <= 0) {
        this.liberarPecaRagdoll(p);
        this.ragdolls.splice(r, 1);
        continue;
      }
      simularCorpoRagdoll(p.sim, dt);
      p.obj.position.set(p.sim.x, p.sim.y, p.sim.z);
      p.obj.rotation.set(p.sim.rx, p.sim.ry, p.sim.rz);
      if (p.vida < 0.35) {
        const s = Math.max(0.02, (p.vida / 0.35) * p.escalaInicial);
        p.obj.scale.setScalar(s);
      }
    }

    const idsRede = new Set(lista.map((e) => e.id));
    for (let i = this.ativos.length - 1; i >= 0; i--) {
      const local = this.ativos[i];
      if (!idsRede.has(local.id)) {
        this.ativos.splice(i, 1);
        this.detonarRagdoll(local, 0, -1);
      }
    }

    const tmpPos = new THREE.Vector3();
    for (const rem of lista) {
      let local = this.ativos.find((e) => e.id === rem.id);
      if (!local) {
        tmpPos.set(rem.x, 0, rem.z);
        this.spawnar(rem.arquetipo, tmpPos, { x: rem.x, z: rem.z }, rem.id);
        local = this.ativos.find((e) => e.id === rem.id);
        if (!local) continue;
      }

      const t = Math.min(1, dt * 13);
      local.pos.x += (rem.x - local.pos.x) * t;
      local.pos.z += (rem.z - local.pos.z) * t;
      local.yawAtual = interpolarAngulo(local.yawAtual, rem.yaw, 14, dt);
      local.grupo.position.set(local.pos.x, rem.arquetipo === 'drone' ? rem.y : 0, local.pos.z);
      local.grupo.rotation.y = local.yawAtual;

      local.vida = rem.vida;
      local.vidaMax = rem.vidaMax;
      const frac = Math.max(0.001, Math.min(1, rem.vida / Math.max(1, rem.vidaMax)));
      local.barraVidaFill.scale.x = frac;
      local.barraVidaFill.position.x = -0.36 * (1 - frac);
      local.barraVidaFill.parent?.lookAt(camera.position);

      if (local.hitFlashTimer > 0) {
        local.hitFlashTimer = Math.max(0, local.hitFlashTimer - dt);
        if (local.hitFlashTimer <= 0) {
          local.corpoMat.emissive.setHex(0x000000);
          local.corpoMat.emissiveIntensity = 0;
        }
      }

      local.estado = rem.atacando ? 'aviso' : 'aproximar';
      const alturaCentro = rem.arquetipo === 'drone' ? rem.y : rem.arquetipo === 'investida' ? 1.1 : 1.0;
      local.centro.set(local.pos.x, alturaCentro, local.pos.z);
    }
  }

  limpar(): void {
    for (const e of this.ativos) {
      this.scene.remove(e.grupo);
      e.corpoMat.dispose();
      e.visorMat.dispose();
    }
    this.ativos.length = 0;

    for (const p of this.ragdolls) {
      this.liberarPecaRagdoll(p);
    }
    this.ragdolls.length = 0;
    this.proximoId = 1;
  }

  descartar(): void {
    this.limpar();
    this.geometrias.forEach((g) => g.dispose());
    this.geometrias.length = 0;
    this.texturas.forEach((t) => t.dispose());
    this.texturas.length = 0;
    this.materiaisBase.forEach((m) => m.dispose());
    this.materiaisBase.length = 0;
  }
}
