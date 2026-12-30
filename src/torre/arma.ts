import * as THREE from 'three';
import {
  CONFIG,
  ConfigArma,
  IdArma,
  anguloDentroConeMiraAssistida,
  obterConfigArma,
} from './regras';
import { Arsenal3D, ModeloArma3D, construirArsenal3D } from './modelosArmas';

interface Particula {
  ativa: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  vida: number;
  vidaMax: number;
  escala: number;
}

interface Tracador {
  ativo: boolean;
  linha: THREE.Mesh;
  vida: number;
}

interface OndaChoque {
  ativa: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vida: number;
  vidaMax: number;
}

const MAX_PARTICULAS = 72;
const MAX_TRACADORES = 12;
const MAX_ONDAS = 4;

const _vOrigem = new THREE.Vector3();
const _vDirBase = new THREE.Vector3();
const _vDirTiro = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vUpCam = new THREE.Vector3();
const _vAlvo = new THREE.Vector3();
const _vMeio = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _mat = new THREE.Matrix4();
const _escala = new THREE.Vector3();
const _corParticula = new THREE.Color();

export interface AlvoRaycastInimigo {
  id: number;
  centro: THREE.Vector3;
  meshAlvo: THREE.Object3D;
}

export interface AcertoTiro {
  inimigoId: number;
  pontoImpacto: THREE.Vector3;
  pontoFraco?: boolean;
}

export interface ResultadoTiro {
  atirou: boolean;
  acertos: AcertoTiro[];
  pontoImpacto: THREE.Vector3;
}

/**
 * Gerencia o arsenal tático completo de 6 armas (P-09, AR-04, SMG-08, SG-12, SR-20, MG-45),
 * troca fluida com animação, disparo multi-projétil (escopeta SG-12), dispersão por postura
 * e pool zero-GC de traçadores, faíscas e ondas de choque.
 */
export class ArmaPistola {
  readonly viewModel = new THREE.Group();
  private readonly arsenal: Arsenal3D;
  private idAtual: IdArma = 'ar04';
  private modeloAtual: ModeloArma3D;
  private configAtual: ConfigArma;

  private readonly raycaster = new THREE.Raycaster();
  private readonly particulasInst: THREE.InstancedMesh;
  private readonly particulas: Particula[] = [];
  private indiceParticula = 0;
  private readonly tracadores: Tracador[] = [];
  private readonly ondas: OndaChoque[] = [];
  private readonly geometrias: THREE.BufferGeometry[] = [];
  private readonly materiais: THREE.Material[] = [];

  private recargaTiro = 0;
  private recuo = 0;
  private flashTimer = 0;
  private tempoSway = 0;
  private tempoRespiracao = 0;
  private lagYaw = 0;
  private lagPitch = 0;
  private adsBlend = 0;
  private trocaTimer = 0;
  private pulsoCalorArma = 0;
  private flinchDano = 0;

  // Preferências ao vivo do viewmodel e efeitos
  private vmOffsetX = 0;
  private vmOffsetY = 0;
  private vmOffsetZ = 0;
  private vmEscala = 1.0;
  private vmLadoSinal = 1; // +1 direita, -1 esquerda
  private vmOscilacao = 1.0;
  private fatorParticulas = 1.0;

