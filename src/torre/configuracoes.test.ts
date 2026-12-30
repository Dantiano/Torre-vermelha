import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIG_PADRAO,
  PRESETS_GRAFICOS,
  PRESETS_HUD,
  aplicarOffsetHud,
  aplicarPresetGrafico,
  aplicarPresetHud,
  atualizarCampoConfig,
  calcularDensidadeNeblina,
  calcularFatorParticulas,
  calcularFovAdsAjustado,
  calcularPixelRatioEfetivo,
  detectarPlataformaHud,
  detectarPresetGrafico,
  detectarPresetHud,
  obterPresetHudPorPlataforma,
  restaurarHudPadrao,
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

test('sanitizarConfiguracoes mantem retrocompatibilidade e limita campos de HUD e toque', () => {
  // Config antiga sem campos de HUD
  const legado = sanitizarConfiguracoes({ fovBase: 82 });
  assert.equal(legado.fovBase, 82);
  assert.equal(legado.presetHud, 'padrao');
  assert.equal(legado.hudEscala, 1.0);
  assert.equal(legado.hudOffsets.vida.x, 0);
  assert.equal(legado.toqueInverterLados, false);

  // Valores fora de faixa / enums invalidos / offsets malformados
  const clamped = sanitizarConfiguracoes({
    hudEscala: 9,
    hudOpacidade: 0.01,
    hudMargemSegura: 120,
    hudPosicaoVida: 'invalida' as never,
    hudPosicaoCalor: 'meio' as never,
    hudPosicaoArma: 'topo_esq' as never,
    toqueEscala: 0.2,
    toqueOpacidade: 5,
    toqueMargemBorda: 2,
    hudOffsets: {
      vida: { x: 999, y: -999 },
      calor: { x: Number.NaN, y: 12.6 },
    } as never,
  });
  assert.equal(clamped.hudEscala, 1.4);
  assert.equal(clamped.hudOpacidade, 0.35);
  assert.equal(clamped.hudMargemSegura, 48);
  assert.equal(clamped.hudPosicaoVida, 'topo_esq');
  assert.equal(clamped.hudPosicaoCalor, 'topo_centro');
  assert.equal(clamped.hudPosicaoArma, 'base_dir');
  assert.equal(clamped.toqueEscala, 0.75);
  assert.equal(clamped.toqueOpacidade, 1.0);
  assert.equal(clamped.toqueMargemBorda, 8);
  assert.equal(clamped.hudOffsets.vida.x, 300);
  assert.equal(clamped.hudOffsets.vida.y, -300);
  assert.equal(clamped.hudOffsets.calor.x, 0);
  assert.equal(clamped.hudOffsets.calor.y, 13);
});

test('presets de HUD, offsets e restaurarHudPadrao funcionam sem afetar graficos ou camera', () => {
  const base = { ...CONFIG_PADRAO, fovBase: 92, toqueInverterLados: true };
  for (const nome of ['padrao', 'compacto', 'celular', 'controle_tv', 'minimalista'] as const) {
    const aplicado = aplicarPresetHud(base, nome);
    assert.equal(aplicado.presetHud, nome);
    assert.equal(detectarPresetHud(aplicado), nome);
    assert.equal(aplicado.hudEscala, PRESETS_HUD[nome].hudEscala);
    // Trocar preset preserva preferencia de mao canhota e camera
    assert.equal(aplicado.toqueInverterLados, true);
    assert.equal(aplicado.fovBase, 92);
  }

  const celular = aplicarPresetHud(base, 'celular');
  const ajustado = atualizarCampoConfig(celular, 'hudOpacidade', 0.6);
  assert.equal(ajustado.presetHud, 'personalizado');

  const arrastado = aplicarOffsetHud(celular, 'calor', { x: 45, y: -320 });
  assert.equal(arrastado.hudOffsets.calor.x, 45);
  assert.equal(arrastado.hudOffsets.calor.y, -300);
  assert.equal(arrastado.presetHud, 'personalizado');

  const reset = restaurarHudPadrao(arrastado);
  assert.equal(reset.presetHud, 'padrao');
  assert.equal(reset.hudOffsets.calor.x, 0);
  assert.equal(reset.toqueInverterLados, false);
  assert.equal(reset.fovBase, 92);
});

test('detectarPlataformaHud identifica celular, tablet, tv e desktop', () => {
  assert.equal(detectarPlataformaHud({ largura: 844, altura: 390, toque: true, gamepadAtivo: false }), 'celular');
  assert.equal(detectarPlataformaHud({ largura: 1024, altura: 768, toque: true, gamepadAtivo: false }), 'tablet');
  assert.equal(detectarPlataformaHud({ largura: 1920, altura: 1080, toque: false, gamepadAtivo: true }), 'tv');
  assert.equal(detectarPlataformaHud({ largura: 1440, altura: 900, toque: false, gamepadAtivo: false }), 'desktop');

  assert.equal(obterPresetHudPorPlataforma('celular'), 'celular');
  assert.equal(obterPresetHudPorPlataforma('tablet'), 'compacto');
  assert.equal(obterPresetHudPorPlataforma('tv'), 'controle_tv');
  assert.equal(obterPresetHudPorPlataforma('desktop'), 'padrao');
});
