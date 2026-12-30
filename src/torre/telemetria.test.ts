import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_PADRAO } from './configuracoes';
import {
  TelemetriaSessao,
  calcularEstatisticasFrames,
  formatarRelatorioLogTxt,
  gerarNomeArquivoLog,
} from './telemetria';

test('calcularEstatisticasFrames calcula FPS medio, P1%, engasgos e ignora invalidos', () => {
  const frames = [16.6, 16.7, 16.5, 16.8, 16.6, 28, 35, 55, 120, Number.NaN, -5];
  const st = calcularEstatisticasFrames(frames);
  assert.equal(st.amostras, 9);
  assert.ok(st.fpsMedio > 20 && st.fpsMedio < 60);
  assert.equal(st.engasgos25ms, 4);
  assert.equal(st.engasgos33ms, 3);
  assert.equal(st.engasgos50ms, 2);
  assert.equal(st.engasgos100ms, 1);
  assert.equal(st.frameMaxMs, 120);
});

test('calcularEstatisticasFrames lida com lista vazia sem NaN', () => {
  const st = calcularEstatisticasFrames([]);
  assert.equal(st.amostras, 0);
  assert.equal(st.fpsMedio, 0);
  assert.equal(st.fpsP1, 0);
  assert.equal(st.frameMaxMs, 0);
});

test('gerarNomeArquivoLog gera nome padronizado com extensao .txt', () => {
  const nome = gerarNomeArquivoLog(new Date(2026, 11, 29, 16, 5, 9));
  assert.equal(nome, 'torre-vermelha-log-2026-12-29-160509.txt');
});

test('TelemetriaSessao registra andares, toque, gamepad, erros e exporta TXT legivel', () => {
  const tel = new TelemetriaSessao();
  tel.registrarInicioAndar('datacenter', 'Data Center');
  for (let i = 0; i < 25; i++) {
    tel.registrarFrameJogo(16.6, 'datacenter', 'Data Center');
  }
  tel.registrarFrameJogo(42, 'datacenter', 'Data Center');
  tel.registrarAbate('datacenter', 'Data Center', 10);
  tel.registrarDanoJogador('datacenter', 'Data Center', 20, 'inimigo');
  tel.registrarAcertoChefe('chefe5', 'Sistema Central', true, 39);
  tel.registrarDragToque(12, 5);
  tel.registrarGamepadFrame({
    id: 'Xbox Wireless Controller',
    mapping: 'standard',
    eixos: [0.04, -0.02, 0.85, 0.0],
    qtdBotoes: 17,
    algumBotaoPressionado: true,
  });
  tel.registrarErro('Teste de alerta WebGL');

  const txt = tel.gerarRelatorioTxt(
    {
      dataHoraIso: '2026-12-29T19:00:00.000Z',
      userAgent: 'Android Chrome S20 FE',
      plataforma: 'Android',
      telaCss: '800x360',
      viewportCss: '800x360',
      devicePixelRatio: 3,
      pixelRatioEfetivo: 2,
      orientacao: 'landscape-primary',
      toqueSuportado: true,
      maxTouchPoints: 5,
      nucleosCpu: 8,
      memoriaGb: 8,
      gpuRenderer: 'Adreno (TM) 650',
      webgl2Ativo: true,
      isSoftwareGl: false,
      maxAnisotropia: 16,
      sombrasAtivas: true,
    },
    {
      estado: 'playing',
      andarId: 'datacenter',
      andarNome: 'Data Center',
      vida: 80,
      abates: 1,
      abatesMeta: 8,
      inimigosAtivos: 2,
      calorPercentual: 10,
      armaId: 'ar04',
      chefeVida: null,
      chefeFase: null,
      tempoPartidaSeg: 12.4,
    },
    CONFIG_PADRAO,
  );

  assert.ok(txt.includes('TORRE VERMELHA — RELATÓRIO DE DIAGNÓSTICO (.TXT)'));
  assert.ok(txt.includes('Adreno (TM) 650'));
  assert.ok(txt.includes('datacenter (Data Center)'));
  assert.ok(txt.includes('Xbox Wireless Controller'));
  assert.ok(txt.includes('Teste de alerta WebGL'));
  assert.ok(txt.includes('FIM DO RELATÓRIO'));

  const vazio = formatarRelatorioLogTxt({
    dispositivo: {
      dataHoraIso: '2026-12-29T19:00:00.000Z',
      userAgent: 'Desktop',
      plataforma: 'Linux',
      telaCss: '1440x900',
      viewportCss: '1440x900',
      devicePixelRatio: 1,
      pixelRatioEfetivo: 1,
      orientacao: 'landscape',
      toqueSuportado: false,
      maxTouchPoints: 0,
      nucleosCpu: 4,
      memoriaGb: null,
      gpuRenderer: 'SwiftShader',
      webgl2Ativo: true,
      isSoftwareGl: true,
      maxAnisotropia: 4,
      sombrasAtivas: false,
    },
    estadoAtual: {
      estado: 'title',
      andarId: 'b1',
      andarNome: 'Setor B1',
      vida: 100,
      abates: 0,
      abatesMeta: 6,
      inimigosAtivos: 0,
      calorPercentual: 0,
      armaId: 'ar04',
      chefeVida: null,
      chefeFase: null,
      tempoPartidaSeg: 0,
    },
    config: CONFIG_PADRAO,
    framesGeral: calcularEstatisticasFrames([]),
    andares: [],
    toque: {
      movimentosMira: 0,
      toquesDisparo: 0,
      toquesAds: 0,
      toquesDeslize: 0,
      toquesAnalogico: 0,
      dragMaxPx: 0,
      somaDragPx: 0,
      cancelamentos: 0,
    },
    gamepad: {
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
    },
    eventos: [],
    erros: [],
  });
  assert.ok(vazio.includes('[POUCOS DADOS]'));
  assert.ok(vazio.includes('Nenhum controle físico detectado'));
});
