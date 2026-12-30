import * as THREE from 'three';
import {
  CONFIG_CHEFE_5,
  EstadoChefe5,
  aplicarDanoChefe5,
  avancarCicloChefe5,
  criarEstadoChefe5,
  interpolarAngulo,
} from './regras';

export const ID_ALVO_CHEFE_5 = -5;
export const Z_CHEFE_5 = -7.5;

/**
 * Chefe Andar 5 — Sistema Central intermediário (Etapa D).
 * Geometria 100% procedural (13 meshes totais, 0 PointLights extras):
 * plataforma elevada + núcleo + 4 pontos fracos dourados (#ffd045) +
 * 2 anéis de blindagem rotativos + 2 torretas de caixa + barra de vida.
 */
export class ChefeAndar5 {
  readonly grupo = new THREE.Group();
  readonly centro = new THREE.Vector3(0, 2.35, Z_CHEFE_5);
  readonly alvosRaycast: THREE.Object3D[] = [];

  private estadoInterno: EstadoChefe5 = criarEstadoChefe5();
  private readonly geometrias: THREE.BufferGeometry[] = [];
  private readonly materiais: THREE.Material[] = [];

  private readonly matAco: THREE.MeshStandardMaterial;
  private readonly matBlindagem: THREE.MeshStandardMaterial;
  private readonly matNucleo: THREE.MeshStandardMaterial;
  private readonly matPontoFraco: THREE.MeshStandardMaterial;
  private readonly matTorreta: THREE.MeshStandardMaterial;
  private readonly matBarraFill: THREE.MeshBasicMaterial;

  private readonly anelExterno: THREE.Mesh;
  private readonly anelInterno: THREE.Mesh;
  private readonly pontosFracos: THREE.Mesh[] = [];
  private readonly torretaE: THREE.Mesh;
  private readonly torretaD: THREE.Mesh;
  private readonly barraGrupo: THREE.Group;
  private readonly barraFill: THREE.Mesh;

  private hitFlashTimer = 0;
  private avisoAtaqueAtivo = false;
  private flashDisparoTimer = 0;
  private yawTorretas = 0;
  private tempo = 0;

  constructor(private readonly scene: THREE.Scene, isSoftwareGl: boolean, zPos = Z_CHEFE_5) {
    this.grupo.position.set(0, 0, zPos);
    this.grupo.userData.inimigoId = ID_ALVO_CHEFE_5;
    this.grupo.userData.chefe5 = true;
    this.centro.set(0, 2.35, zPos);

    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometrias.push(g);
      return g;
    };
    const regMat = <T extends THREE.Material>(m: T): T => {
      this.materiais.push(m);
      return m;
    };

