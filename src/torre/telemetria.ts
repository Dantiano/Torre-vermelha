import { ConfiguracoesJogo } from './configuracoes';

export interface EstatisticasFrames {
  amostras: number;
  tempoAtivoSeg: number;
  fpsMedio: number;
  fpsP1: number;
  fpsP5: number;
  frameMedioMs: number;
  frameP50Ms: number;
  frameP95Ms: number;
  frameP99Ms: number;
  frameMaxMs: number;
  engasgos25ms: number;
  engasgos33ms: number;
  engasgos50ms: number;
  engasgos100ms: number;
}

export interface InfoDispositivoLog {
  dataHoraIso: string;
  userAgent: string;
  plataforma: string;
  telaCss: string;
  viewportCss: string;
  devicePixelRatio: number;
  pixelRatioEfetivo: number;
  orientacao: string;
  toqueSuportado: boolean;
  maxTouchPoints: number;
  nucleosCpu: number | null;
  memoriaGb: number | null;
  gpuRenderer: string;
  webgl2Ativo: boolean;
  isSoftwareGl: boolean;
  maxAnisotropia: number;
  sombrasAtivas: boolean;
}

export interface StatsToqueLog {
  movimentosMira: number;
  toquesDisparo: number;
  toquesAds: number;
  toquesDeslize: number;
  toquesAnalogico: number;
  dragMaxPx: number;
  somaDragPx: number;
  cancelamentos: number;
}

export interface StatsGamepadLog {
  detectado: boolean;
  conectadoAgora: boolean;
  idControle: string;
  mapeamento: string;
  qtdEixos: number;
  qtdBotoes: number;
  leiturasComControle: number;
  ruidoParadoMax: number;
  picoDeflexao: number;
  botoesAcionados: number;
}

export interface ResumoAndarLog {
  andarId: string;
  nome: string;
  inicios: number;
  conclusoes: number;
  derrotas: number;
  abates: number;
  danoRecebido: number;
  chefeAcertosPontoFraco: number;
  chefeAcertosBlindado: number;
  frames: number[];
}

export interface SnapshotEstadoLog {
  estado: string;
  andarId: string;
  andarNome: string;
  vida: number;
  abates: number;
  abatesMeta: number;
  inimigosAtivos: number;
  calorPercentual: number;
  armaId: string;
  chefeVida: number | null;
  chefeFase: string | null;
  tempoPartidaSeg: number;
}

export interface DadosRelatorioLog {
  dispositivo: InfoDispositivoLog;
  estadoAtual: SnapshotEstadoLog;
  config: ConfiguracoesJogo;
  framesGeral: EstatisticasFrames;
  andares: ResumoAndarLog[];
  toque: StatsToqueLog;
  gamepad: StatsGamepadLog;
  eventos: string[];
  erros: string[];
}

function percentilOrdenado(ordenado: readonly number[], p: number): number {
  if (ordenado.length === 0) return 0;
  const idx = Math.min(ordenado.length - 1, Math.max(0, Math.floor((ordenado.length - 1) * p)));
  return ordenado[idx];
}

function arred(valor: number, casas = 1): number {
  const f = 10 ** casas;
  return Math.round(valor * f) / f;
}

