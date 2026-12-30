import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANDARES_CAMPANHA,
  ARMAS_ETAPA_1,
  ARSENAL,
  CONFIG,
  CONFIG_CHEFE_5,
  OBSTACULOS_SALA,
  OBSTACULO_PLATAFORMA_CHEFE_5,
  anguloDentroConeMiraAssistida,
  aplicarDanoChefe5,
  aplicarDanoJogador,
  atualizarCalor,
  avaliarAlinhamentoMira,
  avancarCicloChefe5,
  calcularAceleracaoToque,
  calcularCorrecaoRotacional,
  calcularCurvaRespostaGamepad,
  calcularDanoArma,
  calcularDesvioObstaculos,
  calcularDanoPistola,
  calcularDirecaoArquetipo,
  calcularFatorFriccaoMira,
  calcularPassoProcedural,
  ciclarArmaAtivaId,
  ciclarArmaId,
  criarEstadoCalor,
  criarEstadoChefe5,
  escolherArquetipoAndar,
  escolherArquetipoEtapa1,
  escolherArquetipoPorIndice,
  formatarTempo,
  interpolarAngulo,
  normalizarAngulo,
  obterArsenalAtivo,
  obterConfigAndar,
  obterConfigArma,
  obterNomeInimigo,
  obterProximoAndar,
  obterVidaMaximaInimigo,
  podeSpawnarInimigo,
  registrarAbateCalor,
  resolverColisaoCirculoArena,
  simularCorpoRagdoll,
  verificarResultadoAndar,
  verificarResultadoPartida,
} from './regras';
import { CONFIG_TEMAS_SALA, TEMAS_SALA, obterConfigTemaSala } from './temasSala';

test('calor sobe +10% por abate em movimento ate o teto de +50%', () => {
  let calor = criarEstadoCalor();
  for (let i = 0; i < 7; i++) {
    calor = registrarAbateCalor(calor, true);
  }
  assert.equal(calor.bonus, 0.5);
  assert.equal(calor.bonusMaximo, 0.5);
  assert.equal(calor.tempoParado, 0);
});

test('abate parado nao soma calor', () => {
  let calor = criarEstadoCalor();
  calor = registrarAbateCalor(calor, true);
  assert.equal(calor.bonus, 0.1);
  calor = registrarAbateCalor(calor, false);
  assert.equal(calor.bonus, 0.1);
});

test('calor parado perde 10% a cada 3 segundos', () => {
  let calor = { bonus: 0.3, tempoParado: 0, congelado: false, bonusMaximo: 0.3 };

  let passo = atualizarCalor(calor, 2.9, false);
  assert.equal(passo.caiuNivel, false);
  assert.equal(passo.estado.bonus, 0.3);

  passo = atualizarCalor(passo.estado, 0.2, false);
  assert.equal(passo.caiuNivel, true);
  assert.equal(passo.estado.bonus, 0.2);

  passo = atualizarCalor(passo.estado, 6.1, false);
  assert.equal(passo.caiuNivel, true);
  assert.equal(passo.estado.bonus, 0);
});

test('calor em movimento reseta o timer de decaimento', () => {
  let calor = { bonus: 0.4, tempoParado: 2.5, congelado: false, bonusMaximo: 0.4 };
  const res = atualizarCalor(calor, 0.1, true);
  assert.equal(res.estado.tempoParado, 0);
  assert.equal(res.estado.bonus, 0.4);
  assert.equal(res.caiuNivel, false);
});

test('calor congelado nao sobe nem cai (reserva Chefe 10 Caio)', () => {
  let calor = { bonus: 0.2, tempoParado: 0, congelado: true, bonusMaximo: 0.2 };
  calor = registrarAbateCalor(calor, true);
  assert.equal(calor.bonus, 0.2);
  const res = atualizarCalor(calor, 10, false);
  assert.equal(res.estado.bonus, 0.2);
  assert.equal(res.caiuNivel, false);
});

test('dano da pistola escala com calor e reduz tiros necessarios de 3 para 2 no maximo', () => {
  const danoBase = calcularDanoPistola(0);
  const danoMax = calcularDanoPistola(0.5);
  assert.equal(danoBase, 34);
  assert.equal(danoMax, 51);
  assert.ok(danoBase * 2 < CONFIG.vidaInimigo);
  assert.ok(danoBase * 3 >= CONFIG.vidaInimigo);
  assert.ok(danoMax * 2 >= CONFIG.vidaInimigo);
});

