import * as THREE from 'three';
import { CONFIG, OBSTACULOS_SALA, CaixaAABB } from './regras';
import { ConfigTemaSala, TemaSala, obterConfigTemaSala } from './temasSala';

export type { TemaSala };

export interface SalaConstruida {
  tema: TemaSala;
  grupo: THREE.Group;
  colisoresRaycast: THREE.Object3D[];
  luzElevador: THREE.PointLight;
  faixaAlertaMaterial: THREE.MeshStandardMaterial;
  aplicarGraficos: (opts: {
    qualidadeSombras: 'desligado' | 'media' | 'alta';
    luzesDinamicas: boolean;
    fumacaCones: boolean;
    isSoftwareGl: boolean;
  }) => void;
  atualizar: (dt: number, tempoSec: number) => void;
  descartar: () => void;
}

interface NuvemFumaca {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  fase: number;
  vel: number;
  ampX: number;
}

function criarTexturaConcreto(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Concreto cinza-ardósia frio fiel à arte conceitual
  ctx.fillStyle = '#33363c';
  ctx.fillRect(0, 0, size, size);

  // Grão sutil industrial e manchas de desgaste
  for (let i = 0; i < 2800; i++) {
    const x = (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1 * size;
    const y = (((Math.sin(i * 78.233) * 19341.123) % 1) + 1) % 1 * size;
    const v = 42 + (i % 26);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Manchas sutis de óleo / poeira
  for (let i = 0; i < 6; i++) {
    const cx = (((Math.sin(i * 91.7) * 4312.1) % 1) + 1) % 1 * size;
    const cy = (((Math.sin(i * 37.3) * 8913.7) % 1) + 1) % 1 * size;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 38);
    grad.addColorStop(0, 'rgba(18, 19, 24, 0.34)');
    grad.addColorStop(1, 'rgba(18, 19, 24, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fill();
  }

  // Juntas de placas de piso bem definidas (estilo HQ industrial)
  ctx.strokeStyle = '#181a1f';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  // Rebites nos cantos das placas
  ctx.fillStyle = '#50545e';
  const corners = [
    [14, 14], [size - 14, 14], [14, size - 14], [size - 14, size - 14],
    [size / 2 + 12, size / 2 + 12], [size / 2 - 12, size / 2 - 12],
    [size / 2 + 12, size / 2 - 12], [size / 2 - 12, size / 2 + 12],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bump map linear
  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  bctx.strokeStyle = '#1f1f1f';
  bctx.lineWidth = 5;
  bctx.strokeRect(2, 2, size - 4, size - 4);
  bctx.beginPath();
  bctx.moveTo(size / 2, 0);
  bctx.lineTo(size / 2, size);
  bctx.moveTo(0, size / 2);
  bctx.lineTo(size, size / 2);
  bctx.stroke();

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 11);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 11);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function criarTexturaParedeIndustrial(
  maxAniso: number,
  temaCfg: ConfigTemaSala = obterConfigTemaSala('b1'),
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = temaCfg.corParedeBase;
  ctx.fillRect(0, 0, w, h);

  // Painéis verticais de concreto/aço com linhas de contorno sutil
  for (let x = 0; x < w; x += 64) {
    ctx.fillStyle = temaCfg.corParedePainel;
    ctx.fillRect(x + 4, 4, 56, h - 8);
    ctx.fillStyle = '#17181d';
    ctx.fillRect(x, 0, 4, h);
    ctx.fillRect(x + 60, 0, 4, h);

    if (temaCfg.id === 'datacenter') {
      // Grades de ventilação e LEDs de rack em 2D
      ctx.fillStyle = '#0f1620';
      for (let ry = 22; ry < h - 92; ry += 22) {
        ctx.fillRect(x + 12, ry, 40, 12);
        ctx.fillStyle = ry % 44 === 0 ? '#27aaff' : '#184b73';
        ctx.fillRect(x + 15, ry + 4, 6, 4);
        ctx.fillStyle = '#0f1620';
      }
    } else if (temaCfg.id === 'arsenal') {
      // Baias verticais de armário reforçado
      ctx.strokeStyle = '#171514';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 10, 18, 44, h - 108);
      ctx.fillStyle = '#474038';
      ctx.fillRect(x + 16, 42, 32, 8);
      ctx.fillRect(x + 16, 74, 32, 8);
      ctx.fillRect(x + 16, 106, 32, 8);
    } else if (temaCfg.id === 'escritorios') {
      // Divisórias corporativas / janelas foscas fatiadas
      ctx.fillStyle = '#3d4c5c';
      ctx.fillRect(x + 10, 22, 44, 96);
      ctx.strokeStyle = '#1e232a';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 10, 22, 44, 96);
      ctx.fillStyle = 'rgba(220, 235, 250, 0.14)';
      ctx.fillRect(x + 12, 24, 18, 92);
    } else {
      // B1 original: manchas verticais de ferrugem / chuva industrial
      ctx.fillStyle = 'rgba(18, 16, 20, 0.25)';
      ctx.fillRect(x + 12, 0, 8, 90);
      ctx.fillRect(x + 38, 12, 6, 70);
    }
  }

  // Faixa horizontal de alerta diagonal temática
  ctx.fillStyle = temaCfg.corFaixaAlerta;
  ctx.fillRect(0, h - 78, w, 20);
  ctx.fillStyle = '#151519';
  for (let x = -32; x < w + 32; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, h - 58);
    ctx.lineTo(x + 13, h - 58);
    ctx.lineTo(x + 25, h - 78);
    ctx.lineTo(x + 12, h - 78);
    ctx.closePath();
    ctx.fill();
  }

  // Rodapé escuro blindado
  ctx.fillStyle = '#18191e';
  ctx.fillRect(0, h - 52, w, 52);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function criarTexturaPilarConcreto(maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#383b42';
  ctx.fillRect(0, 0, w, h);

  // Grão + pequenas lascas nas bordas
  for (let i = 0; i < 900; i++) {
    const x = (((Math.sin(i * 19.3) * 19341.7) % 1) + 1) % 1 * w;
    const y = (((Math.sin(i * 41.7) * 43758.1) % 1) + 1) % 1 * h;
    const v = 46 + (i % 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Juntas de contorno e quinas marcadas
  ctx.strokeStyle = '#191b20';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.fillStyle = '#22242a';
  ctx.fillRect(0, 62, w, 4);
  ctx.fillRect(0, 148, w, 4);

  // Pequenos chanfros/desgastes escuros nas laterais
  ctx.fillStyle = '#1e1f25';
  ctx.fillRect(0, 108, 9, 12);
  ctx.fillRect(w - 10, 192, 10, 14);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function criarTexturaFaixaPerigo(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c82b20';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#16161a';
  for (let x = -32; x < 160; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x + 12, 32);
    ctx.lineTo(x + 26, 0);
    ctx.lineTo(x + 14, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function criarTexturaPlacaElevador(
  maxAniso: number,
  temaCfg: ConfigTemaSala = obterConfigTemaSala('b1'),
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = temaCfg.corFundoPlaca;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = temaCfg.corPlacaBorda;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = temaCfg.corPlacaTexto;
  ctx.font = '700 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TORRE VERMELHA', 256, 52);

  ctx.fillStyle = '#f5cec9';
  ctx.font = '600 20px monospace';
  ctx.fillText(temaCfg.placaSubtitulo, 256, 94);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function criarTexturaPortaBlast(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#2d2f36';
  ctx.fillRect(0, 0, s, s);

  // Duas folhas de aço reforçadas com moldura em X (estilo arte conceitual)
  for (const x0 of [10, s / 2 + 4]) {
    const pw = s / 2 - 14;
    const ph = s - 20;
    ctx.fillStyle = '#383b43';
    ctx.fillRect(x0, 10, pw, ph);
    ctx.strokeStyle = '#181a1f';
    ctx.lineWidth = 6;
    ctx.strokeRect(x0, 10, pw, ph);

    ctx.strokeStyle = '#26282e';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x0 + 12, 22);
    ctx.lineTo(x0 + pw - 12, ph - 2);
    ctx.moveTo(x0 + pw - 12, 22);
    ctx.lineTo(x0 + 12, ph - 2);
    ctx.stroke();

    ctx.strokeStyle = '#474b54';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 10, 20, pw - 20, ph - 20);
  }

  // Fresta central
  ctx.fillStyle = '#121318';
  ctx.fillRect(s / 2 - 3, 0, 6, s);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function criarTexturaConeLuz(): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const ty = y / (h - 1);
    // Queda vertical suave do teto até o chão
    const ay = Math.pow(1 - ty, 1.55) * Math.min(1, ty * 10);
    // Trapézio sutil abrindo conforme desce
    const meiaLargura = 0.24 + ty * 0.24;
    for (let x = 0; x < w; x++) {
      const tx = Math.abs(x / (w - 1) - 0.5);
      const ax = tx >= meiaLargura ? 0 : Math.pow(1 - tx / meiaLargura, 2.1);
      const alpha = Math.max(0, Math.min(1, ax * ay * 0.55));
      const idx = (y * w + x) * 4;
      img.data[idx] = 255;
      img.data[idx + 1] = 28;
      img.data[idx + 2] = 20;
      img.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function criarTexturaFumaca(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(s / 2, s / 2, 6, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(175, 168, 178, 0.24)');
  grad.addColorStop(0.45, 'rgba(110, 92, 98, 0.12)');
  grad.addColorStop(1, 'rgba(40, 28, 32, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function construirSala(
  scene: THREE.Scene,
  maxAniso: number,
  isSoftwareGl: boolean,
  tema: TemaSala = 'b1',
): SalaConstruida {
  const temaCfg = obterConfigTemaSala(tema);
  const grupo = new THREE.Group();
  const colisoresRaycast: THREE.Object3D[] = [];
  const geometrias: THREE.BufferGeometry[] = [];
  const materiais: THREE.Material[] = [];
  const texturas: THREE.Texture[] = [];
  const fumacas: NuvemFumaca[] = [];
  const conesMeshes: THREE.Mesh[] = [];
  const conesLuz: THREE.MeshBasicMaterial[] = [];
  const ledsBollard: THREE.MeshStandardMaterial[] = [];

  const { map: pisoMap, bumpMap: pisoBump } = criarTexturaConcreto(maxAniso);
  const paredeMap = criarTexturaParedeIndustrial(maxAniso, temaCfg);
  const pilarMap = criarTexturaPilarConcreto(maxAniso);
  const perigoMap = criarTexturaFaixaPerigo(maxAniso);
  const placaElevadorMap = criarTexturaPlacaElevador(maxAniso, temaCfg);
  const portaBlastMap = criarTexturaPortaBlast(maxAniso);
  const coneLuzMap = criarTexturaConeLuz();
  const fumacaMap = criarTexturaFumaca();

  texturas.push(
    pisoMap,
    pisoBump,
    paredeMap,
    pilarMap,
    perigoMap,
    placaElevadorMap,
    portaBlastMap,
    coneLuzMap,
    fumacaMap,
  );

  const matPiso = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pisoMap,
    bumpMap: pisoBump,
    bumpScale: 0.045,
    roughness: 0.72,
    metalness: 0.28,
  });

  const matParede = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: paredeMap,
    roughness: 0.7,
    metalness: 0.34,
  });

  const matTeto = new THREE.MeshStandardMaterial({
    color: 0x1a1c22,
    roughness: 0.85,
    metalness: 0.4,
  });

  const matAcoEscuro = new THREE.MeshStandardMaterial({
    color: 0x262931,
    roughness: 0.42,
    metalness: 0.82,
  });

  const matCano = new THREE.MeshStandardMaterial({
    color: 0x3b3f4a,
    roughness: 0.46,
    metalness: 0.72,
  });

  const matConcretoBloco = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pilarMap,
    roughness: 0.78,
    metalness: 0.16,
  });

  const matBarreiraConcreto = new THREE.MeshStandardMaterial({
    color: 0x45484f,
    roughness: 0.8,
    metalness: 0.14,
  });

  const matCaixaMetal = new THREE.MeshStandardMaterial({
    color: 0x3e424c,
    roughness: 0.5,
    metalness: 0.58,
  });

  const matPortaBlast = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: portaBlastMap,
    roughness: 0.52,
    metalness: 0.65,
  });

  const matFaixaPerigo = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: perigoMap,
    roughness: 0.54,
    metalness: 0.22,
  });

  const matLuzVermelha = new THREE.MeshStandardMaterial({
    color: temaCfg.corEmissivoBase,
    emissive: temaCfg.corEmissivo,
    emissiveIntensity: 1.25,
    roughness: 0.22,
    metalness: 0.1,
  });

  const matLuzQuenteTeto = new THREE.MeshStandardMaterial({
    color: temaCfg.corEmissivoBase,
    emissive: temaCfg.corEmissivoSecundario,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });

  const matPlacaElevador = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: placaElevadorMap,
    emissive: temaCfg.corEmissivo,
    emissiveMap: placaElevadorMap,
    emissiveIntensity: 1.15,
    roughness: 0.35,
    metalness: 0.28,
  });

  const matSombraBase = new THREE.MeshBasicMaterial({
    color: 0x060406,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });

  const matCabo = new THREE.MeshStandardMaterial({
    color: 0x15161a,
    roughness: 0.72,
    metalness: 0.25,
  });

  materiais.push(
    matPiso,
    matParede,
    matTeto,
    matAcoEscuro,
    matCano,
    matConcretoBloco,
    matBarreiraConcreto,
    matCaixaMetal,
    matPortaBlast,
    matFaixaPerigo,
    matLuzVermelha,
    matLuzQuenteTeto,
    matPlacaElevador,
    matSombraBase,
    matCabo,
  );

  const largura = CONFIG.arenaMeiaLargura * 2;
  const comprimento = CONFIG.arenaMeioComprimento * 2;
  const altura = CONFIG.arenaAltura;

  // Piso e teto
  const geoPiso = new THREE.PlaneGeometry(largura, comprimento);
  geometrias.push(geoPiso);
  const piso = new THREE.Mesh(geoPiso, matPiso);
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = !isSoftwareGl;
  grupo.add(piso);

  const teto = new THREE.Mesh(geoPiso, matTeto);
  teto.rotation.x = Math.PI / 2;
  teto.position.y = altura;
  grupo.add(teto);

  // Calhas duplas iluminadas no piso com moldura metálica e travessas segmentadas
  const geoGuia = new THREE.PlaneGeometry(0.24, comprimento - 3.6);
  const geoTrilhoLateral = new THREE.BoxGeometry(0.06, 0.04, comprimento - 3.6);
  const geoTravaGuia = new THREE.BoxGeometry(0.32, 0.036, 0.08);
  geometrias.push(geoGuia, geoTrilhoLateral, geoTravaGuia);
  for (const gx of [-1.45, 1.45]) {
    const guia = new THREE.Mesh(geoGuia, matLuzVermelha);
    guia.rotation.x = -Math.PI / 2;
    guia.position.set(gx, 0.022, 0);
    guia.material.polygonOffset = true;
    grupo.add(guia);

    for (const off of [-0.16, 0.16]) {
      const trilho = new THREE.Mesh(geoTrilhoLateral, matAcoEscuro);
      trilho.position.set(gx + off, 0.02, 0);
      grupo.add(trilho);
    }

    for (let tz = -13.5; tz <= 13.5; tz += 2.7) {
      const trava = new THREE.Mesh(geoTravaGuia, matAcoEscuro);
      trava.position.set(gx, 0.024, tz);
      grupo.add(trava);
    }
  }

  // Paredes perimetrais
  const geoParedeX = new THREE.PlaneGeometry(comprimento, altura);
  const geoParedeZ = new THREE.PlaneGeometry(largura, altura);
  geometrias.push(geoParedeX, geoParedeZ);

  const pNorte = new THREE.Mesh(geoParedeZ, matParede);
  pNorte.position.set(0, altura / 2, -CONFIG.arenaMeioComprimento);
  pNorte.receiveShadow = !isSoftwareGl;
  grupo.add(pNorte);
  colisoresRaycast.push(pNorte);

  const pSul = new THREE.Mesh(geoParedeZ, matParede);
  pSul.position.set(0, altura / 2, CONFIG.arenaMeioComprimento);
  pSul.rotation.y = Math.PI;
  grupo.add(pSul);
  colisoresRaycast.push(pSul);

  const pOeste = new THREE.Mesh(geoParedeX, matParede);
  pOeste.position.set(-CONFIG.arenaMeiaLargura, altura / 2, 0);
  pOeste.rotation.y = Math.PI / 2;
  grupo.add(pOeste);
  colisoresRaycast.push(pOeste);

  const pLeste = new THREE.Mesh(geoParedeX, matParede);
  pLeste.position.set(CONFIG.arenaMeiaLargura, altura / 2, 0);
  pLeste.rotation.y = -Math.PI / 2;
  grupo.add(pLeste);
  colisoresRaycast.push(pLeste);

  // Porta blindada lateral decorativa (parede esquerda, como na arte conceitual)
  const geoPortaLatMoldura = new THREE.BoxGeometry(0.45, 3.85, 3.1);
  const geoPortaLatFolha = new THREE.PlaneGeometry(2.5, 3.3);
  geometrias.push(geoPortaLatMoldura, geoPortaLatFolha);
  const portaLatMoldura = new THREE.Mesh(geoPortaLatMoldura, matAcoEscuro);
  portaLatMoldura.position.set(-CONFIG.arenaMeiaLargura + 0.16, 1.92, -3.0);
  grupo.add(portaLatMoldura);
  const portaLatFolha = new THREE.Mesh(geoPortaLatFolha, matPortaBlast);
  portaLatFolha.rotation.y = Math.PI / 2;
  portaLatFolha.position.set(-CONFIG.arenaMeiaLargura + 0.4, 1.7, -3.0);
  grupo.add(portaLatFolha);

  // Vigas metálicas, luminárias e cones de luz volumétrica no teto
  const geoViga = new THREE.BoxGeometry(largura, 0.46, 0.52);
  const geoBarraLuz = new THREE.BoxGeometry(4.8, 0.12, 0.28);
  const geoConeLuz = new THREE.PlaneGeometry(5.6, 5.2);
  geometrias.push(geoViga, geoBarraLuz, geoConeLuz);

  for (const vz of [-11, -5.4, 0, 5.4, 11]) {
    const viga = new THREE.Mesh(geoViga, matAcoEscuro);
    viga.position.set(0, altura - 0.23, vz);
    grupo.add(viga);

    const isRed = Math.abs(vz) === 5.4 || vz === -11;
    const barra = new THREE.Mesh(geoBarraLuz, isRed ? matLuzVermelha : matLuzQuenteTeto);
    barra.position.set(0, altura - 0.48, vz);
    grupo.add(barra);

    // Cones volumétricos leves nas luzes principais (sem custo de pós-processamento)
    if (vz === -11 || vz === -5.4 || vz === 5.4) {
      const matCone = new THREE.MeshBasicMaterial({
        map: coneLuzMap,
        transparent: true,
        opacity: vz === -11 ? 0.48 : 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      materiais.push(matCone);
      conesLuz.push(matCone);
      const cone = new THREE.Mesh(geoConeLuz, matCone);
      cone.position.set(0, altura - 3.05, vz);
      conesMeshes.push(cone);
      grupo.add(cone);
    }
  }

  // Passarela metálica suspensa ao fundo (-Z, fiel à arte conceitual)
  const zPassarela = -10.4;
  const yPassarela = 4.65;
  const geoDeckPass = new THREE.BoxGeometry(largura - 1.2, 0.18, 1.85);
  const geoCorrimaoH = new THREE.BoxGeometry(largura - 1.2, 0.08, 0.08);
  const geoPoste = new THREE.BoxGeometry(0.08, 1.05, 0.08);
  geometrias.push(geoDeckPass, geoCorrimaoH, geoPoste);

  const deck = new THREE.Mesh(geoDeckPass, matAcoEscuro);
  deck.position.set(0, yPassarela, zPassarela);
  grupo.add(deck);

  for (const rz of [zPassarela - 0.86, zPassarela + 0.86]) {
    const topo = new THREE.Mesh(geoCorrimaoH, matCano);
    topo.position.set(0, yPassarela + 1.02, rz);
    grupo.add(topo);
    const meio = new THREE.Mesh(geoCorrimaoH, matCano);
    meio.position.set(0, yPassarela + 0.54, rz);
    grupo.add(meio);
    for (let px = -11.5; px <= 11.5; px += 2.3) {
      const poste = new THREE.Mesh(geoPoste, matCano);
      poste.position.set(px, yPassarela + 0.54, rz);
      grupo.add(poste);
    }
  }

  // Luzes duplas paralelas sobre o corredor central (encaixadas rente às vigas)
  const geoTrilhoTeto = new THREE.BoxGeometry(0.14, 0.08, 10.6);
  geometrias.push(geoTrilhoTeto);
  for (const lx of [-0.52, 0.52]) {
    const faixa = new THREE.Mesh(geoTrilhoTeto, matLuzQuenteTeto);
    faixa.position.set(lx, altura - 0.14, -5.5);
    grupo.add(faixa);
  }

  // Tubulações industriais paralelas nos cantos superiores
  const geoTuboGrosso = new THREE.CylinderGeometry(0.24, 0.24, comprimento, 10);
  const geoTuboFino = new THREE.CylinderGeometry(0.11, 0.11, comprimento, 8);
  geometrias.push(geoTuboGrosso, geoTuboFino);
  for (const side of [-1, 1]) {
    const t1 = new THREE.Mesh(geoTuboGrosso, matCano);
    t1.rotation.x = Math.PI / 2;
    t1.position.set(side * (CONFIG.arenaMeiaLargura - 0.65), altura - 0.65, 0);
    grupo.add(t1);

    const t2 = new THREE.Mesh(geoTuboFino, matAcoEscuro);
    t2.rotation.x = Math.PI / 2;
    t2.position.set(side * (CONFIG.arenaMeiaLargura - 1.15), altura - 0.52, 0);
    grupo.add(t2);

    const t3 = new THREE.Mesh(geoTuboFino, matCano);
    t3.rotation.x = Math.PI / 2;
    t3.position.set(side * (CONFIG.arenaMeiaLargura - 0.35), altura - 1.15, 0);
    grupo.add(t3);
  }

  // Cabos suspensos em arco (dá organicidade industrial ao teto)
  const cabosCoords: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(-12.6, 5.7, -9.8), new THREE.Vector3(-8.8, 4.35, -7.6), new THREE.Vector3(-5.2, 5.4, -5.4)],
    [new THREE.Vector3(12.6, 5.7, -9.8), new THREE.Vector3(8.6, 4.25, -7.6), new THREE.Vector3(5.2, 5.4, -5.4)],
    [new THREE.Vector3(-12.6, 5.6, -2.0), new THREE.Vector3(-9.2, 4.4, 1.5), new THREE.Vector3(-5.2, 5.5, 5.2)],
    [new THREE.Vector3(12.6, 5.6, -2.0), new THREE.Vector3(9.2, 4.3, 1.5), new THREE.Vector3(5.2, 5.5, 5.2)],
  ];
  for (const pts of cabosCoords) {
    const curve = new THREE.QuadraticBezierCurve3(pts[0], pts[1], pts[2]);
    const geoCabo = new THREE.TubeGeometry(curve, 10, 0.045, 5, false);
    geometrias.push(geoCabo);
    const cabo = new THREE.Mesh(geoCabo, matCabo);
    grupo.add(cabo);
  }

  // Fitas verticais de luz vermelha nas paredes laterais
  const geoFaixaWall = new THREE.BoxGeometry(0.12, 3.2, 0.14);
  geometrias.push(geoFaixaWall);
  for (const wz of [-10.5, -4.0, 3.5, 10.5]) {
    const fO = new THREE.Mesh(geoFaixaWall, matLuzVermelha);
    fO.position.set(-CONFIG.arenaMeiaLargura + 0.08, 2.55, wz);
    grupo.add(fO);

    const fL = new THREE.Mesh(geoFaixaWall, matLuzVermelha);
    fL.position.set(CONFIG.arenaMeiaLargura - 0.08, 2.55, wz);
    grupo.add(fL);
  }

  // Balizadores cilíndricos vermelhos (como o do lado direito da arte conceitual)
  const geoBollardBase = new THREE.CylinderGeometry(0.46, 0.56, 0.18, 12);
  const geoBollardCorpo = new THREE.CylinderGeometry(0.34, 0.38, 1.18, 12);
  const geoBollardAnel = new THREE.CylinderGeometry(0.365, 0.365, 0.12, 12);
  const geoBollardTampa = new THREE.CylinderGeometry(0.3, 0.36, 0.2, 12);
  geometrias.push(geoBollardBase, geoBollardCorpo, geoBollardAnel, geoBollardTampa);

  const bollardsPos: [number, number][] = [
    [3.65, -13.2],
    [-3.65, -13.2],
  ];
  for (const [bx, bz] of bollardsPos) {
    const bGrupo = new THREE.Group();
    bGrupo.position.set(bx, 0, bz);
    const bBase = new THREE.Mesh(geoBollardBase, matAcoEscuro);
    bBase.position.y = 0.09;
    bGrupo.add(bBase);
    const bCorpo = new THREE.Mesh(geoBollardCorpo, matCaixaMetal);
    bCorpo.position.y = 0.72;
    bGrupo.add(bCorpo);
    const matAnel = matLuzVermelha.clone();
    materiais.push(matAnel);
    ledsBollard.push(matAnel);
    const bAnel = new THREE.Mesh(geoBollardAnel, matAnel);
    bAnel.position.y = 1.16;
    bGrupo.add(bAnel);
    const bTampa = new THREE.Mesh(geoBollardTampa, matAcoEscuro);
    bTampa.position.y = 1.38;
    bGrupo.add(bTampa);
    grupo.add(bGrupo);
  }

  // Obstáculos compostos (preservando os limites AABB exatos de regras.ts)
  for (const obs of OBSTACULOS_SALA) {
    const objGrupo = construirObstaculoComposto(
      obs,
      {
        matAcoEscuro,
        matConcretoBloco,
        matBarreiraConcreto,
        matCaixaMetal,
        matPortaBlast,
        matFaixaPerigo,
        matLuzVermelha,
        matPlacaElevador,
        matSombraBase,
      },
      geometrias,
      isSoftwareGl,
      colisoresRaycast,
      temaCfg.id,
    );
    grupo.add(objGrupo);
  }

  // Névoa rasteira animada no piso (estilo vapor industrial da arte conceitual)
  const geoFumaca = new THREE.PlaneGeometry(6.8, 3.6);
  geometrias.push(geoFumaca);
  const fumacaSpecs: Array<{ x: number; z: number; y: number; vel: number; ampX: number; fase: number; op: number }> = [
    { x: -6.2, z: -7.5, y: 1.05, vel: 0.35, ampX: 1.1, fase: 0.2, op: 0.32 },
    { x: 6.4, z: -8.2, y: 1.0, vel: 0.28, ampX: 1.2, fase: 1.8, op: 0.3 },
    { x: -1.8, z: -12.6, y: 1.2, vel: 0.22, ampX: 1.4, fase: 3.1, op: 0.34 },
    { x: 3.2, z: -2.4, y: 0.85, vel: 0.38, ampX: 1.0, fase: 4.5, op: 0.24 },
    { x: -7.5, z: 3.8, y: 0.9, vel: 0.31, ampX: 0.9, fase: 5.2, op: 0.22 },
    { x: 7.4, z: 3.2, y: 0.9, vel: 0.29, ampX: 1.0, fase: 2.3, op: 0.22 },
  ];
  for (const fs of fumacaSpecs) {
    const matFum = new THREE.MeshBasicMaterial({
      map: fumacaMap,
      transparent: true,
      opacity: fs.op,
      depthWrite: false,
    });
    materiais.push(matFum);
    const fMesh = new THREE.Mesh(geoFumaca, matFum);
    fMesh.position.set(fs.x, fs.y, fs.z);
    grupo.add(fMesh);
    fumacas.push({ mesh: fMesh, baseX: fs.x, baseZ: fs.z, fase: fs.fase, vel: fs.vel, ampX: fs.ampX });
  }

  // Iluminação de alto contraste: ambiente frio-ardósia + foco temático (máx. 4 PointLights)
  scene.background = new THREE.Color(0x0c0a10);
  scene.fog = new THREE.FogExp2(temaCfg.corFog, 0.025);

  const hemi = new THREE.HemisphereLight(0x7489ad, 0x2e1216, 0.56);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xebeef5, 1.25);
  keyLight.position.set(6, 13, 9);
  keyLight.castShadow = !isSoftwareGl;
  if (keyLight.castShadow) {
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 42;
    keyLight.shadow.camera.left = -18;
    keyLight.shadow.camera.right = 18;
    keyLight.shadow.camera.top = 18;
    keyLight.shadow.camera.bottom = -18;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.03;
  }
  scene.add(keyLight);

  // 4 luzes pontuais temáticas (mantém 60 FPS no S20 FE)
  const luzElevador = new THREE.PointLight(temaCfg.corLuzes[0], 26, 24, 1.35);
  luzElevador.position.set(0, 3.8, -12.8);
  scene.add(luzElevador);

  const luzNO = new THREE.PointLight(temaCfg.corLuzes[1], 16, 20, 1.45);
  luzNO.position.set(-8.2, 4.1, -6.6);
  scene.add(luzNO);

  const luzNL = new THREE.PointLight(temaCfg.corLuzes[2], 16, 20, 1.45);
  luzNL.position.set(8.2, 4.1, -6.6);
  scene.add(luzNL);

  const luzSul = new THREE.PointLight(temaCfg.corLuzes[3], 12, 22, 1.5);
  luzSul.position.set(0, 4.8, 9.8);
  scene.add(luzSul);

  scene.add(grupo);

  const luzesSecundarias = [luzNO, luzNL, luzSul];

  return {
    tema: temaCfg.id,
    grupo,
    colisoresRaycast,
    luzElevador,
    faixaAlertaMaterial: matLuzVermelha,
    aplicarGraficos: ({ qualidadeSombras, luzesDinamicas, fumacaCones, isSoftwareGl: softGl }) => {
      const usarSombras = !softGl && qualidadeSombras !== 'desligado';
      keyLight.castShadow = usarSombras;
      if (usarSombras) {
        const res = qualidadeSombras === 'alta' ? 2048 : 1024;
        if (keyLight.shadow.mapSize.x !== res) {
          keyLight.shadow.mapSize.set(res, res);
          keyLight.shadow.map?.dispose();
          keyLight.shadow.map = null;
        }
      }
      for (const lz of luzesSecundarias) {
        lz.visible = luzesDinamicas;
      }
      for (const cone of conesMeshes) {
        cone.visible = fumacaCones && luzesDinamicas;
      }
      for (const f of fumacas) {
        f.mesh.visible = fumacaCones;
      }
    },
    atualizar: (_dt: number, tempoSec: number) => {
      for (const f of fumacas) {
        if (!f.mesh.visible) continue;
        f.mesh.position.x = f.baseX + Math.sin(tempoSec * f.vel + f.fase) * f.ampX;
        f.mesh.position.z = f.baseZ + Math.cos(tempoSec * f.vel * 0.6 + f.fase) * 0.45;
      }
      for (let i = 0; i < ledsBollard.length; i++) {
        ledsBollard[i].emissiveIntensity = 1.0 + Math.sin(tempoSec * 4.2 + i * 1.7) * 0.65;
      }
      for (let i = 0; i < conesLuz.length; i++) {
        conesLuz[i].opacity = (i === 0 ? 0.44 : 0.3) + Math.sin(tempoSec * 1.9 + i) * 0.05;
      }
    },
    descartar: () => {
      geometrias.forEach((g) => g.dispose());
      materiais.forEach((m) => m.dispose());
      texturas.forEach((t) => t.dispose());
      scene.remove(grupo);
      scene.remove(hemi, keyLight, luzElevador, luzNO, luzNL, luzSul);
    },
  };
}