export function calcularEstatisticasFrames(frameTimesMs: readonly number[]): EstatisticasFrames {
  if (frameTimesMs.length === 0) {
    return {
      amostras: 0,
      tempoAtivoSeg: 0,
      fpsMedio: 0,
      fpsP1: 0,
      fpsP5: 0,
      frameMedioMs: 0,
      frameP50Ms: 0,
      frameP95Ms: 0,
      frameP99Ms: 0,
      frameMaxMs: 0,
      engasgos25ms: 0,
      engasgos33ms: 0,
      engasgos50ms: 0,
      engasgos100ms: 0,
    };
  }

  let soma = 0;
  let max = 0;
  let eng25 = 0;
  let eng33 = 0;
  let eng50 = 0;
  let eng100 = 0;
  const limpos: number[] = [];

  for (let i = 0; i < frameTimesMs.length; i++) {
    const ms = frameTimesMs[i];
    if (!Number.isFinite(ms) || ms <= 0) continue;
    const clamped = Math.min(ms, 2000);
    limpos.push(clamped);
    soma += clamped;
    if (clamped > max) max = clamped;
    if (clamped > 25) eng25++;
    if (clamped > 33.4) eng33++;
    if (clamped > 50) eng50++;
    if (clamped > 100) eng100++;
  }

  if (limpos.length === 0) {
    return calcularEstatisticasFrames([]);
  }

  const ordenado = limpos.sort((a, b) => a - b);
  const media = soma / ordenado.length;
  const p50 = percentilOrdenado(ordenado, 0.5);
  const p95 = percentilOrdenado(ordenado, 0.95);
  const p99 = percentilOrdenado(ordenado, 0.99);

  return {
    amostras: ordenado.length,
    tempoAtivoSeg: arred(soma / 1000, 1),
    fpsMedio: media > 0 ? Math.round(1000 / media) : 0,
    fpsP1: p99 > 0 ? Math.round(1000 / p99) : 0,
    fpsP5: p95 > 0 ? Math.round(1000 / p95) : 0,
    frameMedioMs: arred(media, 1),
    frameP50Ms: arred(p50, 1),
    frameP95Ms: arred(p95, 1),
    frameP99Ms: arred(p99, 1),
    frameMaxMs: arred(max, 1),
    engasgos25ms: eng25,
    engasgos33ms: eng33,
    engasgos50ms: eng50,
    engasgos100ms: eng100,
  };
}

export function gerarNomeArquivoLog(agora: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = agora.getFullYear();
  const m = pad(agora.getMonth() + 1);
  const d = pad(agora.getDate());
  const h = pad(agora.getHours());
  const min = pad(agora.getMinutes());
  const s = pad(agora.getSeconds());
  return `torre-vermelha-log-${y}-${m}-${d}-${h}${min}${s}.txt`;
}

