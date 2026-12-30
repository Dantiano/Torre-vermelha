import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DRIVE_SCOPES,
  NOME_BACKUP_CONFIG,
  escaparTermoDriveQuery,
  formatarTamanhoBytes,
  identificarTipoArquivoTorre,
} from './googleDriveHelpers.ts';

test('DRIVE_SCOPES inclui os 13 escopos configurados sem duplicatas', () => {
  assert.equal(DRIVE_SCOPES.length, 13);
  assert.equal(new Set(DRIVE_SCOPES).size, 13);
  assert.ok(DRIVE_SCOPES.includes('https://www.googleapis.com/auth/drive'));
  assert.ok(DRIVE_SCOPES.includes('https://www.googleapis.com/auth/drive.file'));
});

test('escaparTermoDriveQuery escapa aspas simples e barras para queries Drive v3', () => {
  assert.equal(escaparTermoDriveQuery("  log's\\test  "), "log\\'s\\\\test");
  assert.equal(escaparTermoDriveQuery(''), '');
});

test('formatarTamanhoBytes formata B, KB, MB e valores invalidos', () => {
  assert.equal(formatarTamanhoBytes(undefined), '—');
  assert.equal(formatarTamanhoBytes('0'), '—');
  assert.equal(formatarTamanhoBytes('512'), '512 B');
  assert.equal(formatarTamanhoBytes(2048), '2.0 KB');
  assert.equal(formatarTamanhoBytes(1024 * 1024 * 2.5), '2.5 MB');
});

test('identificarTipoArquivoTorre distingue log, config, pasta e outros', () => {
  assert.equal(identificarTipoArquivoTorre('Torre Vermelha', 'application/vnd.google-apps.folder'), 'pasta');
  assert.equal(identificarTipoArquivoTorre(NOME_BACKUP_CONFIG, 'application/json'), 'config');
  assert.equal(identificarTipoArquivoTorre('torre-vermelha-log-2026.txt', 'text/plain'), 'log');
  assert.equal(identificarTipoArquivoTorre('anotacoes.pdf', 'application/pdf'), 'outro');
});
