import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DRIVE_SCOPES,
  NOME_BACKUP_CONFIG,
  NOME_PASTA_DRIVE,
  escaparTermoDriveQuery,
  formatarTamanhoBytes,
  identificarTipoArquivoTorre,
} from './googleDriveHelpers';

export {
  DRIVE_SCOPES,
  NOME_BACKUP_CONFIG,
  NOME_PASTA_DRIVE,
  escaparTermoDriveQuery,
  formatarTamanhoBytes,
  identificarTipoArquivoTorre,
};

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export interface ArquivoDrive {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export class ErroDriveAuth extends Error {
  constructor(message = 'Sua sessão do Google Drive expirou. Conecte-se novamente.') {
    super(message);
    this.name = 'ErroDriveAuth';
  }
}

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  provider.addScope(scope);
}

let isSigningIn = false;
// Cache apenas em memória — nunca em localStorage ou sessionStorage.
let cachedAccessToken: string | null = null;

export function initDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function googleSignInDrive(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Não foi possível obter o token de acesso do Google Drive.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getDriveAccessToken(): string | null {
  return cachedAccessToken;
}

export async function logoutDrive(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
}

async function driveFetch(url: string, token: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new ErroDriveAuth();
  }
  if (!res.ok) {
    let detalhe = `Erro ${res.status} no Google Drive`;
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      if (json.error?.message) detalhe = json.error.message;
    } catch {
      // ignora erro de parse
    }
    throw new Error(detalhe);
  }
  return res;
}

export async function obterOuCriarPastaTorre(token: string): Promise<string> {
  const nomeEscapado = escaparTermoDriveQuery(NOME_PASTA_DRIVE);
  const q = `name='${nomeEscapado}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const url = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=5`;
  const res = await driveFetch(url, token);
  const data = (await res.json()) as { files?: { id: string; name: string }[] };
  if (data.files && data.files.length > 0) {
    return data.files[0].id;
  }

  const createRes = await driveFetch(`${DRIVE_API_BASE}/files?fields=id,name`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: NOME_PASTA_DRIVE,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function listarArquivosDrive(
  token: string,
  opcoes: { pastaId?: string; busca?: string; escopo: 'pasta' | 'todos' }
): Promise<ArquivoDrive[]> {
  const clausulas: string[] = ['trashed=false'];
  if (opcoes.escopo === 'pasta' && opcoes.pastaId) {
    clausulas.push(`'${escaparTermoDriveQuery(opcoes.pastaId)}' in parents`);
  }
  const termo = opcoes.busca ? escaparTermoDriveQuery(opcoes.busca) : '';
  if (termo) {
    clausulas.push(`name contains '${termo}'`);
  }
  const q = clausulas.join(' and ');
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '40',
  });
  const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, token);
  const data = (await res.json()) as { files?: ArquivoDrive[] };
  return data.files ?? [];
}

export async function enviarArquivoTextoDrive(
  token: string,
  params: {
    nome: string;
    conteudo: string;
    mimeType: string;
    pastaId?: string;
    arquivoExistenteId?: string;
  }
): Promise<ArquivoDrive> {
  const boundary = `torre_vermelha_${Date.now()}`;
  const metadata: Record<string, unknown> = {
    name: params.nome,
    mimeType: params.mimeType,
  };
  if (!params.arquivoExistenteId && params.pastaId) {
    metadata.parents = [params.pastaId];
  }

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${params.mimeType}; charset=UTF-8\r\n\r\n` +
    `${params.conteudo}\r\n` +
    `--${boundary}--`;

  const url = params.arquivoExistenteId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(params.arquivoExistenteId)}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`;

  const res = await driveFetch(url, token, {
    method: params.arquivoExistenteId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  return (await res.json()) as ArquivoDrive;
}

export async function lerConteudoArquivoDrive(token: string, fileId: string): Promise<string> {
  const url = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await driveFetch(url, token);
  return await res.text();
}

export async function excluirArquivoDrive(token: string, fileId: string): Promise<void> {
  const url = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`;
  await driveFetch(url, token, { method: 'DELETE' });
}