export function formatarRelatorioLogTxt(dados: DadosRelatorioLog): string {
  const { dispositivo: d, estadoAtual: e, config: c, framesGeral: f, toque: t, gamepad: g } = dados;
  const linhas: string[] = [];

  const avaliacaoFps =
    f.amostras < 20
      ? '[POUCOS DADOS] Jogue alguns segundos para medir o desempenho real.'
      : d.isSoftwareGl
        ? '[SOFTWARE GL] Rodando em renderização por CPU (não representa o celular/GPU).'
        : f.fpsMedio >= 55 && f.fpsP1 >= 40
          ? '[OK] Estável próximo de 60 FPS.'
          : f.fpsMedio >= 40
            ? '[ATENÇÃO] Abaixo de 60 FPS constantes ou com quedas em picos.'
            : '[CRÍTICO] FPS baixo; recomenda-se reduzir escala/sombras/partículas.';

  const dragMedio = t.movimentosMira > 0 ? arred(t.somaDragPx / t.movimentosMira, 1) : 0;

  linhas.push('============================================================');
  linhas.push('TORRE VERMELHA — RELATÓRIO DE DIAGNÓSTICO (.TXT)');
  linhas.push('============================================================');
  linhas.push(`Data/Hora: ${d.dataHoraIso}`);
  linhas.push(`Resumo rápido: ${avaliacaoFps}`);
  linhas.push('');

  linhas.push('[1] DISPOSITIVO E MOTOR GRÁFICO');
  linhas.push(`Plataforma / UA: ${d.plataforma} | ${d.userAgent}`);
  linhas.push(`Tela CSS: ${d.telaCss} | Viewport CSS: ${d.viewportCss} | Orientação: ${d.orientacao}`);
  linhas.push(`DPR tela: ${d.devicePixelRatio} | DPR efetivo WebGL: ${d.pixelRatioEfetivo}`);
  linhas.push(`Toque: ${d.toqueSuportado ? 'Sim' : 'Não'} (maxTouchPoints: ${d.maxTouchPoints})`);
  linhas.push(`CPU (threads): ${d.nucleosCpu ?? 'n/d'} | Memória aprox.: ${d.memoriaGb !== null ? `${d.memoriaGb} GB` : 'n/d'}`);
  linhas.push(`WebGL2: ${d.webgl2Ativo ? 'Sim' : 'Não'} | Software GL: ${d.isSoftwareGl ? 'Sim' : 'Não'}`);
  linhas.push(`GPU Renderer: ${d.gpuRenderer}`);
  linhas.push(`Anisotropia máx.: ${d.maxAnisotropia} | Sombras ativas: ${d.sombrasAtivas ? 'Sim' : 'Não'}`);
  linhas.push('');

  linhas.push('[2] ESTADO ATUAL DA SESSÃO');
  linhas.push(`Estado: ${e.estado} | Andar: ${e.andarId} (${e.andarNome})`);
  linhas.push(`Vida: ${e.vida} | Abates: ${e.abates}/${e.abatesMeta} | Inimigos ativos: ${e.inimigosAtivos}`);
  linhas.push(`Calor: +${e.calorPercentual}% | Arma: ${e.armaId} | Tempo partida: ${arred(e.tempoPartidaSeg, 1)} s`);
  if (e.chefeVida !== null) {
    linhas.push(`Chefe 5: Vida ${e.chefeVida} | Fase: ${e.chefeFase ?? 'n/d'}`);
  }
  linhas.push('');

  linhas.push('[3] DESEMPENHO (SOMENTE FRAMES EM PARTIDA)');
  linhas.push(`Amostras: ${f.amostras} | Tempo medido: ${f.tempoAtivoSeg} s`);
  linhas.push(`FPS médio: ${f.fpsMedio} | FPS P5% (baixo): ${f.fpsP5} | FPS P1% (piores 1%): ${f.fpsP1}`);
  linhas.push(
    `Frame time (ms) — médio: ${f.frameMedioMs} | P50: ${f.frameP50Ms} | P95: ${f.frameP95Ms} | P99: ${f.frameP99Ms} | máx: ${f.frameMaxMs}`,
  );
  linhas.push(
    `Engasgos — >25ms: ${f.engasgos25ms} | >33.4ms (<30fps): ${f.engasgos33ms} | >50ms: ${f.engasgos50ms} | >100ms: ${f.engasgos100ms}`,
  );
  linhas.push('');

  linhas.push('[4] DESEMPENHO E COMBATE POR ANDAR');
  if (dados.andares.length === 0) {
    linhas.push('Nenhum andar jogado nesta sessão ainda.');
  } else {
    for (const a of dados.andares) {
      const st = calcularEstatisticasFrames(a.frames);
      const extraChefe =
        a.chefeAcertosPontoFraco > 0 || a.chefeAcertosBlindado > 0
          ? ` | Pontos fracos: ${a.chefeAcertosPontoFraco} | Blindado: ${a.chefeAcertosBlindado}`
          : '';
      linhas.push(
        `- ${a.andarId} (${a.nome}): FPS médio ${st.fpsMedio} (P1% ${st.fpsP1}, máx ${st.frameMaxMs}ms, ${st.amostras} frames) | Inícios: ${a.inicios} | Limpos: ${a.conclusoes} | Derrotas: ${a.derrotas} | Abates: ${a.abates} | Dano sofrido: ${a.danoRecebido}${extraChefe}`,
      );
    }
  }
  linhas.push('');

  linhas.push('[5] CONTROLES DE TOQUE');
  linhas.push(`Movimentos de mira (drag): ${t.movimentosMira} | Drag médio: ${dragMedio} px | Drag máx.: ${arred(t.dragMaxPx, 1)} px`);
  linhas.push(
    `Entradas — Analógico: ${t.toquesAnalogico} | Disparo: ${t.toquesDisparo} | ADS: ${t.toquesAds} | Deslize: ${t.toquesDeslize} | Cancelamentos: ${t.cancelamentos}`,
  );
  linhas.push('');

  linhas.push('[6] CONTROLE FÍSICO (GAMEPAD API)');
  if (!g.detectado) {
    linhas.push('Nenhum controle físico detectado nesta sessão.');
  } else {
    linhas.push(`Conectado agora: ${g.conectadoAgora ? 'Sim' : 'Não'} | ID: ${g.idControle}`);
    linhas.push(`Mapeamento: ${g.mapeamento || 'padrão/vazio'} | Eixos: ${g.qtdEixos} | Botões: ${g.qtdBotoes}`);
    linhas.push(
      `Leituras: ${g.leiturasComControle} | Ruído em repouso (máx): ${arred(g.ruidoParadoMax, 3)} | Pico deflexão: ${arred(g.picoDeflexao, 3)} | Botões acionados: ${g.botoesAcionados}`,
    );
  }
  linhas.push('');

  linhas.push('[7] CONFIGURAÇÕES ATIVAS');
  linhas.push(
    `Gráficos: preset=${c.presetGrafico} | escalaRes=${c.escalaResolucao} | sombras=${c.qualidadeSombras} | particulas=${c.efeitosParticulas} | neblina=${c.neblinaAtmosferica} | limiteFps=${c.limiteFps} | modoEco=${c.modoEconomia}`,
  );
  linhas.push(
    `Luzes/Efeitos: luzesDin=${c.luzesDinamicas} | fumaca=${c.fumacaCones} | laser=${c.feixesLaser} | ragdoll=${c.ragdollFisico} | exposicao=${c.brilhoExposicao} | reflexos=${c.reflexosAmbiente}`,
  );
  linhas.push(
    `Câmera/Controles: fov=${c.fovBase} | fovDin=${c.fovDinamico} | sensGeral=${c.sensGeral} | sensAds=${c.sensAds} | deadzone=${c.deadzoneGamepad} | acelToque=${c.aceleracaoToque} | miraAssist=${c.miraAssistida} (${c.forcaMiraAssistida})`,
  );
  linhas.push(
    `HUD/Toque: presetHud=${c.presetHud} | escalaHud=${c.hudEscala} | opacHud=${c.hudOpacidade} | toqueModo=${c.controlesToqueAuto} | toqueEscala=${c.toqueEscala} | inverterLados=${c.toqueInverterLados}`,
  );
  linhas.push('');

  linhas.push('[8] ERROS E ALERTAS CAPTURADOS');
  if (dados.erros.length === 0) {
    linhas.push('Nenhum erro ou perda de contexto WebGL registrado.');
  } else {
    for (const err of dados.erros) {
      linhas.push(`- ${err}`);
    }
  }
  linhas.push('');

  linhas.push('[9] ÚLTIMOS EVENTOS DE GAMEPLAY');
  if (dados.eventos.length === 0) {
    linhas.push('Nenhum evento registrado ainda.');
  } else {
    for (const ev of dados.eventos) {
      linhas.push(`- ${ev}`);
    }
  }
  linhas.push('');
  linhas.push('FIM DO RELATÓRIO');
  return linhas.join('\n');
}

