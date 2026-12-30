import * as THREE from 'three';
import {
  CONFIG,
  CaixaAABB,
  OBSTACULOS_SALA,
  aplicarDanoJogador,
  calcularPassoProcedural,
  resolverColisaoCirculoArena,
} from './regras';
import { calcularFovAdsAjustado } from './configuracoes';

export interface EntradaMovimento {
  moverX: number; // -1 esquerda, +1 direita
  moverY: number; // -1 trás, +1 frente
  deltaYaw: number;
  deltaPitch: number;
  mirandoAds?: boolean;
  fovAds?: number;
  fovBase?: number;
  fovDinamico?: boolean;
  fovAdsZoom?: number;
  balancoCamera?: number;
  tremorCamera?: number;
  deslizar: boolean;
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export class Jogador {
  readonly pos = new THREE.Vector3(0, CONFIG.alturaOlhos, 11.2);
  readonly vel = new THREE.Vector3();
  yaw = 0; // Olha para -Z (elevador iluminado ao fundo)
  pitch = 0;

  vida: number = CONFIG.vidaMaxima;
  danoRecebidoTotal = 0;

  private alturaOlhosAtual: number = CONFIG.alturaOlhos;
  private deslizeTimer = 0;
  private deslizeRecarga = 0;
  private readonly deslizeDir = new THREE.Vector2(0, -1);
  private invencivelTimer = 0;
  private bobDistancia = 0;
  private tempoRespiracao = 0;
  private rollAtual = 0;
  private tavaDeslizando = false;
  private settleAltura = 0;
  private trauma = 0;
  private flashDano = 0;
  private fovKick = 0;
  private recoilDanoPitch = 0;
  private recoilTiroPitch = 0;

  get deslizando(): boolean {
    return this.deslizeTimer > 0;
  }

  get recargaDeslizeFracao(): number {
    return Math.min(1, this.deslizeRecarga / CONFIG.recargaDeslize);
  }

  get velocidadeHorizontal(): number {
    return Math.hypot(this.vel.x, this.vel.z);
  }

  get emMovimentoParaCalor(): boolean {
    return this.deslizando || this.velocidadeHorizontal >= CONFIG.limiarMovimentoCalor;
  }

  get intensidadeFlashDano(): number {
    return this.flashDano;
  }

  resetar(): void {
    this.pos.set(0, CONFIG.alturaOlhos, 11.2);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.vida = CONFIG.vidaMaxima;
    this.danoRecebidoTotal = 0;
    this.alturaOlhosAtual = CONFIG.alturaOlhos;
    this.deslizeTimer = 0;
    this.deslizeRecarga = 0;
    this.invencivelTimer = 0;
    this.bobDistancia = 0;
    this.tempoRespiracao = 0;
    this.rollAtual = 0;
    this.tavaDeslizando = false;
    this.settleAltura = 0;
    this.trauma = 0;
    this.flashDano = 0;
    this.fovKick = 0;
    this.recoilDanoPitch = 0;
    this.recoilTiroPitch = 0;
  }

  adicionarTrauma(valor: number): void {
    this.trauma = Math.min(1, this.trauma + valor);
  }

  aplicarRecuoPitch(rad: number): void {
    this.recoilTiroPitch = Math.min(0.085, this.recoilTiroPitch + rad);
  }

  aplicarKickCalor(): void {
    this.fovKick = Math.max(this.fovKick, 4.2);
    this.adicionarTrauma(0.32);
  }

  receberDano(dano: number): boolean {
    if (this.invencivelTimer > 0 || this.vida <= 0) return false;
    this.vida = aplicarDanoJogador(this.vida, dano);
    this.danoRecebidoTotal += dano;
    this.invencivelTimer = CONFIG.invencibilidadeAposDano;
    this.flashDano = 1;
    this.fovKick = Math.max(this.fovKick, 5.8);
    this.recoilDanoPitch = 0.085;
    this.adicionarTrauma(0.72);
    return true;
  }

  curar(quantidade: number): void {
    this.vida = Math.min(CONFIG.vidaMaxima, this.vida + Math.max(0, quantidade));
  }

  atualizar(
    dt: number,
    entrada: EntradaMovimento,
    camera: THREE.PerspectiveCamera,
    obstaculosExtras?: readonly CaixaAABB[],
  ): { iniciouDeslize: boolean } {
    this.invencivelTimer = Math.max(0, this.invencivelTimer - dt);
    this.deslizeRecarga = Math.max(0, this.deslizeRecarga - dt);
    this.flashDano = Math.max(0, this.flashDano - dt * 2.3);
    this.trauma = Math.max(0, this.trauma - dt * 1.85);
    this.fovKick = THREE.MathUtils.damp(this.fovKick, 0, 10, dt);
    this.recoilDanoPitch = THREE.MathUtils.damp(this.recoilDanoPitch, 0, 11, dt);
    this.recoilTiroPitch = THREE.MathUtils.damp(this.recoilTiroPitch, 0, 14, dt);

    // Rotação da câmera (yaw livre, pitch limitado)
    this.yaw -= entrada.deltaYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch - entrada.deltaPitch, -1.05, 1.05);

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    // Frente no sistema right-handed quando yaw = 0 é (0, 0, -1)
    const frenteX = -sinY;
    const frenteZ = -cosY;
    const dirX = cosY;
    const dirZ = -sinY;

    let desejaX = frenteX * entrada.moverY + dirX * entrada.moverX;
    let desejaZ = frenteZ * entrada.moverY + dirZ * entrada.moverX;
    const mag = Math.hypot(desejaX, desejaZ);
    if (mag > 1) {
      desejaX /= mag;
      desejaZ /= mag;
    }

    let iniciouDeslize = false;
    if (entrada.deslizar && this.deslizeRecarga <= 0 && !this.deslizando) {
      iniciouDeslize = true;
      this.deslizeTimer = CONFIG.duracaoDeslize;
      this.deslizeRecarga = CONFIG.recargaDeslize;
      if (mag > 0.15) {
        this.deslizeDir.set(desejaX, desejaZ).normalize();
      } else {
        this.deslizeDir.set(frenteX, frenteZ).normalize();
      }
      this.adicionarTrauma(0.18);
    }

    if (this.deslizando) {
      this.deslizeTimer = Math.max(0, this.deslizeTimer - dt);
      const t = this.deslizeTimer / CONFIG.duracaoDeslize;
      const velAtual = THREE.MathUtils.lerp(CONFIG.velocidadeAndar * 0.92, CONFIG.velocidadeDeslize, t);
      this.vel.x = this.deslizeDir.x * velAtual;
      this.vel.z = this.deslizeDir.y * velAtual;
    } else {
      const alvoVx = desejaX * CONFIG.velocidadeAndar;
      const alvoVz = desejaZ * CONFIG.velocidadeAndar;
      const taxa = mag > 0.05 ? CONFIG.aceleracao : CONFIG.desaceleracao;
      const blend = 1 - Math.exp(-taxa * dt * 0.25);
      this.vel.x = THREE.MathUtils.lerp(this.vel.x, alvoVx, blend);
      this.vel.z = THREE.MathUtils.lerp(this.vel.z, alvoVz, blend);
      if (mag <= 0.05 && this.velocidadeHorizontal < 0.08) {
        this.vel.x = 0;
        this.vel.z = 0;
      }
    }

    const proxX = this.pos.x + this.vel.x * dt;
    const proxZ = this.pos.z + this.vel.z * dt;
    const obstaculos =
      obstaculosExtras && obstaculosExtras.length > 0
        ? [...OBSTACULOS_SALA, ...obstaculosExtras]
        : OBSTACULOS_SALA;
    const resolvido = resolverColisaoCirculoArena(proxX, proxZ, CONFIG.raioJogador, obstaculos);
    this.pos.x = resolvido.x;
    this.pos.z = resolvido.z;

    // Detecta saída do deslize para um leve "settle" elástico ao levantar
    if (this.tavaDeslizando && !this.deslizando) {
      this.settleAltura = 0.085;
    }
    this.tavaDeslizando = this.deslizando;
    this.settleAltura = THREE.MathUtils.damp(this.settleAltura, 0, 10, dt);

    // Locomoção procedural em figura-8 sincronizada à distância + respiração parada
    const passo = this.velocidadeHorizontal * dt;
    if (!this.deslizando) {
      this.bobDistancia += passo * 2.18;
    }
    this.tempoRespiracao += dt;
    const gait = calcularPassoProcedural(
      this.bobDistancia,
      this.deslizando ? 0 : this.velocidadeHorizontal,
      CONFIG.velocidadeAndar,
    );
    const paradoPeso = 1 - Math.min(1, this.velocidadeHorizontal / 1.5);
    const respiracaoY = Math.sin(this.tempoRespiracao * 1.65) * 0.014 * paradoPeso;
    const respiracaoPitch = Math.cos(this.tempoRespiracao * 1.65) * 0.004 * paradoPeso;

    const balancoMult = entrada.balancoCamera ?? 1.0;
    const tremorMult = entrada.tremorCamera ?? 1.0;
    const adsFator = (entrada.mirandoAds && !this.deslizando ? 0.4 : 1.0) * balancoMult;
    const bobY = (gait.bobY * 0.068 + respiracaoY) * adsFator + this.settleAltura * Math.sin(this.tempoRespiracao * 18) * 0.25 * balancoMult;
    const bobX = gait.balancoX * 0.042 * adsFator;

    const alturaAlvo = this.deslizando ? CONFIG.alturaOlhosDeslize : CONFIG.alturaOlhos;
    this.alturaOlhosAtual = THREE.MathUtils.damp(this.alturaOlhosAtual, alturaAlvo, 15, dt);
    this.pos.y = this.alturaOlhosAtual + bobY;

    // Shake quadrático + banking lateral suave em strafe, deslize e curvas rápidas
    const shake = this.trauma * this.trauma * tremorMult;
    const shakeAds = entrada.mirandoAds && !this.deslizando ? 0.4 : 1.0;
    const sYaw = (Math.random() * 2 - 1) * shake * 0.038 * shakeAds;
    const sPitch = (Math.random() * 2 - 1) * shake * 0.034 * shakeAds;
    const rollGiro = THREE.MathUtils.clamp(entrada.deltaYaw * 0.65, -0.04, 0.04);
    const rollAlvo = this.deslizando
      ? -0.068 * (entrada.moverX >= 0 ? 1 : -1) * Math.max(0.25, balancoMult)
      : (-entrada.moverX * 0.028 + rollGiro + gait.balancoX * 0.008) * adsFator;
    this.rollAtual = THREE.MathUtils.damp(this.rollAtual, rollAlvo, 12, dt);

    camera.position.set(
      this.pos.x + dirX * bobX,
      this.pos.y,
      this.pos.z + dirZ * bobX,
    );
    _euler.set(
      this.pitch + sPitch + (this.recoilDanoPitch + this.recoilTiroPitch) * Math.max(0.2, tremorMult) + respiracaoPitch * adsFator,
      this.yaw + sYaw,
      this.rollAtual,
      'YXZ',
    );
    camera.quaternion.setFromEuler(_euler);

    // FOV configurável (base + dinâmico ao deslizar, mirar em ADS, receber dano ou crítico de Calor)
    const fovBaseCfg = entrada.fovBase ?? 74;
    const fovDinamico = entrada.fovDinamico ?? true;
    const fovAdsArma = entrada.fovAds ?? 50;
    const fovAdsAlvo = calcularFovAdsAjustado(fovBaseCfg, fovAdsArma, entrada.fovAdsZoom ?? 1.0);
    const fovDeslize = fovDinamico ? Math.min(115, fovBaseCfg + 8) : fovBaseCfg;
    const fovBase = this.deslizando ? fovDeslize : entrada.mirandoAds ? fovAdsAlvo : fovBaseCfg;
    const fovAlvo = fovBase + (fovDinamico ? this.fovKick * tremorMult : 0);
    if (Math.abs(camera.fov - fovAlvo) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, fovAlvo, 13, dt);
      camera.updateProjectionMatrix();
    }

    return { iniciouDeslize };
  }
}