test('vida do jogador, dano de 20 e condicoes de vitoria/derrota', () => {
  let hp: number = CONFIG.vidaMaxima;
  assert.equal(hp, 100);
  hp = aplicarDanoJogador(hp, CONFIG.danoInimigo);
  assert.equal(hp, 80);
  assert.equal(verificarResultadoPartida(hp, 9), 'playing');
  assert.equal(verificarResultadoPartida(hp, 10), 'victory');
  assert.equal(verificarResultadoPartida(0, 9), 'defeat');
  assert.equal(aplicarDanoJogador(10, 20), 0);
});

test('limite de no maximo 3 inimigos ativos e teto de 10 no total', () => {
  assert.equal(podeSpawnarInimigo(0, 0), true);
  assert.equal(podeSpawnarInimigo(2, 0), true);
  assert.equal(podeSpawnarInimigo(3, 0), false);
  assert.equal(podeSpawnarInimigo(2, 8), false);
  assert.equal(podeSpawnarInimigo(1, 8), true);
  assert.equal(podeSpawnarInimigo(0, 10), false);
});

test('ciclo de arquetipos entrega 3 comportamentos distintos', () => {
  assert.equal(escolherArquetipoPorIndice(0), 'perseguidor');
  assert.equal(escolherArquetipoPorIndice(1), 'flanqueador');
  assert.equal(escolherArquetipoPorIndice(2), 'investida');
  assert.equal(escolherArquetipoPorIndice(3), 'perseguidor');
});

test('colisao da sala mantem jogador dentro dos limites e fora de obstaculos', () => {
  const fora = resolverColisaoCirculoArena(99, -99, CONFIG.raioJogador);
  assert.ok(fora.colidiu);
  assert.ok(fora.x <= CONFIG.arenaMeiaLargura - CONFIG.raioJogador);
  assert.ok(fora.z >= -CONFIG.arenaMeioComprimento + CONFIG.raioJogador);

  const dentroBarreira = resolverColisaoCirculoArena(0, -0.9, CONFIG.raioJogador, OBSTACULOS_SALA);
  assert.ok(dentroBarreira.colidiu);
  assert.ok(dentroBarreira.z <= -1.4 - CONFIG.raioJogador + 0.001 || dentroBarreira.z >= -0.45 + CONFIG.raioJogador - 0.001);
});

test('mira assistida detecta alvos apenas dentro do cone frontal', () => {
  const perto = anguloDentroConeMiraAssistida(0, 1.6, 0, 0, 0, -1, 0.5, 1.6, -10);
  assert.notEqual(perto, null);
  const fora = anguloDentroConeMiraAssistida(0, 1.6, 0, 0, 0, -1, 8, 1.6, -5);
  assert.equal(fora, null);
});

test('formatarTempo exibe MM:SS com zero a esquerda', () => {
  assert.equal(formatarTempo(0), '00:00');
  assert.equal(formatarTempo(65), '01:05');
});

test('interpolarAngulo usa caminho mais curto cruzando PI/-PI', () => {
  const prox = interpolarAngulo(Math.PI - 0.1, -Math.PI + 0.1, 10, 0.1);
  assert.ok(Math.abs(normalizarAngulo(prox - Math.PI)) < 0.25);
});

test('calcularDesvioObstaculos gera repulsao e contorno perto de barreira', () => {
  const d = calcularDesvioObstaculos(0, -2.0, 0.2, 1, 1.4, OBSTACULOS_SALA);
  assert.ok(d.z < 0, 'deve empurrar para fora da face norte da barreira central');
  assert.ok(Math.abs(d.x) > 0.05, 'deve adicionar componente tangencial lateral');
});

test('calcularDirecaoArquetipo entrega vetores normalizados distintos', () => {
  const p = calcularDirecaoArquetipo('perseguidor', 0, 1, 5, 1, 0);
  const f = calcularDirecaoArquetipo('flanqueador', 0, 1, 5, 1, 0);
  assert.ok(Math.abs(Math.hypot(p.x, p.z) - 1) < 0.001);
  assert.ok(Math.abs(Math.hypot(f.x, f.z) - 1) < 0.001);
  assert.ok(Math.abs(f.x) > Math.abs(p.x) + 0.5, 'flanqueador deve ter forte componente lateral');
});