const MAX_FRAMES_GERAL = 1200;
const MAX_FRAMES_ANDAR = 600;
const MAX_EVENTOS = 120;
const MAX_ERROS = 40;

export class TelemetriaSessao {
  private readonly framesGeral: number[] = [];
  private readonly porAndar = new Map<string, ResumoAndarLog>();
  private readonly eventos: string[] = [];
  private readonly erros: string[] = [];
  private readonly inicioMs = Date.now();

  readonly toque: StatsToqueLog = {
    movimentosMira: 0,
    toquesDisparo: 0,
    toquesAds: 0,
    toquesDeslize: 0,
    toquesAnalogico: 0,
    dragMaxPx: 0,
    somaDragPx: 0,
    cancelamentos: 0,
  };

  readonly gamepad: StatsGamepadLog = {
    detectado: false,
    conectadoAgora: false,
    idControle: '',
    mapeamento: '',
    qtdEixos: 0,
    qtdBotoes: 0,
    leiturasComControle: 0,
    ruidoParadoMax: 0,
    picoDeflexao: 0,
    botoesAcionados: 0,
  };

  private obterOuCriarAndar(andarId: string, nome: string): ResumoAndarLog {
    let reg = this.porAndar.get(andarId);
    if (!reg) {
      reg = {
        andarId,
        nome,
        inicios: 0,
        conclusoes: 0,
        derrotas: 0,
        abates: 0,
        danoRecebido: 0,
        chefeAcertosPontoFraco: 0,
        chefeAcertosBlindado: 0,
        frames: [],
      };
      this.porAndar.set(andarId, reg);
    }
    return reg;
  }