function construirObstaculoComposto(
  obs: CaixaAABB,
  mats: {
    matAcoEscuro: THREE.Material;
    matConcretoBloco: THREE.Material;
    matBarreiraConcreto: THREE.Material;
    matCaixaMetal: THREE.Material;
    matPortaBlast: THREE.Material;
    matFaixaPerigo: THREE.Material;
    matLuzVermelha: THREE.Material;
    matPlacaElevador: THREE.Material;
    matSombraBase: THREE.Material;
  },
  geometrias: THREE.BufferGeometry[],
  isSoftwareGl: boolean,
  colisoresRaycast: THREE.Object3D[],
  tema: TemaSala = 'b1',
): THREE.Group {
  const w = obs.maxX - obs.minX;
  const d = obs.maxZ - obs.minZ;
  const h = obs.altura;
  const cx = (obs.minX + obs.maxX) / 2;
  const cz = (obs.minZ + obs.maxZ) / 2;

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);

  // Sombra de contato rente ao piso
  const geoSombra = new THREE.PlaneGeometry(w + 0.36, d + 0.36);
  geometrias.push(geoSombra);
  const sombra = new THREE.Mesh(geoSombra, mats.matSombraBase);
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.015;
  g.add(sombra);

  if (obs.tipo === 'elevador') {
    // Porta blindada dupla TORRE VERMELHA / SETOR B1 com reforços em X
    const geoMoldura = new THREE.BoxGeometry(w, h, d);
    const geoPorta = new THREE.PlaneGeometry(w * 0.66, h * 0.7);
    const geoFresta = new THREE.BoxGeometry(0.11, h * 0.68, 0.06);
    const geoLetreiro = new THREE.PlaneGeometry(w * 0.88, 1.05);
    const geoBatente = new THREE.BoxGeometry(w + 0.52, 0.44, d + 0.36);
    const geoPilarLateral = new THREE.BoxGeometry(0.55, h, d + 0.24);
    geometrias.push(geoMoldura, geoPorta, geoFresta, geoLetreiro, geoBatente, geoPilarLateral);

    const moldura = new THREE.Mesh(geoMoldura, mats.matConcretoBloco);
    moldura.position.y = h / 2;
    g.add(moldura);
    colisoresRaycast.push(moldura);

    for (const sx of [-w * 0.42, w * 0.42]) {
      const pil = new THREE.Mesh(geoPilarLateral, mats.matAcoEscuro);
      pil.position.set(sx, h / 2, 0.06);
      g.add(pil);
    }

    const porta = new THREE.Mesh(geoPorta, mats.matPortaBlast);
    porta.position.set(0, h * 0.35, d / 2 + 0.02);
    g.add(porta);

    const fresta = new THREE.Mesh(geoFresta, mats.matLuzVermelha);
    fresta.position.set(0, h * 0.35, d / 2 + 0.04);
    g.add(fresta);

    const letreiro = new THREE.Mesh(geoLetreiro, mats.matPlacaElevador);
    letreiro.position.set(0, h * 0.83, d / 2 + 0.06);
    g.add(letreiro);

    const topo = new THREE.Mesh(geoBatente, mats.matAcoEscuro);
    topo.position.set(0, h + 0.22, 0.06);
    g.add(topo);

    return g;
  }

  if (obs.tipo === 'pilar') {
    const geoBase = new THREE.BoxGeometry(w + 0.18, 0.58, d + 0.18);
    const geoCorpo = new THREE.BoxGeometry(w, h - 0.55, d);
    const geoFaixa = new THREE.BoxGeometry(w + 0.06, 0.28, d + 0.06);
    const geoCapitel = new THREE.BoxGeometry(w + 0.24, 0.48, d + 0.24);
    const geoBeaconMoldura = new THREE.BoxGeometry(w + 0.12, 0.3, d + 0.12);
    const geoBeacon = new THREE.BoxGeometry(w + 0.1, 0.18, d + 0.1);
    geometrias.push(geoBase, geoCorpo, geoFaixa, geoCapitel, geoBeaconMoldura, geoBeacon);

    const base = new THREE.Mesh(geoBase, mats.matAcoEscuro);
    base.position.y = 0.29;
    base.receiveShadow = !isSoftwareGl;
    g.add(base);

    const corpo = new THREE.Mesh(geoCorpo, mats.matConcretoBloco);
    corpo.position.y = 0.55 + (h - 0.55) / 2;
    corpo.castShadow = !isSoftwareGl;
    corpo.receiveShadow = !isSoftwareGl;
    g.add(corpo);
    colisoresRaycast.push(corpo);

    const faixa = new THREE.Mesh(geoFaixa, mats.matFaixaPerigo);
    faixa.position.y = 1.65;
    g.add(faixa);

    const molduraB = new THREE.Mesh(geoBeaconMoldura, mats.matAcoEscuro);
    molduraB.position.y = 3.25;
    g.add(molduraB);

    const beacon = new THREE.Mesh(geoBeacon, mats.matLuzVermelha);
    beacon.position.y = 3.25;
    g.add(beacon);

    const capitel = new THREE.Mesh(geoCapitel, mats.matAcoEscuro);
    capitel.position.y = h - 0.24;
    g.add(capitel);

    return g;
  }

  if (obs.tipo === 'caixa') {
    if (tema === 'datacenter') {
      // Rack vertical de servidor mantendo exatamente os limites AABB
      const geoCorpo = new THREE.BoxGeometry(w, h, d);
      const geoTopo = new THREE.BoxGeometry(w * 0.88, 0.14, d * 0.88);
      const geoLed = new THREE.BoxGeometry(0.14, h * 0.72, d + 0.05);
      geometrias.push(geoCorpo, geoTopo, geoLed);

      const corpo = new THREE.Mesh(geoCorpo, mats.matAcoEscuro);
      corpo.position.y = h / 2;
      corpo.castShadow = !isSoftwareGl;
      corpo.receiveShadow = !isSoftwareGl;
      g.add(corpo);
      colisoresRaycast.push(corpo);

      const topo = new THREE.Mesh(geoTopo, mats.matCaixaMetal);
      topo.position.y = h + 0.07;
      g.add(topo);

      const led = new THREE.Mesh(geoLed, mats.matLuzVermelha);
      led.position.set(w * 0.24, h * 0.48, 0);
      g.add(led);
      return g;
    }

    if (tema === 'arsenal') {
      // Armário/crate de munição reforçado com travessas horizontais
      const geoCorpo = new THREE.BoxGeometry(w, h, d);
      const geoTrava = new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08);
      const geoFaixa = new THREE.BoxGeometry(w * 0.92, 0.18, d + 0.06);
      geometrias.push(geoCorpo, geoTrava, geoFaixa);

      const corpo = new THREE.Mesh(geoCorpo, mats.matCaixaMetal);
      corpo.position.y = h / 2;
      corpo.castShadow = !isSoftwareGl;
      corpo.receiveShadow = !isSoftwareGl;
      g.add(corpo);
      colisoresRaycast.push(corpo);

      const travaInf = new THREE.Mesh(geoTrava, mats.matAcoEscuro);
      travaInf.position.y = h * 0.22;
      const travaSup = new THREE.Mesh(geoTrava, mats.matAcoEscuro);
      travaSup.position.y = h * 0.82;
      const faixa = new THREE.Mesh(geoFaixa, mats.matFaixaPerigo);
      faixa.position.y = h * 0.52;
      g.add(travaInf, travaSup, faixa);
      return g;
    }

    if (tema === 'escritorios') {
      // Divisória / módulo de arquivo corporativo com friso superior claro
      const geoCorpo = new THREE.BoxGeometry(w, h * 0.72, d);
      const geoTopo = new THREE.BoxGeometry(w * 0.98, h * 0.28, d * 0.88);
      const geoFriso = new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04);
      geometrias.push(geoCorpo, geoTopo, geoFriso);

      const corpo = new THREE.Mesh(geoCorpo, mats.matBarreiraConcreto);
      corpo.position.y = h * 0.36;
      corpo.castShadow = !isSoftwareGl;
      corpo.receiveShadow = !isSoftwareGl;
      g.add(corpo);
      colisoresRaycast.push(corpo);

      const topo = new THREE.Mesh(geoTopo, mats.matAcoEscuro);
      topo.position.y = h * 0.86;
      const friso = new THREE.Mesh(geoFriso, mats.matLuzVermelha);
      friso.position.y = h * 0.72;
      g.add(topo, friso);
      return g;
    }

    // B1 original intacto
    const geoCorpo = new THREE.BoxGeometry(w, h - 0.14, d);
    const geoMoldura = new THREE.BoxGeometry(w + 0.1, 0.18, d + 0.1);
    const geoTrilho = new THREE.BoxGeometry(w * 0.8, 0.14, d + 0.06);
    const geoTampa = new THREE.BoxGeometry(w * 0.88, 0.14, d * 0.88);
    const geoAlca = new THREE.BoxGeometry(w * 0.34, 0.12, d + 0.12);
    geometrias.push(geoCorpo, geoMoldura, geoTrilho, geoTampa, geoAlca);

    const corpo = new THREE.Mesh(geoCorpo, mats.matCaixaMetal);
    corpo.position.y = (h - 0.14) / 2;
    corpo.castShadow = !isSoftwareGl;
    corpo.receiveShadow = !isSoftwareGl;
    g.add(corpo);
    colisoresRaycast.push(corpo);

    const base = new THREE.Mesh(geoMoldura, mats.matAcoEscuro);
    base.position.y = 0.09;
    g.add(base);

    const faixa = new THREE.Mesh(geoTrilho, mats.matFaixaPerigo);
    faixa.position.y = h * 0.62;
    g.add(faixa);

    const tampa = new THREE.Mesh(geoTampa, mats.matAcoEscuro);
    tampa.position.y = h - 0.07;
    g.add(tampa);

    const alca = new THREE.Mesh(geoAlca, mats.matAcoEscuro);
    alca.position.y = h * 0.36;
    g.add(alca);

    return g;
  }

  if (tema === 'datacenter') {
    // Console baixo de terminal com friso luminoso ciano
    const geoBase = new THREE.BoxGeometry(w, h * 0.82, d);
    const geoPainel = new THREE.BoxGeometry(w * 0.94, 0.18, d * 0.96);
    const geoLed = new THREE.BoxGeometry(w * 0.86, 0.08, d + 0.04);
    geometrias.push(geoBase, geoPainel, geoLed);

    const base = new THREE.Mesh(geoBase, mats.matAcoEscuro);
    base.position.y = h * 0.41;
    base.castShadow = !isSoftwareGl;
    base.receiveShadow = !isSoftwareGl;
    g.add(base);
    colisoresRaycast.push(base);

    const painel = new THREE.Mesh(geoPainel, mats.matCaixaMetal);
    painel.position.y = h * 0.91;
    const led = new THREE.Mesh(geoLed, mats.matLuzVermelha);
    led.position.y = h * 0.65;
    g.add(painel, led);
    return g;
  }

  if (tema === 'arsenal') {
    // Barricada balística reta blindada com chapa frontal
    const geoCorpo = new THREE.BoxGeometry(w, h, d);
    const geoChapa = new THREE.BoxGeometry(w + 0.06, 0.28, d * 0.45);
    const geoLed = new THREE.BoxGeometry(w * 0.9, 0.1, d + 0.04);
    geometrias.push(geoCorpo, geoChapa, geoLed);

    const corpo = new THREE.Mesh(geoCorpo, mats.matCaixaMetal);
    corpo.position.y = h / 2;
    corpo.castShadow = !isSoftwareGl;
    corpo.receiveShadow = !isSoftwareGl;
    g.add(corpo);
    colisoresRaycast.push(corpo);

    const chapa = new THREE.Mesh(geoChapa, mats.matFaixaPerigo);
    chapa.position.y = h - 0.14;
    const led = new THREE.Mesh(geoLed, mats.matLuzVermelha);
    led.position.y = h * 0.36;
    g.add(chapa, led);
    return g;
  }

  if (tema === 'escritorios') {
    // Balcão corporativo / estação de trabalho com tampo largo
    const geoBase = new THREE.BoxGeometry(w * 0.94, h * 0.88, d * 0.82);
    const geoTampo = new THREE.BoxGeometry(w + 0.08, 0.12, d + 0.12);
    const geoFriso = new THREE.BoxGeometry(w * 0.9, 0.07, d * 0.88);
    geometrias.push(geoBase, geoTampo, geoFriso);

    const base = new THREE.Mesh(geoBase, mats.matBarreiraConcreto);
    base.position.y = h * 0.44;
    base.castShadow = !isSoftwareGl;
    base.receiveShadow = !isSoftwareGl;
    g.add(base);
    colisoresRaycast.push(base);

    const tampo = new THREE.Mesh(geoTampo, mats.matAcoEscuro);
    tampo.position.y = h - 0.06;
    const friso = new THREE.Mesh(geoFriso, mats.matLuzVermelha);
    friso.position.y = h * 0.72;
    g.add(tampo, friso);
    return g;
  }

  // Barreira Jersey trapezoidal chanfrada (B1 original intacto)
  const shape = new THREE.Shape();
  shape.moveTo(-d / 2, 0);
  shape.lineTo(d / 2, 0);
  shape.lineTo(d / 2, 0.24);
  shape.lineTo(d * 0.27, h - 0.04);
  shape.lineTo(-d * 0.27, h - 0.04);
  shape.lineTo(-d / 2, 0.24);
  shape.closePath();

  const geoJersey = new THREE.ExtrudeGeometry(shape, {
    depth: w,
    bevelEnabled: false,
  });
  geoJersey.center();
  geoJersey.rotateY(Math.PI / 2);

  const geoTopo = new THREE.BoxGeometry(w + 0.02, 0.24, d * 0.58);
  const geoLed = new THREE.BoxGeometry(w * 0.86, 0.09, d * 0.94);
  geometrias.push(geoJersey, geoTopo, geoLed);

  const corpo = new THREE.Mesh(geoJersey, mats.matBarreiraConcreto);
  corpo.position.y = (h - 0.04) / 2;
  corpo.castShadow = !isSoftwareGl;
  corpo.receiveShadow = !isSoftwareGl;
  g.add(corpo);
  colisoresRaycast.push(corpo);

  const topo = new THREE.Mesh(geoTopo, mats.matFaixaPerigo);
  topo.position.y = h - 0.12;
  g.add(topo);

  const led = new THREE.Mesh(geoLed, mats.matLuzVermelha);
  led.position.y = h * 0.34;
  g.add(led);

  return g;
}
