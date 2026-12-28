import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIG_PADRAO,
  PRESETS_GRAFICOS,
  aplicarPresetGrafico,
  atualizarCampoConfig,
  calcularDensidadeNeblina,
  calcularFatorParticulas,
  calcularFovAdsAjustado,
  calcularPixelRatioEfetivo,
  detectarPresetGrafico,
  sanitizarConfiguracoes,
} from './configuracoes';

test('sanitizarConfiguracoes limita valores fora de faixa e preserva enums validos', () => {
  const res = sanitizarConfiguracoes({
    fovBase: 160,
    vmOffsetX: -5,
    vmEscala: 3,
    sensGeral: 0.05,
    escalaResolucao: 4,
    qualidadeSombras: 'invalida' as never,
    limiteFps: 77 as never,
    estiloReticulo: 'cruz',
    corReticulo: 'verde',
    inverterY: true,
  });

  assert.equal(res.fovBase, 105);
  assert.equal(res.vmOffsetX, -0.12);
  assert.equal(res.vmEscala, 1.25);
  assert.equal(res.sensGeral, 0.4);
  assert.equal(res.escalaResolucao, 1.5);
  assert.equal(res.qualidadeSombras, CONFIG_PADRAO.qualidadeSombras);
  assert.equal(res.limiteFps, 0);
  assert.equal(res.estiloReticulo, 'cruz');
  assert.equal(res.corReticulo, 'verde');
  assert.equal(res.inverterY, true);
});

test('aplicarPresetGrafico e detectarPresetGrafico alternam corretamente entre presets e personalizado', () => {
  const baixo = aplicarPresetGrafico(CONFIG_PADRAO, 'baixo');
  assert.equal(baixo.presetGrafico, 'baixo');
  assert.equal(baixo.qualidadeSombras, 'desligado');
  assert.equal(baixo.modoEconomia, true);
  assert.equal(detectarPresetGrafico(baixo), 'baixo');

  const ultra = aplicarPresetGrafico(baixo, 'ultra');
  assert.equal(ultra.presetGrafico, 'ultra');
  assert.equal(ultra.qualidadeSombras, 'alta');
  assert.equal(ultra.modoEconomia, false);
  assert.equal(ultra.escalaResolucao, PRESETS_GRAFICOS.ultra.escalaResolucao);

  const custom = atualizarCampoConfig(ultra, 'neblinaAtmosferica', 'baixa');
  assert.equal(custom.presetGrafico, 'personalizado');
  assert.equal(custom.neblinaAtmosferica, 'baixa');
});

test('modoEconomia aplica perfil leve e define limite de 60 FPS se estava ilimitado', () => {
  const eco = atualizarCampoConfig({ ...CONFIG_PADRAO, limiteFps: 0 }, 'modoEconomia', true);
  assert.equal(eco.presetGrafico, 'baixo');
  assert.equal(eco.modoEconomia, true);
  assert.equal(eco.limiteFps, 60);
  assert.equal(eco.fumacaCones, false);
  assert.equal(eco.luzesDinamicas, false);
});

test('helpers de FOV ADS, neblina, particulas e pixel ratio retornam valores consistentes', () => {
  const adsPadrao = calcularFovAdsAjustado(74, 50, 1.0);
  const adsZoomForte = calcularFovAdsAjustado(74, 50, 0.75);
  const adsFovAlto = calcularFovAdsAjustado(100, 50, 1.0);
  assert.equal(adsPadrao, 50);
  assert.ok(adsZoomForte < adsPadrao);
  assert.ok(adsFovAlto > adsPadrao && adsFovAlto <= 94);

  assert.equal(calcularDensidadeNeblina('desligado'), 0);
  assert.ok(calcularDensidadeNeblina('densa') > calcularDensidadeNeblina('normal'));
  assert.ok(calcularFatorParticulas('baixo') < calcularFatorParticulas('alto'));

  assert.equal(calcularPixelRatioEfetivo(2, 1.25, true), 1);
  assert.equal(calcularPixelRatioEfetivo(1.5, 1.0, false), 1.5);
  assert.equal(calcularPixelRatioEfetivo(3, 1.5, false), 2.0);
});
