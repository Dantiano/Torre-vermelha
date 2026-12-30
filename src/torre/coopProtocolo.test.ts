import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CORES_COOP,
  MAX_JOGADORES_SALA,
  calcularDanoPermitidoRede,
  gerarCodigoSala,
  normalizarCodigoSala,
  sanitizarNomeJogador,
} from './coopProtocolo.ts';

test('gerarCodigoSala gera 5 caracteres sem simbolos ambiguos', () => {
  const codigo = gerarCodigoSala();
  assert.equal(codigo.length, 5);
  assert.match(codigo, /^[A-HJ-NP-Z2-9]{5}$/);
});

test('normalizarCodigoSala limpa espacos e hifens e converte para maiusculas', () => {
  assert.equal(normalizarCodigoSala(' tv-48k '), 'TV48K');
  assert.equal(normalizarCodigoSala('ab123456'), 'AB1234');
});

test('sanitizarNomeJogador remove caracteres invalidos e limita a 18 caracteres', () => {
  assert.equal(sanitizarNomeJogador('   <script>Joao</script>  '), 'scriptJoaoscript');
  assert.equal(sanitizarNomeJogador('   '), 'Operador');
  assert.equal(sanitizarNomeJogador('A'.repeat(40)).length, 18);
});

test('calcularDanoPermitidoRede respeita teto de 50% de Calor e config da arma', () => {
  const base = calcularDanoPermitidoRede('ar04', 0);
  const cheio = calcularDanoPermitidoRede('ar04', 50);
  const spoof = calcularDanoPermitidoRede('ar04', 999);
  assert.ok(cheio > base);
  assert.equal(cheio, spoof);
  assert.equal(CORES_COOP.length, MAX_JOGADORES_SALA);
});