test('simularCorpoRagdoll aplica gravidade, quique no piso e atrito', () => {
  const peca = {
    x: 0,
    y: 0.4,
    z: 0,
    vx: 3.0,
    vy: -4.0,
    vz: 1.0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 5.0,
    vry: 2.0,
    vrz: -3.0,
    alturaMin: 0.18,
    raio: 0.22,
  };
  const evt = simularCorpoRagdoll(peca, 0.1);
  assert.equal(evt.quicouChao, true);
  assert.equal(peca.y, 0.18);
  assert.ok(peca.vy > 0, 'deve quicar para cima');
  assert.ok(peca.vx < 3.0, 'atrito do piso deve reduzir velocidade');
});

test('calcularPassoProcedural zera amplitude parado e oscila em movimento', () => {
  const parado = calcularPassoProcedural(1.2, 0, 7.4);
  assert.equal(parado.bobY, 0);
  assert.equal(parado.balancoX, 0);
  const andando = calcularPassoProcedural(Math.PI / 2, 7.4, 7.4);
  assert.ok(andando.bobY > 0.9);
  assert.ok(Math.abs(andando.bracoE + andando.bracoD) < 0.001);
});

test('calcularCurvaRespostaGamepad zera dentro da deadzone e curva progressivamente fora', () => {
  assert.equal(calcularCurvaRespostaGamepad(0.12), 0);
  const meio = calcularCurvaRespostaGamepad(0.58);
  const alto = calcularCurvaRespostaGamepad(0.95);
  assert.ok(meio > 0 && meio < 0.58, 'curva deve dar mais controle fino no meio');
  assert.ok(alto > meio && alto <= 1);
  assert.equal(Math.sign(calcularCurvaRespostaGamepad(-0.7)), -1);
});

test('calcularAceleracaoToque amplifica puxadas rapidas mantendo precisao lenta', () => {
  const lento = calcularAceleracaoToque(2, 0.016, 0.006);
  const rapido = calcularAceleracaoToque(24, 0.016, 0.006);
  assert.ok(Math.abs(lento - 2 * 0.006) < 0.0001);
  assert.ok(rapido > 24 * 0.006, 'arrasto rápido deve acelerar giro');
});

test('calcularFatorFriccaoMira desacelera sobre inimigos e mais ainda em ADS', () => {
  assert.equal(calcularFatorFriccaoMira(0, true, false), 1.0);
  assert.equal(calcularFatorFriccaoMira(0.8, false, false), 1.0);
  const hip = calcularFatorFriccaoMira(1.0, true, false);
  const ads = calcularFatorFriccaoMira(1.0, true, true);
  assert.ok(hip < 0.7 && hip > 0.4);
  assert.ok(ads < hip);
});

test('calcularCorrecaoRotacional e avaliarAlinhamentoMira distinguem travado vs assistido', () => {
  const travado = avaliarAlinhamentoMira(1, 0, 1.6, 0, 0, 0, 0.1, 1.6, -10, 0.18, 0.055);
  const assistido = avaliarAlinhamentoMira(2, 0, 1.6, 0, 0, 0, 1.1, 1.6, -10, 0.18, 0.055);
  assert.equal(travado?.estado, 'travado');
  assert.equal(assistido?.estado, 'assistido');
  assert.ok((travado?.peso ?? 0) > (assistido?.peso ?? 0));

  const corrParado = calcularCorrecaoRotacional(assistido!.deltaYaw, 0, assistido!.peso, false, 0.016, true, false);
  assert.equal(corrParado.yaw, 0);
  const corrMov = calcularCorrecaoRotacional(assistido!.deltaYaw, 0, assistido!.peso, true, 0.016, true, true);
  assert.ok(corrMov.yaw < 0, 'deve puxar suavemente na direção do alvo à direita (-yaw)');
});

test('arsenal possui 6 armas unicas com teclas 1..6 e papeis distintos', () => {
  assert.equal(ARSENAL.length, 6);
  const ids = new Set(ARSENAL.map((a) => a.id));
  assert.equal(ids.size, 6);
  assert.deepEqual(
    ARSENAL.map((a) => a.tecla),
    [1, 2, 3, 4, 5, 6],
  );
  assert.equal(obterConfigArma('sg12').projeteis, 6);
  assert.ok(obterConfigArma('sr20').fovAds < obterConfigArma('ar04').fovAds);
});

test('ciclarArmaId percorre o arsenal de forma circular nos dois sentidos', () => {
  assert.equal(ciclarArmaId('p09', 1), 'ar04');
  assert.equal(ciclarArmaId('p09', -1), 'mg45');
  assert.equal(ciclarArmaId('mg45', 1), 'p09');
});

