import type { IdArma } from './regras';

/**
 * Síntese de áudio 100% procedural (Web Audio API).
 * Zero dependências externas e zero risco de 404.
 */
export class AudioTorre {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private _mutado = false;
  private _volumeMestre = 1.0;

  get mutado(): boolean {
    return this._mutado;
  }

  get volumeMestre(): number {
    return this._volumeMestre;
  }

  private get saida(): AudioNode {
    return this.masterGain ?? this.ctx!.destination;
  }

  definirVolumeMestre(valor: number): void {
    this._volumeMestre = Math.max(0, Math.min(1, valor));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this._mutado ? 0 : this._volumeMestre, this.ctx.currentTime);
    }
  }

  definirMutado(valor: boolean): void {
    this._mutado = valor;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this._mutado ? 0 : this._volumeMestre, this.ctx.currentTime);
    }
  }

  alternarMudo(): boolean {
    this.definirMutado(!this._mutado);
    return this._mutado;
  }

  desbloquear(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._mutado ? 0 : this._volumeMestre;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.criarRuido(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private criarRuido(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  tocarTiro(bonusCalor: number, armaId: IdArma = 'p09'): void {
    if (this._mutado || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const calorShift = 1 + bonusCalor * 0.55;
    const jitter = 0.94 + Math.random() * 0.12;

    const perfis: Record<
      IdArma,
      { f0: number; f1: number; dur: number; ganho: number; ruidoFreq: number; q: number; ruidoDur: number; ruidoGanho: number; tipoRuido: BiquadFilterType }
    > = {
      p09: { f0: 220, f1: 52, dur: 0.085, ganho: 0.18, ruidoFreq: 1400, q: 1.1, ruidoDur: 0.07, ruidoGanho: 0.16, tipoRuido: 'bandpass' },
      ar04: { f0: 195, f1: 48, dur: 0.09, ganho: 0.19, ruidoFreq: 1650, q: 1.2, ruidoDur: 0.075, ruidoGanho: 0.17, tipoRuido: 'bandpass' },
      smg08: { f0: 290, f1: 72, dur: 0.06, ganho: 0.13, ruidoFreq: 2100, q: 1.4, ruidoDur: 0.048, ruidoGanho: 0.12, tipoRuido: 'bandpass' },
      sg12: { f0: 122, f1: 28, dur: 0.21, ganho: 0.28, ruidoFreq: 860, q: 0.8, ruidoDur: 0.22, ruidoGanho: 0.28, tipoRuido: 'lowpass' },
      sr20: { f0: 265, f1: 32, dur: 0.22, ganho: 0.26, ruidoFreq: 1250, q: 0.7, ruidoDur: 0.2, ruidoGanho: 0.25, tipoRuido: 'bandpass' },
      mg45: { f0: 158, f1: 42, dur: 0.11, ganho: 0.21, ruidoFreq: 1050, q: 1.0, ruidoDur: 0.09, ruidoGanho: 0.19, tipoRuido: 'bandpass' },
    };
    const p = perfis[armaId];

    // Estalo metálico grave
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = armaId === 'sg12' ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(p.f0 * calorShift * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);
    oscGain.gain.setValueAtTime(p.ganho, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + p.dur + 0.015);
    osc.connect(oscGain).connect(this.saida);
    osc.start(t);
    osc.stop(t + p.dur + 0.02);

    // Transiente seco de disparo
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = p.tipoRuido;
    filter.frequency.setValueAtTime(p.ruidoFreq * calorShift, t);
    if (armaId === 'sg12') {
      filter.frequency.exponentialRampToValueAtTime(140, t + p.ruidoDur);
    }
    filter.Q.value = p.q;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(p.ruidoGanho, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + p.ruidoDur);
    src.connect(filter).connect(nGain).connect(this.saida);
    src.start(t);
    src.stop(t + p.ruidoDur + 0.01);
  }

  tocarTrocaArma(): void {
    if (this._mutado || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.055);
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain).connect(this.saida);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  tocarAcerto(critico: boolean): void {
    if (this._mutado || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(critico ? 1120 : 840, t);
    osc.frequency.exponentialRampToValueAtTime(critico ? 580 : 420, t + 0.05);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(gain).connect(this.saida);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  tocarAbate(subiuCalor: boolean): void {
    if (this._mutado || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Estouro industrial
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + 0.22);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.22, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    src.connect(filter).connect(nGain).connect(this.saida);
    src.start(t);
    src.stop(t + 0.25);

    if (subiuCalor) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(380, t + 0.02);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.14);
      gain.gain.setValueAtTime(0.08, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain).connect(this.saida);
      osc.start(t + 0.02);
      osc.stop(t + 0.17);
    }
  }

  tocarDeslize(): void {
    if (this._mutado || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.exponentialRampToValueAtTime(1350, t + 0.12);
    filter.frequency.exponentialRampToValueAtTime(280, t + 0.28);
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    src.connect(filter).connect(gain).connect(this.saida);
    src.start(t);
    src.stop(t + 0.32);
  }

  tocarAvisoAtaque(): void {
    if (this._mutado || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(560, t + 0.38);
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(gain).connect(this.saida);
    osc.start(t);
    osc.stop(t + 0.43);
  }

  tocarDanoJogador(): void {
    if (this._mutado || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.22);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain).connect(this.saida);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  tocarQuedaCalor(): void {
    if (this._mutado || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.14);
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain).connect(this.saida);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  tocarResultado(vitoria: boolean): void {
    if (this._mutado || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notas = vitoria ? [330, 440, 554.37, 659.25] : [220, 196, 164.81, 130.81];
    notas.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = t + idx * 0.095;
      osc.type = vitoria ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain).connect(this.saida);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  descartar(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
    this.noiseBuffer = null;
  }
}