    this.matAco = regMat(
      new THREE.MeshStandardMaterial({ color: 0x262931, roughness: 0.44, metalness: 0.78 }),
    );
    this.matBlindagem = regMat(
      new THREE.MeshStandardMaterial({ color: 0x454a54, roughness: 0.38, metalness: 0.72 }),
    );
    this.matTorreta = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x454a54,
        emissive: 0xff2b1f,
        emissiveIntensity: 0.12,
        roughness: 0.36,
        metalness: 0.72,
      }),
    );
    this.matNucleo = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x2f1517,
        emissive: 0xd91810,
        emissiveIntensity: 0.9,
        roughness: 0.32,
        metalness: 0.55,
      }),
    );
    this.matPontoFraco = regMat(
      new THREE.MeshStandardMaterial({
        color: CONFIG_CHEFE_5.corPontoFraco,
        emissive: CONFIG_CHEFE_5.corPontoFraco,
        emissiveIntensity: 0.65,
        roughness: 0.22,
        metalness: 0.35,
      }),
    );
    const matBarraBg = regMat(new THREE.MeshBasicMaterial({ color: 0x120b0d, side: THREE.DoubleSide }));
    this.matBarraFill = regMat(
      new THREE.MeshBasicMaterial({ color: CONFIG_CHEFE_5.corPontoFraco, side: THREE.DoubleSide }),
    );

    // 1. Plataforma elevada octogonal (ignorada no raycast de dano para não absorver tiros)
    const plataforma = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(2.6, 3.0, 0.85, 8)),
      this.matAco,
    );
    plataforma.position.y = 0.425;
    plataforma.castShadow = !isSoftwareGl;
    plataforma.receiveShadow = !isSoftwareGl;
    plataforma.userData.ignorarRaycast = true;
    this.grupo.add(plataforma);

    // 2. Pedestal central blindado
    const baseNucleo = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(1.15, 1.35, 1.8, 8)),
      this.matBlindagem,
    );
    baseNucleo.position.y = 1.75;
    baseNucleo.castShadow = !isSoftwareGl;
    baseNucleo.userData.chefe5 = true;
    this.grupo.add(baseNucleo);
    this.alvosRaycast.push(baseNucleo);

    // 3. Núcleo central da IA
    const nucleo = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.3, 1.3, 1.3)), this.matNucleo);
    nucleo.position.y = 2.65;
    nucleo.castShadow = !isSoftwareGl;
    nucleo.userData.chefe5 = true;
    this.grupo.add(nucleo);
    this.alvosRaycast.push(nucleo);

    // 4–7. Quatro pontos fracos dourados (#ffd045) expostos quando os anéis abrem
    const geoPfFB = regGeo(new THREE.BoxGeometry(0.66, 0.66, 0.22));
    const geoPfLR = regGeo(new THREE.BoxGeometry(0.22, 0.66, 0.66));
    const specsPf: Array<{ geo: THREE.BufferGeometry; x: number; z: number }> = [
      { geo: geoPfFB, x: 0, z: 0.74 },
      { geo: geoPfFB, x: 0, z: -0.74 },
      { geo: geoPfLR, x: -0.74, z: 0 },
      { geo: geoPfLR, x: 0.74, z: 0 },
    ];
    for (const s of specsPf) {
      const pf = new THREE.Mesh(s.geo, this.matPontoFraco);
      pf.position.set(s.x, 2.65, s.z);
      pf.userData.chefe5 = true;
      pf.userData.pontoFraco = true;
      this.pontosFracos.push(pf);
      this.grupo.add(pf);
      this.alvosRaycast.push(pf);
    }

    // 8–9. Dois anéis de blindagem rotativos (contra-rotação + abertura)
    this.anelExterno = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(1.72, 0.14, 8, 24)),
      this.matBlindagem,
    );
    this.anelExterno.position.y = 2.65;
    this.anelExterno.userData.chefe5 = true;
    this.grupo.add(this.anelExterno);
    this.alvosRaycast.push(this.anelExterno);

    this.anelInterno = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(1.38, 0.11, 8, 20)),
      this.matAco,
    );
    this.anelInterno.position.y = 2.65;
    this.anelInterno.userData.chefe5 = true;
    this.grupo.add(this.anelInterno);
    this.alvosRaycast.push(this.anelInterno);

    // 10–11. Duas torretas laterais de caixa sobre a plataforma elevada
    const geoTorreta = regGeo(new THREE.BoxGeometry(0.68, 0.56, 0.92));
    this.torretaE = new THREE.Mesh(geoTorreta, this.matTorreta);
    this.torretaE.position.set(-1.95, 1.15, 0.95);
    this.torretaE.castShadow = !isSoftwareGl;
    this.torretaE.userData.chefe5 = true;

    this.torretaD = new THREE.Mesh(geoTorreta, this.matTorreta);
    this.torretaD.position.set(1.95, 1.15, 0.95);
    this.torretaD.castShadow = !isSoftwareGl;
    this.torretaD.userData.chefe5 = true;

    this.grupo.add(this.torretaE, this.torretaD);
    this.alvosRaycast.push(this.torretaE, this.torretaD);

    // 12–13. Barra de vida acima do núcleo (ignorada pelo raycast)
    this.barraGrupo = new THREE.Group();
    this.barraGrupo.position.set(0, 4.75, 0);
    this.barraGrupo.userData.ignorarRaycast = true;
    const barraBg = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(2.4, 0.14)), matBarraBg);
    barraBg.userData.ignorarRaycast = true;
    this.barraFill = new THREE.Mesh(
      regGeo(new THREE.PlaneGeometry(2.3, 0.09)),
      this.matBarraFill,
    );
    this.barraFill.position.z = 0.01;
    this.barraFill.userData.ignorarRaycast = true;
    this.barraGrupo.add(barraBg, this.barraFill);
    this.grupo.add(this.barraGrupo);

    this.scene.add(this.grupo);
  }

  get estado(): EstadoChefe5 {
    return this.estadoInterno;
  }

  obterPosicaoTorreta(lado: 'esquerda' | 'direita'): THREE.Vector3 {
    const t = lado === 'esquerda' ? this.torretaE : this.torretaD;
    const out = new THREE.Vector3();
    t.getWorldPosition(out);
    return out;
  }

  definirAvisoAtaque(ativo: boolean): void {
    this.avisoAtaqueAtivo = ativo;
  }

  acionarDisparoTorreta(): void {
    this.flashDisparoTimer = 0.18;
    this.matTorreta.emissive.setHex(0xffe066);
    this.matTorreta.emissiveIntensity = 2.4;
  }

  atualizar(dt: number, posJogador: THREE.Vector3, camera: THREE.Camera): void {
    this.tempo += dt;
    this.estadoInterno = avancarCicloChefe5(this.estadoInterno, dt);
    const ab = this.estadoInterno.abertura;

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      if (this.hitFlashTimer <= 0) {
        this.matNucleo.emissive.setHex(0xd91810);
        this.matNucleo.emissiveIntensity = 0.9;
      }
    }

    if (this.flashDisparoTimer > 0) {
      this.flashDisparoTimer = Math.max(0, this.flashDisparoTimer - dt);
    } else if (this.avisoAtaqueAtivo) {
      const pisca = 0.5 + Math.sin(this.tempo * 22) * 0.5;
      this.matTorreta.emissive.setHex(0xffb830);
      this.matTorreta.emissiveIntensity = 0.75 + pisca * 1.15;
    } else {
      this.matTorreta.emissive.setHex(0xff2b1f);
      this.matTorreta.emissiveIntensity = 0.12;
    }

    // Rotação e abertura dos anéis de blindagem expondo os pontos fracos dourados
    const velAnel = 0.8 + ab * 2.1;
    this.anelExterno.rotation.y += dt * velAnel;
    this.anelExterno.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.5, 0.28, ab);
    this.anelExterno.position.y = 2.65 + ab * 0.42;

    this.anelInterno.rotation.y -= dt * (velAnel * 1.35);
    this.anelInterno.rotation.z = THREE.MathUtils.lerp(0, Math.PI * 0.45, ab);
    this.anelInterno.position.y = 2.65 - ab * 0.36;

    // Pulso emissivo dourado quando os pontos fracos estão abertos
    const pulso = 0.55 + Math.sin(this.tempo * 7.5) * 0.35;
    this.matPontoFraco.emissiveIntensity = 0.45 + ab * (1.8 + pulso);
    for (let i = 0; i < this.pontosFracos.length; i++) {
      const pf = this.pontosFracos[i];
      const desloc = 0.74 + ab * 0.2;
      if (i === 0) pf.position.z = desloc;
      else if (i === 1) pf.position.z = -desloc;
      else if (i === 2) pf.position.x = -desloc;
      else pf.position.x = desloc;
    }

    // Torretas laterais acompanham suavemente a posição do jogador
    const yawAlvo = Math.atan2(posJogador.x - this.grupo.position.x, posJogador.z - this.grupo.position.z);
    this.yawTorretas = interpolarAngulo(this.yawTorretas, yawAlvo, 4.5, dt);
    this.torretaE.rotation.y = this.yawTorretas;
    this.torretaD.rotation.y = this.yawTorretas;

    this.barraGrupo.lookAt(camera.position);
  }

  aplicarDano(danoBase: number, atingiuPontoFraco: boolean): { danoAplicado: number; derrotadoAgora: boolean } {
    const res = aplicarDanoChefe5(this.estadoInterno, danoBase, atingiuPontoFraco);
    this.estadoInterno = res.estado;
    if (res.danoAplicado > 0) {
      this.hitFlashTimer = 0.08;
      this.matNucleo.emissive.setHex(atingiuPontoFraco ? CONFIG_CHEFE_5.corPontoFraco : 0xffffff);
      this.matNucleo.emissiveIntensity = 2.2;
      const frac = Math.max(0.001, this.estadoInterno.vida / this.estadoInterno.vidaMax);
      this.barraFill.scale.x = frac;
      this.barraFill.position.x = -1.15 * (1 - frac);
    }
    if (res.derrotadoAgora) {
      this.grupo.visible = false;
    }
    return { danoAplicado: res.danoAplicado, derrotadoAgora: res.derrotadoAgora };
  }

  aplicarEstadoRede(vida: number, vidaMax: number, abertura: number, avisoAtaque: boolean): void {
    this.estadoInterno = {
      ...this.estadoInterno,
      vida: Math.max(0, Math.min(vidaMax, vida)),
      vidaMax: Math.max(1, vidaMax),
      abertura: Math.max(0, Math.min(1, abertura)),
      derrotado: vida <= 0,
    };
    const frac = Math.max(0.001, this.estadoInterno.vida / this.estadoInterno.vidaMax);
    this.barraFill.scale.x = frac;
    this.barraFill.position.x = -1.15 * (1 - frac);
    this.definirAvisoAtaque(avisoAtaque);
    this.grupo.visible = !this.estadoInterno.derrotado;
  }

  resetar(): void {
    this.estadoInterno = criarEstadoChefe5();
    this.hitFlashTimer = 0;
    this.avisoAtaqueAtivo = false;
    this.flashDisparoTimer = 0;
    this.tempo = 0;
    this.grupo.visible = true;
    this.barraFill.scale.x = 1;
    this.barraFill.position.x = 0;
    this.matNucleo.emissive.setHex(0xd91810);
    this.matNucleo.emissiveIntensity = 0.9;
    this.matTorreta.emissive.setHex(0xff2b1f);
    this.matTorreta.emissiveIntensity = 0.12;
  }

  descartar(): void {
    this.geometrias.forEach((g) => g.dispose());
    this.materiais.forEach((m) => m.dispose());
    this.scene.remove(this.grupo);
  }
}