test('calcularDanoArma aplica multiplicador de calor sobre todas as armas', () => {
  assert.equal(calcularDanoArma('sr20', 0), 92);
  assert.equal(calcularDanoArma('sr20', 0.5), 138);
  assert.equal(calcularDanoArma('sg12', 0), 16);
  assert.equal(calcularDanoArma('sg12', 0.5), 24);
});

test('Etapa 1 foca em Sentinela, Pesado, AR-04 e SG-12', () => {
  const ativas = obterArsenalAtivo();
  assert.deepEqual(ARMAS_ETAPA_1, ['ar04', 'sg12']);
  assert.equal(ativas.length, 2);
  assert.deepEqual(ativas.map((a) => a.tecla), [1, 2]);
  assert.equal(ciclarArmaAtivaId('ar04', 1), 'sg12');
  assert.equal(ciclarArmaAtivaId('sg12', 1), 'ar04');
  assert.equal(ciclarArmaAtivaId('ar04', -1), 'sg12');

  assert.equal(escolherArquetipoEtapa1(0), 'perseguidor');
  assert.equal(escolherArquetipoEtapa1(1), 'investida');
  assert.equal(escolherArquetipoEtapa1(2), 'perseguidor');
  assert.equal(obterNomeInimigo('perseguidor'), 'Sentinela');
  assert.equal(obterNomeInimigo('investida'), 'Pesado');
  assert.equal(obterVidaMaximaInimigo('perseguidor'), 100);
  assert.equal(obterVidaMaximaInimigo('investida'), 140);
});

test('Etapa A Patrulheiro: spawn com HP 80, flanqueamento e desmontagem ragdoll', () => {
  assert.equal(escolherArquetipoPorIndice(1), 'flanqueador');
  assert.equal(obterNomeInimigo('flanqueador'), 'Patrulheiro');
  assert.equal(obterVidaMaximaInimigo('flanqueador'), 80);

  // Flanco em media distancia deve orbitar lateralmente e inverter ao trocar ladoFlanco
  const dirEsq = calcularDirecaoArquetipo('flanqueador', 0, 1, 5, 1, 0);
  const dirDir = calcularDirecaoArquetipo('flanqueador', 0, 1, 5, -1, 0);
  const sent = calcularDirecaoArquetipo('perseguidor', 0, 1, 5, 1, 0);
  assert.ok(Math.abs(Math.hypot(dirEsq.x, dirEsq.z) - 1) < 0.001);
  assert.ok(Math.abs(Math.hypot(dirDir.x, dirDir.z) - 1) < 0.001);
  assert.equal(Math.sign(dirEsq.x), -Math.sign(dirDir.x));
  assert.ok(Math.abs(dirEsq.x) > Math.abs(sent.x) + 0.5, 'Patrulheiro flanqueia em vez de avancar reto');
  assert.ok(dirEsq.z < sent.z, 'Patrulheiro prioriza orbita lateral sobre avanco frontal direto');

  // Simulacao dos 6 pivos rigidos soltos no ragdoll permanece dentro da arena e acima do piso
  const pivos = [
    { alturaMin: 0.34, raio: 0.36, vx: 4.2, vy: 3.6, vz: -2.0 },
    { alturaMin: 0.18, raio: 0.2, vx: -5.1, vy: 5.8, vz: 3.4 },
    { alturaMin: 0.18, raio: 0.18, vx: 2.0, vy: 3.0, vz: 2.5 },
    { alturaMin: 0.18, raio: 0.18, vx: -2.4, vy: 3.0, vz: -2.1 },
    { alturaMin: 0.16, raio: 0.16, vx: 5.0, vy: 4.8, vz: 1.8 },
    { alturaMin: 0.16, raio: 0.16, vx: -4.6, vy: 5.1, vz: -2.8 },
  ];
  for (const spec of pivos) {
    const corpo = {
      x: 0,
      y: 1.1,
      z: 0,
      vx: spec.vx,
      vy: spec.vy,
      vz: spec.vz,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 6,
      vry: 4,
      vrz: -5,
      alturaMin: spec.alturaMin,
      raio: spec.raio,
    };
    let quicou = false;
    for (let i = 0; i < 40; i++) {
      const evt = simularCorpoRagdoll(corpo, 0.05);
      if (evt.quicouChao) quicou = true;
      assert.ok(corpo.y >= spec.alturaMin - 0.0001);
      assert.ok(Math.abs(corpo.x) <= CONFIG.arenaMeiaLargura);
      assert.ok(Math.abs(corpo.z) <= CONFIG.arenaMeioComprimento);
    }
    assert.equal(quicou, true);
  }
});