  private tempoRelativo(): string {
    const seg = Math.max(0, (Date.now() - this.inicioMs) / 1000);
    return `${seg.toFixed(1)}s`;
  }

  registrarFrameJogo(frameMs: number, andarId: string, andarNome: string): void {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return;
    if (this.framesGeral.length >= MAX_FRAMES_GERAL) {
      this.framesGeral.shift();
    }
    this.framesGeral.push(frameMs);

    const a = this.obterOuCriarAndar(andarId, andarNome);
    if (a.frames.length >= MAX_FRAMES_ANDAR) {
      a.frames.shift();
    }
    a.frames.push(frameMs);
  }

  registrarEvento(texto: string): void {
    if (this.eventos.length >= MAX_EVENTOS) {
      this.eventos.shift();
    }
    this.eventos.push(`[${this.tempoRelativo()}] ${texto}`);
  }

  registrarErro(texto: string): void {
    const limpo = texto.replace(/\s+/g, ' ').trim().slice(0, 260);
    if (!limpo) return;
    if (this.erros.length >= MAX_ERROS) {
      this.erros.shift();
    }
    this.erros.push(`[${this.tempoRelativo()}] ${limpo}`);
  }

  registrarInicioAndar(andarId: string, nome: string): void {
    const a = this.obterOuCriarAndar(andarId, nome);
    a.inicios++;
    this.registrarEvento(`Iniciou andar ${andarId} (${nome})`);
  }

  registrarResultadoAndar(andarId: string, nome: string, resultado: 'floor_clear' | 'victory' | 'defeat'): void {
    const a = this.obterOuCriarAndar(andarId, nome);
    if (resultado === 'defeat') a.derrotas++;
    else a.conclusoes++;
    this.registrarEvento(`Resultado ${andarId}: ${resultado}`);
  }

  registrarAbate(andarId: string, nome: string, calorPercentual: number): void {
    const a = this.obterOuCriarAndar(andarId, nome);
    a.abates++;
    this.registrarEvento(`Abate em ${andarId} (Calor +${calorPercentual}%)`);
  }

  registrarDanoJogador(andarId: string, nome: string, dano: number, origem: string): void {
    const a = this.obterOuCriarAndar(andarId, nome);
    a.danoRecebido += dano;
    this.registrarEvento(`Dano -${dano} em ${andarId} (${origem})`);
  }

  registrarAcertoChefe(andarId: string, nome: string, vulneravel: boolean, danoAplicado: number): void {
    const a = this.obterOuCriarAndar(andarId, nome);
    if (vulneravel) a.chefeAcertosPontoFraco++;
    else a.chefeAcertosBlindado++;
    if (vulneravel || (a.chefeAcertosBlindado % 5 === 1)) {
      this.registrarEvento(
        `Chefe 5 acerto ${vulneravel ? 'PONTO_FRACO' : 'blindado'} (${danoAplicado} dano)`,
      );
    }
  }

  registrarDragToque(dx: number, dy: number): void {
    const dist = Math.hypot(dx, dy);
    if (dist <= 0) return;
    this.toque.movimentosMira++;
    this.toque.somaDragPx += dist;
    if (dist > this.toque.dragMaxPx) this.toque.dragMaxPx = dist;
  }