  constructor(camera: THREE.PerspectiveCamera, scene: THREE.Scene) {
    this.arsenal = construirArsenal3D();
    for (const m of Object.values(this.arsenal.modelos)) {
      this.viewModel.add(m.grupo);
    }

    // Inicia na AR-04 "Sentinela" para destacar o rifle tático de conceito logo de cara
    this.idAtual = 'ar04';
    this.modeloAtual = this.arsenal.modelos[this.idAtual];
    this.configAtual = obterConfigArma(this.idAtual);
    this.modeloAtual.grupo.visible = true;
    this.viewModel.position.copy(this.modeloAtual.hipOffset);
    camera.add(this.viewModel);

    const matParticula = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const matTracador = new THREE.MeshBasicMaterial({
      color: 0xff5a3c,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.materiais.push(matParticula, matTracador);

    // Pool de partículas de faísca com cor independente por instância
    const geoPart = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    this.geometrias.push(geoPart);
    this.particulasInst = new THREE.InstancedMesh(geoPart, matParticula, MAX_PARTICULAS);
    this.particulasInst.frustumCulled = false;
    _corParticula.setHex(0xff854d);
    for (let i = 0; i < MAX_PARTICULAS; i++) {
      this.particulas.push({
        ativa: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        vida: 0,
        vidaMax: 0.25,
        escala: 0,
      });
      _mat.makeScale(0, 0, 0);
      this.particulasInst.setMatrixAt(i, _mat);
      this.particulasInst.setColorAt(i, _corParticula);
    }
    if (this.particulasInst.instanceColor) {
      this.particulasInst.instanceColor.needsUpdate = true;
    }
    scene.add(this.particulasInst);

    // Pool ampliado de traçadores (comporta os 6 bagos da SG-12 simultâneos)
    const geoTrac = new THREE.CylinderGeometry(0.015, 0.015, 1, 4);
    this.geometrias.push(geoTrac);
    for (let i = 0; i < MAX_TRACADORES; i++) {
      const linha = new THREE.Mesh(geoTrac, matTracador);
      linha.visible = false;
      scene.add(linha);
      this.tracadores.push({ ativo: false, linha, vida: 0 });
    }

    // Pool de ondas de choque 3D para abates críticos com Calor
    const geoOnda = new THREE.RingGeometry(0.32, 0.56, 20);
    this.geometrias.push(geoOnda);
    for (let i = 0; i < MAX_ONDAS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffc83d,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      this.materiais.push(mat);
      const mesh = new THREE.Mesh(geoOnda, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.ondas.push({ ativa: false, mesh, mat, vida: 0, vidaMax: 0.38 });
    }
  }

  get armaId(): IdArma {
    return this.idAtual;
  }

  get config(): ConfigArma {
    return this.configAtual;
  }

  get lunetaAtiva(): boolean {
    return this.idAtual === 'sr20' && this.adsBlend > 0.72;
  }

  get progressoAds(): number {
    return this.adsBlend;
  }

  selecionarArma(id: IdArma): boolean {
    if (id === this.idAtual) return false;
    this.modeloAtual.flashMesh.visible = false;
    this.modeloAtual.flashLuz.intensity = 0;
    this.modeloAtual.grupo.visible = false;

    this.idAtual = id;
    this.modeloAtual = this.arsenal.modelos[id];
    this.configAtual = obterConfigArma(id);
    this.modeloAtual.grupo.visible = true;

    this.trocaTimer = 0.19;
    this.recargaTiro = Math.max(this.recargaTiro, 0.14);
    this.recuo = 0;
    this.flashTimer = 0;
    this.adsBlend = 0;
    return true;
  }

  acionarPulsoCalor(): void {
    this.pulsoCalorArma = 1;
  }

  acionarFlinchDano(): void {
    this.flinchDano = 1;
  }

  emitirOndaChoque(ponto: THREE.Vector3, corHex: number, camera: THREE.Camera): void {
    const o = this.ondas.find((x) => !x.ativa) ?? this.ondas[0];
    o.ativa = true;
    o.vidaMax = 0.36;
    o.vida = o.vidaMax;
    o.mat.color.setHex(corHex);
    o.mat.opacity = 0.92;
    o.mesh.position.copy(ponto);
    o.mesh.lookAt(camera.position);
    o.mesh.scale.setScalar(0.35);
    o.mesh.visible = true;
  }

  aplicarPreferencias(opts: {
    vmOffsetX: number;
    vmOffsetY: number;
    vmOffsetZ: number;
    vmEscala: number;
    vmLado: 'direita' | 'esquerda';
    vmOscilacao: number;
    fatorParticulas: number;
    feixesLaser: boolean;
  }): void {
    this.vmOffsetX = opts.vmOffsetX;
    this.vmOffsetY = opts.vmOffsetY;
    this.vmOffsetZ = opts.vmOffsetZ;
    this.vmEscala = opts.vmEscala;
    this.vmLadoSinal = opts.vmLado === 'esquerda' ? -1 : 1;
    this.vmOscilacao = opts.vmOscilacao;
    this.fatorParticulas = opts.fatorParticulas;
    for (const feixe of this.arsenal.feixesLaser) {
      feixe.visible = opts.feixesLaser;
    }
  }

  emitirFaiscas(ponto: THREE.Vector3, quantidade: number, corHex?: number): void {
    const qtdReal = Math.max(1, Math.round(quantidade * this.fatorParticulas));
    _corParticula.setHex(corHex ?? 0xff854d);
    for (let i = 0; i < qtdReal; i++) {
      const p = this.particulas[this.indiceParticula];
      this.particulasInst.setColorAt(this.indiceParticula, _corParticula);
      this.indiceParticula = (this.indiceParticula + 1) % MAX_PARTICULAS;
      p.ativa = true;
      p.pos.copy(ponto);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 5.2;
      p.vel.set(Math.cos(ang) * spd, 1.4 + Math.random() * 4.0, Math.sin(ang) * spd);
      p.vidaMax = 0.16 + Math.random() * 0.18;
      p.vida = p.vidaMax;
      p.escala = 0.65 + Math.random() * 0.85;
    }
    if (this.particulasInst.instanceColor) {
      this.particulasInst.instanceColor.needsUpdate = true;
    }
  }

  emitirTracadorExterno(inicio: THREE.Vector3, fim: THREE.Vector3): void {
    this.emitirTracador(inicio, fim);
  }

  private emitirTracador(inicio: THREE.Vector3, fim: THREE.Vector3): void {
    const t = this.tracadores.find((x) => !x.ativo) ?? this.tracadores[0];
    t.ativo = true;
    t.vida = this.idAtual === 'sr20' ? 0.11 : 0.065;
    const dist = inicio.distanceTo(fim);
    _vMeio.copy(inicio).add(fim).multiplyScalar(0.5);
    _vDirTiro.copy(fim).sub(inicio).normalize();
    _quat.setFromUnitVectors(_vUp, _vDirTiro);
    t.linha.position.copy(_vMeio);
    t.linha.quaternion.copy(_quat);
    const espessura = this.idAtual === 'sr20' ? 1.45 : this.idAtual === 'mg45' ? 1.25 : 1.0;
    t.linha.scale.set(espessura, Math.max(0.2, dist), espessura);
    t.linha.visible = true;
  }

  tentarAtirar(
    camera: THREE.PerspectiveCamera,
    inimigos: readonly AlvoRaycastInimigo[],
    paredes: readonly THREE.Object3D[],
    miraAssistida: boolean,
    mirandoAds = false,
  ): ResultadoTiro {
    if (this.recargaTiro > 0) {
      return { atirou: false, acertos: [], pontoImpacto: _vAlvo.set(0, 0, 0) };
    }

    const cfg = this.configAtual;
    this.recargaTiro = cfg.cadencia;
    this.recuo = 1;
    this.flashTimer = cfg.id === 'sg12' || cfg.id === 'sr20' ? 0.08 : 0.05;
    this.modeloAtual.flashMesh.rotation.z = Math.random() * Math.PI;
    this.modeloAtual.flashMesh.visible = !this.lunetaAtiva;
    this.modeloAtual.flashLuz.intensity = cfg.id === 'sg12' ? 9 : cfg.id === 'sr20' ? 7.5 : 5.5;

    camera.getWorldPosition(_vOrigem);
    camera.getWorldDirection(_vDirBase);
    _vRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _vUpCam.set(0, 1, 0).applyQuaternion(camera.quaternion);

    this.raycaster.far = cfg.alcance;
    const alvosInimigos = inimigos.map((i) => i.meshAlvo);
    const dispersao = mirandoAds ? cfg.dispersaoAdsRad : cfg.dispersaoQuadrilRad;
    const acertos: AcertoTiro[] = [];

    this.modeloAtual.bocaCano.getWorldPosition(_vMeio);
    const origemTracador = this.lunetaAtiva ? _vOrigem.clone().addScaledVector(_vUpCam, -0.14) : _vMeio.clone();

    for (let p = 0; p < cfg.projeteis; p++) {
      _vDirTiro.copy(_vDirBase);
      if (dispersao > 0) {
        const ang = Math.random() * Math.PI * 2;
        const raio = Math.sqrt(Math.random()) * dispersao;
        _vDirTiro.addScaledVector(_vRight, Math.cos(ang) * raio);
        _vDirTiro.addScaledVector(_vUpCam, Math.sin(ang) * raio);
        _vDirTiro.normalize();
      }

      this.raycaster.set(_vOrigem, _vDirTiro);
      const hitsInimigosRaw = this.raycaster.intersectObjects(alvosInimigos, true);
      const hitInimigoValido = hitsInimigosRaw.find((h) => !this.estaIgnoradoNoRaycast(h.object));
      const hitsParedes = this.raycaster.intersectObjects(paredes as THREE.Object3D[], false);

      let distParede: number = cfg.alcance;
      if (hitsParedes.length > 0) {
        distParede = hitsParedes[0].distance;
      }

      let idAcertado: number | null = null;
      let pontoFraco = false;
      if (hitInimigoValido && hitInimigoValido.distance <= distParede) {
        idAcertado = this.resolverInimigoId(hitInimigoValido.object);
        pontoFraco = this.ehPontoFraco(hitInimigoValido.object);
        _vAlvo.copy(hitInimigoValido.point);
      } else if (miraAssistida && inimigos.length > 0 && p === 0) {
        // Magnetismo suave apenas no projétil central (evita 6 bagos auto-travando de longe)
        let melhorAng: number =
          CONFIG.coneMiraAssistidaRad * cfg.multiplicadorConeAssist * (mirandoAds ? 1.18 : 1.0);
        let melhorAlvo: AlvoRaycastInimigo | null = null;
        for (const ini of inimigos) {
          const ang = anguloDentroConeMiraAssistida(
            _vOrigem.x,
            _vOrigem.y,
            _vOrigem.z,
            _vDirBase.x,
            _vDirBase.y,
            _vDirBase.z,
            ini.centro.x,
            ini.centro.y,
            ini.centro.z,
            melhorAng,
          );
          if (ang !== null && ang < melhorAng) {
            const d = _vOrigem.distanceTo(ini.centro);
            if (d <= cfg.alcance && d < distParede + 0.5) {
              melhorAng = ang;
              melhorAlvo = ini;
            }
          }
        }
        if (melhorAlvo) {
          idAcertado = melhorAlvo.id;
          _vAlvo.copy(melhorAlvo.centro);
        } else if (hitsParedes.length > 0) {
          _vAlvo.copy(hitsParedes[0].point);
        } else {
          _vAlvo.copy(_vOrigem).addScaledVector(_vDirTiro, cfg.alcance);
        }
      } else if (hitsParedes.length > 0) {
        _vAlvo.copy(hitsParedes[0].point);
      } else {
        _vAlvo.copy(_vOrigem).addScaledVector(_vDirTiro, cfg.alcance);
      }

      if (idAcertado !== null) {
        acertos.push({ inimigoId: idAcertado, pontoImpacto: _vAlvo.clone(), pontoFraco });
      }
      this.emitirTracador(origemTracador, _vAlvo);
      this.emitirFaiscas(
        _vAlvo,
        idAcertado !== null ? (cfg.id === 'sg12' ? 6 : 11) : 4,
        pontoFraco ? 0xffd045 : idAcertado !== null ? 0xffb14a : 0xff5a36,
      );
    }

    return { atirou: true, acertos, pontoImpacto: _vAlvo };
  }

  private estaIgnoradoNoRaycast(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur.userData.ignorarRaycast) return true;
      cur = cur.parent;
    }
    return false;
  }

  private ehPontoFraco(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur.userData.pontoFraco === true) return true;
      cur = cur.parent;
    }
    return false;
  }

  private resolverInimigoId(obj: THREE.Object3D): number | null {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (typeof cur.userData.inimigoId === 'number') {
        return cur.userData.inimigoId;
      }
      cur = cur.parent;
    }
    return null;
  }

  atualizar(
    dt: number,
    velJogador: number,
    deslizando: boolean,
    bonusCalor: number,
    deltaYaw = 0,
    deltaPitch = 0,
    mirandoAds = false,
  ): void {
    this.recargaTiro = Math.max(0, this.recargaTiro - dt);
    this.trocaTimer = Math.max(0, this.trocaTimer - dt);
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, mirandoAds && !deslizando ? 1 : 0, 18, dt);
    this.recuo = THREE.MathUtils.damp(this.recuo, 0, mirandoAds ? 22 : 17, dt);

    const mod = this.modeloAtual;
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      if (this.flashTimer <= 0) {
        mod.flashMesh.visible = false;
        mod.flashLuz.intensity = 0;
      }
    }

    // Esconde o viewmodel 3D somente quando a luneta cheia da SR-20 assume o enquadramento
    mod.grupo.visible = !(this.idAtual === 'sr20' && this.adsBlend > 0.72);

    this.pulsoCalorArma = Math.max(0, this.pulsoCalorArma - dt * 2.8);
    this.flinchDano = THREE.MathUtils.damp(this.flinchDano, 0, 12, dt);
    const nivel = bonusCalor / CONFIG.calorMaximo;
    mod.trilhoCalorMat.emissiveIntensity = 0.85 + nivel * 1.9 + this.pulsoCalorArma * 2.6;
    mod.trilhoCalorMat.emissive.setRGB(
      1.0,
      Math.min(1, 0.05 + nivel * 0.32 + this.pulsoCalorArma * 0.52),
      0.03 + this.pulsoCalorArma * 0.14,
    );

    this.lagYaw = THREE.MathUtils.clamp(this.lagYaw + deltaYaw * 0.32, -0.14, 0.14);
    this.lagPitch = THREE.MathUtils.clamp(this.lagPitch + deltaPitch * 0.28, -0.11, 0.11);
    this.lagYaw = THREE.MathUtils.damp(this.lagYaw, 0, 11, dt);
    this.lagPitch = THREE.MathUtils.damp(this.lagPitch, 0, 11, dt);

    const swayEscala = (1 - this.adsBlend * 0.74) * this.vmOscilacao;
    this.tempoSway += dt * (velJogador * 1.18 + 0.4);
    this.tempoRespiracao += dt;
    const movPeso = Math.min(1, velJogador / CONFIG.velocidadeAndar);
    const swayX = Math.cos(this.tempoSway) * movPeso * 0.016 * swayEscala;
    const swayY = Math.abs(Math.sin(this.tempoSway)) * movPeso * 0.014 * swayEscala;
    const respY = Math.sin(this.tempoRespiracao * 1.65 - 0.5) * 0.004 * (1 - movPeso * 0.7) * swayEscala;
    const tiltDeslize = deslizando ? 0.36 * this.vmLadoSinal : 0;

    // Animação ágil de saque/troca de arma
    const trocaDip = this.trocaTimer > 0 ? Math.sin((this.trocaTimer / 0.19) * Math.PI * 0.5) : 0;

    const hipX = (mod.hipOffset.x * this.vmLadoSinal) + this.vmOffsetX;
    const adsX = mod.adsOffset.x * this.vmLadoSinal;
    const hipY = mod.hipOffset.y + this.vmOffsetY;
    const adsY = mod.adsOffset.y;
    const hipZ = mod.hipOffset.z + this.vmOffsetZ;
    const adsZ = mod.adsOffset.z;

    const baseX = THREE.MathUtils.lerp(hipX, adsX, this.adsBlend);
    const baseY = THREE.MathUtils.lerp(hipY, adsY, this.adsBlend);
    const baseZ = THREE.MathUtils.lerp(hipZ, adsZ, this.adsBlend);
    const baseRotY = THREE.MathUtils.lerp(mod.hipRotY * this.vmLadoSinal, 0.0, this.adsBlend);

    const kickZ = this.idAtual === 'sg12' || this.idAtual === 'sr20' ? 0.095 : 0.062;
    const kickPitch = this.idAtual === 'sg12' || this.idAtual === 'sr20' ? 0.24 : 0.16;

    // Mantém escala uniforme positiva (evita inversão de backface culling no lado esquerdo)
    const escalaAtual = THREE.MathUtils.lerp(this.vmEscala, 1.0, this.adsBlend * 0.65);
    this.viewModel.scale.setScalar(escalaAtual);

    this.viewModel.position.set(
      baseX + swayX + this.lagYaw * 0.24 * swayEscala - this.flinchDano * 0.045 * this.vmLadoSinal,
      baseY + swayY + respY - this.lagPitch * 0.2 * swayEscala - this.recuo * 0.012 - this.flinchDano * 0.055 - trocaDip * 0.22,
      baseZ + this.recuo * (mirandoAds ? kickZ * 0.62 : kickZ) + trocaDip * 0.06,
    );
    this.viewModel.rotation.set(
      this.recuo * (mirandoAds ? kickPitch * 0.45 : kickPitch) +
        this.lagPitch * 0.65 * swayEscala -
        this.flinchDano * 0.24 -
        trocaDip * 0.42,
      baseRotY + this.lagYaw * 0.85 * swayEscala,
      tiltDeslize + this.lagYaw * 0.45 * swayEscala + swayX * 1.4 + this.flinchDano * 0.28 * this.vmLadoSinal,
    );
    mod.ferrolho.position.z = mod.ferrolhoRestZ + this.recuo * mod.ferrolhoCursoZ;

    for (const t of this.tracadores) {
      if (!t.ativo) continue;
      t.vida -= dt;
      if (t.vida <= 0) {
        t.ativo = false;
        t.linha.visible = false;
      }
    }

    for (const o of this.ondas) {
      if (!o.ativa) continue;
      o.vida -= dt;
      if (o.vida <= 0) {
        o.ativa = false;
        o.mesh.visible = false;
        continue;
      }
      const prog = 1 - o.vida / o.vidaMax;
      o.mesh.scale.setScalar(0.35 + prog * 4.4);
      o.mat.opacity = (1 - prog) * 0.9;
    }

    let atualizou = false;
    for (let i = 0; i < MAX_PARTICULAS; i++) {
      const p = this.particulas[i];
      if (!p.ativa) continue;
      atualizou = true;
      p.vida -= dt;
      if (p.vida <= 0) {
        p.ativa = false;
        _mat.makeScale(0, 0, 0);
        this.particulasInst.setMatrixAt(i, _mat);
        continue;
      }
      p.vel.y -= 13.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const frac = p.vida / p.vidaMax;
      const s = p.escala * frac;
      _escala.set(s, s, s);
      _quat.identity();
      _mat.compose(p.pos, _quat, _escala);
      this.particulasInst.setMatrixAt(i, _mat);
    }
    if (atualizou) {
      this.particulasInst.instanceMatrix.needsUpdate = true;
    }
  }

  resetar(idInicial?: IdArma): void {
    if (idInicial) {
      this.idAtual = idInicial;
      this.modeloAtual = this.arsenal.modelos[idInicial];
      this.configAtual = obterConfigArma(idInicial);
    }
    this.recargaTiro = 0;
    this.recuo = 0;
    this.flashTimer = 0;
    this.pulsoCalorArma = 0;
    this.flinchDano = 0;
    this.lagYaw = 0;
    this.lagPitch = 0;
    this.adsBlend = 0;
    this.trocaTimer = 0;
    for (const m of Object.values(this.arsenal.modelos)) {
      m.flashMesh.visible = false;
      m.flashLuz.intensity = 0;
      m.grupo.visible = m.id === this.idAtual;
    }
    for (const t of this.tracadores) {
      t.ativo = false;
      t.linha.visible = false;
    }
    for (const o of this.ondas) {
      o.ativa = false;
      o.mesh.visible = false;
    }
    for (let i = 0; i < MAX_PARTICULAS; i++) {
      this.particulas[i].ativa = false;
      _mat.makeScale(0, 0, 0);
      this.particulasInst.setMatrixAt(i, _mat);
    }
    this.particulasInst.instanceMatrix.needsUpdate = true;
  }

  descartar(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    camera.remove(this.viewModel);
    scene.remove(this.particulasInst);
    this.tracadores.forEach((t) => scene.remove(t.linha));
    this.ondas.forEach((o) => scene.remove(o.mesh));
    this.arsenal.descartar();
    this.geometrias.forEach((g) => g.dispose());
    this.materiais.forEach((m) => m.dispose());
  }
}