test('Etapa B Vespa (drone): HP 40, flanco aereo e desmontagem ragdoll', () => {
  assert.equal(obterNomeInimigo('drone'), 'Vespa');
  assert.equal(obterVidaMaximaInimigo('drone'), 40);

  const dirEsq = calcularDirecaoArquetipo('drone', 0, 1, 5, 1, 0);
  const dirDir = calcularDirecaoArquetipo('drone', 0, 1, 5, -1, 0);
  const dirLonge = calcularDirecaoArquetipo('drone', 0, 1, 9, 1, 0);
  const dirPerto = calcularDirecaoArquetipo('drone', 0, 1, 3, 1, 0);

  assert.ok(Math.abs(Math.hypot(dirEsq.x, dirEsq.z) - 1) < 0.001);
  assert.ok(Math.abs(Math.hypot(dirDir.x, dirDir.z) - 1) < 0.001);
  assert.equal(Math.sign(dirEsq.x), -Math.sign(dirDir.x));
  assert.ok(Math.abs(dirEsq.x) > 0.9, 'Vespa deve priorizar flanco lateral rapido');
  assert.ok(dirLonge.z > dirPerto.z, 'Vespa fecha mais distancia quando esta longe');

  // Corpo + olho + 4 propulsores no ragdoll caem da altura aerea (1.65 m) e ficam na arena
  const pecasVespa = [
    { alturaMin: 0.34, raio: 0.36 },
    { alturaMin: 0.18, raio: 0.2 },
    { alturaMin: 0.16, raio: 0.16 },
    { alturaMin: 0.16, raio: 0.16 },
    { alturaMin: 0.18, raio: 0.18 },
    { alturaMin: 0.18, raio: 0.18 },
  ];
  for (const spec of pecasVespa) {
    const corpo = {
      x: 1,
      y: 1.65,
      z: -1,
      vx: 3.2,
      vy: 2.5,
      vz: -2.4,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 7,
      vry: 5,
      vrz: -6,
      alturaMin: spec.alturaMin,
      raio: spec.raio,
    };
    let quicou = false;
    for (let i = 0; i < 40; i++) {
      const evt = simularCorpoRagdoll(corpo, 0.05);
      if (evt.quicouChao) quicou = true;
      assert.ok(corpo.y >= spec.alturaMin - 0.0001);
      assert.ok(Math.abs(corpo.x) <= CONFIG.arenaMeiaLargura);
      assert.ok(Math.abs(corpo.z) <= CONFIG.arenaMeioComprimento);
    }
    assert.equal(quicou, true);
  }
});

test('Etapa C temas modulares: B1 intacto como fallback, 3 novos andares e max 4 PointLights', () => {
  assert.deepEqual(TEMAS_SALA, ['b1', 'datacenter', 'arsenal', 'escritorios']);
  assert.equal(obterConfigTemaSala(undefined).id, 'b1');
  assert.equal(obterConfigTemaSala('invalido').id, 'b1');

  const coresPrincipais = new Set<number>();
  for (const id of TEMAS_SALA) {
    const cfg = CONFIG_TEMAS_SALA[id];
    assert.equal(cfg.corLuzes.length, 4);
    assert.ok(cfg.placaSubtitulo.length > 0);
    coresPrincipais.add(cfg.corEmissivo);
  }
  assert.equal(coresPrincipais.size, 4, 'cada andar modular deve ter cor emissiva propria');
  assert.equal(CONFIG_TEMAS_SALA.b1.corEmissivo, 0xe6120a);
});

