/**
 * Constantes e helpers puros do Google Drive (sem dependências de DOM/Firebase).
 */
export const DRIVE_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
];

export const NOME_PASTA_DRIVE = 'Torre Vermelha';
export const NOME_BACKUP_CONFIG = 'torre-vermelha-config.json';

export function escaparTermoDriveQuery(valor: string): string {
  return valor.replace(/\\/g, '\\\\').replace(/'/g, "\\'").trim();
}

export function formatarTamanhoBytes(size?: string | number): string {
  const n = typeof size === 'string' ? Number(size) : size;
  if (!Number.isFinite(n) || !n || n <= 0) return '—';
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function identificarTipoArquivoTorre(nome: string, mimeType: string): 'log' | 'config' | 'pasta' | 'outro' {
  if (mimeType === 'application/vnd.google-apps.folder') return 'pasta';
  const low = nome.toLowerCase();
  if (low === NOME_BACKUP_CONFIG || (low.includes('torre-vermelha') && low.endsWith('.json'))) {
    return 'config';
  }
  if (low.includes('torre-vermelha') && low.endsWith('.txt')) {
    return 'log';
  }
  return 'outro';
}
