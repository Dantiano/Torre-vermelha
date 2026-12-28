import {
  CONFIG,
  EstadoCalor,
  atualizarCalor,
  calcularDanoPistola,
  criarEstadoCalor,
  registrarAbateCalor,
} from './regras';

/**
 * Controlador de runtime do sistema de Calor.
 * Encapsula o estado puro e expõe sinais de feedback para HUD, arma e áudio.
 */
export class SistemaCalor {
  private estado: EstadoCalor = criarEstadoCalor();
  private pulsoSubida = 0;
  private pulsoQueda = 0;

  resetar(): void {
    this.estado = criarEstadoCalor();
    this.pulsoSubida = 0;
    this.pulsoQueda = 0;
  }

  get bonus(): number {
    return this.estado.bonus;
  }

  get bonusPercentual(): number {
    return Math.round(this.estado.bonus * 100);
  }

  get bonusMaximoPercentual(): number {
    return Math.round(this.estado.bonusMaximo * 100);
  }

  get niveisAtivos(): number {
    return Math.round(this.estado.bonus / CONFIG.calorPasso);
  }

  get progressoDecaimento(): number {
    if (this.estado.bonus <= 0 || this.estado.congelado) return 0;
    return Math.min(1, this.estado.tempoParado / CONFIG.calorTempoDecaimento);
  }

  get congelado(): boolean {
    return this.estado.congelado;
  }

  get danoAtual(): number {
    return calcularDanoPistola(this.estado.bonus);
  }

  get flashSubida(): number {
    return this.pulsoSubida;
  }

  get flashQueda(): number {
    return this.pulsoQueda;
  }

  registrarAbate(emMovimento: boolean): boolean {
    const antes = this.estado.bonus;
    this.estado = registrarAbateCalor(this.estado, emMovimento);
    const subiu = this.estado.bonus > antes;
    if (subiu) {
      this.pulsoSubida = 1;
    }
    return subiu;
  }

  atualizar(dt: number, emMovimento: boolean): boolean {
    const res = atualizarCalor(this.estado, dt, emMovimento);
    this.estado = res.estado;
    if (res.caiuNivel) {
      this.pulsoQueda = 1;
    }
    this.pulsoSubida = Math.max(0, this.pulsoSubida - dt * 2.4);
    this.pulsoQueda = Math.max(0, this.pulsoQueda - dt * 2.4);
    return res.caiuNivel;
  }
}
