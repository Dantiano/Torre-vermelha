import * as THREE from 'three';
import type { EstadoJogadorRede } from './coopProtocolo';
import { calcularPassoProcedural, interpolarAngulo } from './regras';

interface AvatarAliado {
  id: string;
  grupo: THREE.Group;
  troncoPivot: THREE.Group;
  pernaL: THREE.Mesh;
  pernaR: THREE.Mesh;
  bracoR: THREE.Group;
  anelReanimacao: THREE.Mesh;
  matAnel: THREE.MeshBasicMaterial;
  spriteLabel: THREE.Sprite;
  canvasLabel: HTMLCanvasElement;
  ctxLabel: CanvasRenderingContext2D;
  texLabel: THREE.CanvasTexture;
  ultimoTextoLabel: string;
  corHex: string;
  posAlvo: THREE.Vector3;
  yawAlvo: number;
  fasePasso: number;
  ultimoEstado: EstadoJogadorRede;
}

/**
 * Gerenciador procedural dos Operadores Aliados em Co-op online.
 * Rigging rígido em primitivas (10 meshes por aliado, zero skinning).
 */
export class GerenciadorAliados3D {
  private readonly scene: THREE.Scene;
  private readonly aliados = new Map<string, AvatarAliado>();

  private readonly geoTronco = new THREE.BoxGeometry(0.46, 0.54, 0.28);
  private readonly geoCapacete = new THREE.BoxGeometry(0.32, 0.3, 0.32);
  private readonly geoVisor = new THREE.BoxGeometry(0.28, 0.09, 0.06);
  private readonly geoBraco = new THREE.BoxGeometry(0.14, 0.48, 0.14);
  private readonly geoPerna = new THREE.BoxGeometry(0.17, 0.62, 0.18);
  private readonly geoArma = new THREE.BoxGeometry(0.1, 0.12, 0.56);
  private readonly geoFaixa = new THREE.BoxGeometry(0.5, 0.09, 0.3);
  private readonly geoAnel = new THREE.RingGeometry(0.65, 0.85, 24);
  private readonly matCorpo = new THREE.MeshStandardMaterial({
    color: 0x353942,
    roughness: 0.62,
    metalness: 0.45,
  });
  private readonly matArma = new THREE.MeshStandardMaterial({
    color: 0x1c1e24,
    roughness: 0.42,
    metalness: 0.72,
  });

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.geoAnel.rotateX(-Math.PI / 2);
  }

  private desenharLabel(av: AvatarAliado, j: EstadoJogadorRede): void {
    const status = j.abatido
      ? j.progressoReanimacao > 0.05
        ? `REANIMANDO ${Math.round(j.progressoReanimacao * 100)}%`
        : 'ABATIDO'
      : `${Math.max(0, Math.round(j.vida))} HP`;
    const chave = `${j.nome}|${status}|${Math.round(j.vida / 5)}`;
    if (chave === av.ultimoTextoLabel) return;
    av.ultimoTextoLabel = chave;

    const ctx = av.ctxLabel;
    const w = av.canvasLabel.width;
    const h = av.canvasLabel.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(16, 8, 10, 0.84)';
    ctx.fillRect(8, 6, w - 16, h - 12);
    ctx.strokeStyle = j.abatido ? '#fbbf24' : j.corHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 6, w - 16, h - 12);

    ctx.fillStyle = '#f5f0ec';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(j.nome.toUpperCase().slice(0, 14), w / 2, 30);

    // Barra de vida
    const bx = 26;
    const by = 40;
    const bw = w - 52;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(bx, by, bw, 8);
    ctx.fillStyle = j.abatido ? '#fbbf24' : j.corHex;
    const frac = j.abatido ? j.progressoReanimacao : Math.max(0, Math.min(1, j.vida / 100));
    ctx.fillRect(bx, by, bw * frac, 8);

    av.texLabel.needsUpdate = true;
  }

  private criarAvatar(j: EstadoJogadorRede): AvatarAliado {
    const grupo = new THREE.Group();
    const matCor = new THREE.MeshStandardMaterial({
      color: new THREE.Color(j.corHex),
      emissive: new THREE.Color(j.corHex),
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.3,
    });

    const pernaL = new THREE.Mesh(this.geoPerna, this.matCorpo);
    pernaL.position.set(-0.13, 0.31, 0);
    const pernaR = new THREE.Mesh(this.geoPerna, this.matCorpo);
    pernaR.position.set(0.13, 0.31, 0);
    grupo.add(pernaL, pernaR);

    const troncoPivot = new THREE.Group();
    troncoPivot.position.set(0, 0.68, 0);
    const tronco = new THREE.Mesh(this.geoTronco, this.matCorpo);
    tronco.position.y = 0.25;
    const faixa = new THREE.Mesh(this.geoFaixa, matCor);
    faixa.position.y = 0.42;

    const capacete = new THREE.Mesh(this.geoCapacete, this.matCorpo);
    capacete.position.y = 0.69;
    const visor = new THREE.Mesh(this.geoVisor, matCor);
    visor.position.set(0, 0.7, -0.15);

    const bracoL = new THREE.Mesh(this.geoBraco, this.matCorpo);
    bracoL.position.set(-0.31, 0.26, 0);

    const bracoR = new THREE.Group();
    bracoR.position.set(0.31, 0.42, 0);
    const bracoRMesh = new THREE.Mesh(this.geoBraco, this.matCorpo);
    bracoRMesh.position.set(0, -0.18, -0.06);
    bracoRMesh.rotation.x = 0.45;
    const arma = new THREE.Mesh(this.geoArma, this.matArma);
    arma.position.set(0, -0.15, -0.34);
    bracoR.add(bracoRMesh, arma);

    troncoPivot.add(tronco, faixa, capacete, visor, bracoL, bracoR);
    grupo.add(troncoPivot);

    const matAnel = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    });
    const anelReanimacao = new THREE.Mesh(this.geoAnel, matAnel);
    anelReanimacao.position.y = 0.05;
    anelReanimacao.visible = false;
    grupo.add(anelReanimacao);

    const canvasLabel = document.createElement('canvas');
    canvasLabel.width = 256;
    canvasLabel.height = 60;
    const ctxLabel = canvasLabel.getContext('2d')!;
    const texLabel = new THREE.CanvasTexture(canvasLabel);
    texLabel.minFilter = THREE.LinearFilter;
    const matSprite = new THREE.SpriteMaterial({ map: texLabel, transparent: true, depthTest: false });
    const spriteLabel = new THREE.Sprite(matSprite);
    spriteLabel.scale.set(1.35, 0.32, 1);
    spriteLabel.position.set(0, 2.02, 0);
    grupo.add(spriteLabel);

    grupo.position.set(j.x, 0, j.z);
    grupo.rotation.y = j.yaw;
    this.scene.add(grupo);

    const av: AvatarAliado = {
      id: j.id,
      grupo,
      troncoPivot,
      pernaL,
      pernaR,
      bracoR,
      anelReanimacao,
      matAnel,
      spriteLabel,
      canvasLabel,
      ctxLabel,
      texLabel,
      ultimoTextoLabel: '',
      corHex: j.corHex,
      posAlvo: new THREE.Vector3(j.x, 0, j.z),
      yawAlvo: j.yaw,
      fasePasso: Math.random() * Math.PI * 2,
      ultimoEstado: j,
    };
    this.desenharLabel(av, j);
    return av;
  }

  sincronizar(jogadores: EstadoJogadorRede[], meuId: string | null, dt: number): void {
    const presentes = new Set<string>();
    for (const j of jogadores) {
      if (j.id === meuId || !j.conectado) continue;
      presentes.add(j.id);
      let av = this.aliados.get(j.id);
      if (!av) {
        av = this.criarAvatar(j);
        this.aliados.set(j.id, av);
      }
      av.ultimoEstado = j;
      av.posAlvo.set(j.x, j.deslizando ? -0.32 : 0, j.z);
      av.yawAlvo = j.yaw;
      this.desenharLabel(av, j);
    }

    for (const [id, av] of this.aliados.entries()) {
      if (!presentes.has(id)) {
        this.removerAvatar(av);
        this.aliados.delete(id);
        continue;
      }

      const prevX = av.grupo.position.x;
      const prevZ = av.grupo.position.z;
      const t = Math.min(1, dt * 14);
      av.grupo.position.lerp(av.posAlvo, t);
      av.grupo.rotation.y = interpolarAngulo(av.grupo.rotation.y, av.yawAlvo, 14, dt);

      const vel = Math.hypot(av.grupo.position.x - prevX, av.grupo.position.z - prevZ) / Math.max(dt, 0.001);
      const movendo = vel > 0.4 && !av.ultimoEstado.abatido;
      if (movendo) {
        av.fasePasso += dt * 9.5;
      }
      const passo = calcularPassoProcedural(av.fasePasso, movendo ? vel : 0, 5);
      av.pernaL.rotation.x = -passo.bracoE * 1.1;
      av.pernaR.rotation.x = -passo.bracoD * 1.1;
      av.bracoR.rotation.x = THREE.MathUtils.clamp(-av.ultimoEstado.pitch * 0.45, -0.45, 0.45);

      if (av.ultimoEstado.abatido) {
        av.troncoPivot.position.y = 0.28;
        av.troncoPivot.rotation.x = -0.58;
        av.anelReanimacao.visible = true;
        const pulso = 0.9 + Math.sin(performance.now() * 0.008) * 0.14;
        av.anelReanimacao.scale.setScalar(pulso);
        av.spriteLabel.position.y = 1.38;
      } else {
        av.troncoPivot.position.y = av.ultimoEstado.deslizando ? 0.48 : 0.68;
        av.troncoPivot.rotation.x = av.ultimoEstado.deslizando ? 0.2 : 0;
        av.anelReanimacao.visible = false;
        av.spriteLabel.position.y = 2.02;
      }
    }
  }

  private removerAvatar(av: AvatarAliado): void {
    this.scene.remove(av.grupo);
    av.texLabel.dispose();
    (av.spriteLabel.material as THREE.SpriteMaterial).dispose();
    av.matAnel.dispose();
  }

  limpar(): void {
    for (const av of this.aliados.values()) {
      this.removerAvatar(av);
    }
    this.aliados.clear();
  }

  descartar(): void {
    this.limpar();
    this.geoTronco.dispose();
    this.geoCapacete.dispose();
    this.geoVisor.dispose();
    this.geoBraco.dispose();
    this.geoPerna.dispose();
    this.geoArma.dispose();
    this.geoFaixa.dispose();
    this.geoAnel.dispose();
    this.matCorpo.dispose();
    this.matArma.dispose();
  }
}