  registrarGamepadFrame(pad: {
    id: string;
    mapping: string;
    eixos: readonly number[];
    qtdBotoes: number;
    algumBotaoPressionado: boolean;
  }): void {
    if (!this.gamepad.detectado) {
      this.registrarEvento(`Gamepad conectado: ${pad.id}`);
    }
    this.gamepad.detectado = true;
    this.gamepad.conectadoAgora = true;
    this.gamepad.idControle = pad.id;
    this.gamepad.mapeamento = pad.mapping;
    this.gamepad.qtdEixos = pad.eixos.length;
    this.gamepad.qtdBotoes = pad.qtdBotoes;
    this.gamepad.leiturasComControle++;
    if (pad.algumBotaoPressionado) {
      this.gamepad.botoesAcionados++;
    }

    let maxAbs = 0;
    for (let i = 0; i < Math.min(4, pad.eixos.length); i++) {
      const a = Math.abs(pad.eixos[i] ?? 0);
      if (a > maxAbs) maxAbs = a;
    }
    if (maxAbs > this.gamepad.picoDeflexao) this.gamepad.picoDeflexao = maxAbs;
    if (maxAbs < 0.25 && maxAbs > this.gamepad.ruidoParadoMax) {
      this.gamepad.ruidoParadoMax = maxAbs;
    }
  }

  gerarRelatorioTxt(
    dispositivo: InfoDispositivoLog,
    estadoAtual: SnapshotEstadoLog,
    config: ConfiguracoesJogo,
  ): string {
    return formatarRelatorioLogTxt({
      dispositivo,
      estadoAtual,
      config,
      framesGeral: calcularEstatisticasFrames(this.framesGeral),
      andares: Array.from(this.porAndar.values()),
      toque: { ...this.toque },
      gamepad: { ...this.gamepad },
      eventos: [...this.eventos],
      erros: [...this.erros],
    });
  }
}

export function coletarInfoDispositivo(opts: {
  gpuRenderer: string;
  webgl2Ativo: boolean;
  isSoftwareGl: boolean;
  maxAnisotropia: number;
  pixelRatioEfetivo: number;
  sombrasAtivas: boolean;
}): InfoDispositivoLog {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const scr = typeof window !== 'undefined' ? window.screen : undefined;
  const orientacao =
    typeof screen !== 'undefined' && screen.orientation?.type
      ? screen.orientation.type
      : typeof window !== 'undefined' && window.innerWidth >= window.innerHeight
        ? 'landscape'
        : 'portrait';

  return {
    dataHoraIso: new Date().toISOString(),
    userAgent: nav?.userAgent ?? 'n/d',
    plataforma: nav?.platform ?? 'n/d',
    telaCss: scr ? `${scr.width}x${scr.height}` : 'n/d',
    viewportCss: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'n/d',
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    pixelRatioEfetivo: arred(opts.pixelRatioEfetivo, 2),
    orientacao,
    toqueSuportado:
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) || 'ontouchstart' in window),
    maxTouchPoints: nav?.maxTouchPoints ?? 0,
    nucleosCpu: nav?.hardwareConcurrency ?? null,
    memoriaGb: typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : null,
    gpuRenderer: opts.gpuRenderer || 'n/d',
    webgl2Ativo: opts.webgl2Ativo,
    isSoftwareGl: opts.isSoftwareGl,
    maxAnisotropia: opts.maxAnisotropia,
    sombrasAtivas: opts.sombrasAtivas,
  };
}

export function baixarArquivoTxt(conteudo: string, nomeArquivo: string): boolean {
  try {
    const blob = new Blob([conteudo], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nomeArquivo;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
    return true;
  } catch {
    return false;
  }
}

export async function copiarTextoLog(conteudo: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(conteudo);
      return true;
    }
  } catch {
    // Cai para fallback de textarea
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = conteudo;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function podeCompartilharArquivoTxt(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function';
}

export async function compartilharArquivoTxt(conteudo: string, nomeArquivo: string): Promise<boolean> {
  if (!podeCompartilharArquivoTxt()) return false;
  try {
    const arquivo = new File([conteudo], nomeArquivo, { type: 'text/plain' });
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [arquivo] })) {
      await navigator.share({ title: 'Log Torre Vermelha', text: conteudo });
      return true;
    }
    await navigator.share({
      title: 'Log Torre Vermelha',
      text: 'Relatório de diagnóstico do Torre Vermelha',
      files: [arquivo],
    });
    return true;
  } catch {
    return false;
  }
}