test('Etapa D Chefe Andar 5: ciclo de blindagem, pontos fracos #ffd045 e derrota', () => {
  assert.equal(CONFIG_CHEFE_5.corPontoFraco, 0xffd045);
  let chefe = criarEstadoChefe5();
  assert.equal(chefe.fase, 'fechado');
  assert.equal(chefe.abertura, 0);

  // Dano com blindagem fechada e drasticamente reduzido
  const blindado = aplicarDanoChefe5(chefe, 40, true);
  assert.equal(blindado.danoAplicado, Math.round(40 * CONFIG_CHEFE_5.multDanoBlindado));

  // Avanca ciclo completo: fechado -> abrindo -> vulneravel -> fechando -> fechado
  chefe = avancarCicloChefe5(chefe, CONFIG_CHEFE_5.duracaoFechado);
  assert.equal(chefe.fase, 'abrindo');
  chefe = avancarCicloChefe5(chefe, CONFIG_CHEFE_5.duracaoAbrindo);
  assert.equal(chefe.fase, 'vulneravel');
  assert.equal(chefe.abertura, 1);

  // Dano no ponto fraco dourado com blindagem aberta aplica multiplicador critico (1.5x)
  const critico = aplicarDanoChefe5(chefe, 40, true);
  assert.equal(critico.danoAplicado, Math.round(40 * CONFIG_CHEFE_5.multDanoPontoFraco));
  assert.ok(critico.danoAplicado > blindado.danoAplicado);

  chefe = avancarCicloChefe5(chefe, CONFIG_CHEFE_5.duracaoVulneravel);
  assert.equal(chefe.fase, 'fechando');
  chefe = avancarCicloChefe5(chefe, CONFIG_CHEFE_5.duracaoFechando);
  assert.equal(chefe.fase, 'fechado');
  assert.equal(chefe.abertura, 0);

  // Derrota ao zerar HP
  const fim = aplicarDanoChefe5({ ...chefe, fase: 'vulneravel', abertura: 1 }, 500, true);
  assert.equal(fim.estado.derrotado, true);
  assert.equal(fim.estado.vida, 0);
  assert.equal(fim.derrotadoAgora, true);
});

test('Progressao jogavel: ordem dos 5 andares, fallback B1 e arquetipos por andar', () => {
  assert.deepEqual(
    ANDARES_CAMPANHA.map((a) => a.id),
    ['b1', 'datacenter', 'arsenal', 'escritorios', 'chefe5'],
  );
  assert.equal(obterConfigAndar(undefined).id, 'b1');
  assert.equal(obterConfigAndar('inexistente').id, 'b1');

  assert.equal(obterProximoAndar('b1')?.id, 'datacenter');
  assert.equal(obterProximoAndar('datacenter')?.id, 'arsenal');
  assert.equal(obterProximoAndar('arsenal')?.id, 'escritorios');
  assert.equal(obterProximoAndar('escritorios')?.id, 'chefe5');
  assert.equal(obterProximoAndar('chefe5'), null);

  assert.equal(escolherArquetipoAndar('datacenter', 0), 'flanqueador');
  assert.equal(escolherArquetipoAndar('datacenter', 1), 'drone');
  assert.equal(escolherArquetipoAndar('arsenal', 0), 'investida');
  assert.equal(escolherArquetipoAndar('chefe5', 0), 'drone');
});

test('Progressao jogavel: transicao floor_clear, vitoria no Chefe 5 e colisao da plataforma', () => {
  const b1 = obterConfigAndar('b1');
  const chefe5 = obterConfigAndar('chefe5');

  assert.equal(verificarResultadoAndar(100, b1.metaAbates - 1, b1, false, true), 'playing');
  assert.equal(verificarResultadoAndar(100, b1.metaAbates, b1, false, true), 'floor_clear');
  assert.equal(verificarResultadoAndar(100, b1.metaAbates, b1, false, false), 'victory');
  assert.equal(verificarResultadoAndar(0, b1.metaAbates, b1, false, true), 'defeat');

  assert.equal(verificarResultadoAndar(100, 10, chefe5, false, true), 'playing');
  assert.equal(verificarResultadoAndar(100, 0, chefe5, true, true), 'victory');
  assert.equal(verificarResultadoAndar(0, 0, chefe5, true, true), 'defeat');

  const colPlataforma = resolverColisaoCirculoArena(0, -7.5, CONFIG.raioJogador, [
    ...OBSTACULOS_SALA,
    OBSTACULO_PLATAFORMA_CHEFE_5,
  ]);
  assert.equal(colPlataforma.colidiu, true);
  assert.ok(
    colPlataforma.z >= OBSTACULO_PLATAFORMA_CHEFE_5.maxZ + CONFIG.raioJogador - 0.01 ||
      colPlataforma.z <= OBSTACULO_PLATAFORMA_CHEFE_5.minZ - CONFIG.raioJogador + 0.01 ||
      colPlataforma.x >= OBSTACULO_PLATAFORMA_CHEFE_5.maxX + CONFIG.raioJogador - 0.01 ||
      colPlataforma.x <= OBSTACULO_PLATAFORMA_CHEFE_5.minX - CONFIG.raioJogador + 0.01,
  );
});
