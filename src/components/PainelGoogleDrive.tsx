import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Eye,
  FileJson,
  FileText,
  Folder,
  HardDrive,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ConfiguracoesJogo } from '../torre/configuracoes';
import { gerarNomeArquivoLog } from '../torre/telemetria';
import {
  ArquivoDrive,
  ErroDriveAuth,
  NOME_BACKUP_CONFIG,
  NOME_PASTA_DRIVE,
  enviarArquivoTextoDrive,
  excluirArquivoDrive,
  formatarTamanhoBytes,
  identificarTipoArquivoTorre,
  lerConteudoArquivoDrive,
  listarArquivosDrive,
  obterOuCriarPastaTorre,
} from '../torre/googleDrive';

interface Props {
  user: User | null;
  token: string | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  authNotice: string | null;
  onSignIn: () => Promise<void>;
  onLogout: () => Promise<void>;
  onSessionExpired: () => void;
  gerarLog: () => string;
  configAtual: ConfiguracoesJogo;
  onRestaurarConfig: (dados: unknown) => void;
  onFechar: () => void;
}

type ConfirmacaoPendente =
  | { tipo: 'excluir'; arquivo: ArquivoDrive }
  | { tipo: 'sobrescrever_config'; arquivo: ArquivoDrive }
  | { tipo: 'restaurar_config'; arquivo: ArquivoDrive; conteudo: string };

function BotaoGoogle({
  onClick,
  carregando,
}: {
  onClick: () => void;
  carregando: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={carregando}
      data-testid="btn-google-signin"
      className="inline-flex h-11 items-center gap-3 rounded-[4px] border border-[#dadce0] bg-white px-5 font-sans text-sm font-medium text-[#3c4043] shadow-sm transition-colors hover:bg-[#f7f8f8] active:bg-[#eeeeee] disabled:cursor-not-allowed disabled:opacity-70"
    >
      <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 48 48" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
      <span>{carregando ? 'Conectando...' : 'Sign in with Google'}</span>
    </button>
  );
}

function formatarDataCurta(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PainelGoogleDrive({
  user,
  token,
  needsAuth,
  isLoggingIn,
  authNotice,
  onSignIn,
  onLogout,
  onSessionExpired,
  gerarLog,
  configAtual,
  onRestaurarConfig,
  onFechar,
}: Props) {
  const [escopo, setEscopo] = useState<'pasta' | 'todos'>('pasta');
  const [busca, setBusca] = useState('');
  const [pastaId, setPastaId] = useState<string | null>(null);
  const [arquivos, setArquivos] = useState<ArquivoDrive[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [enviando, setEnviando] = useState<null | 'log' | 'config'>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmacao, setConfirmacao] = useState<ConfirmacaoPendente | null>(null);
  const [processandoConfirm, setProcessandoConfirm] = useState(false);
  const [visualizacao, setVisualizacao] = useState<{ nome: string; conteudo: string } | null>(null);

  const flashAviso = useCallback((msg: string) => {
    setAviso(msg);
    setErro(null);
    window.setTimeout(() => setAviso((atual) => (atual === msg ? null : atual)), 3600);
  }, []);

  const carregarArquivos = useCallback(
    async (termoBusca?: string) => {
      if (!token) return;
      setCarregando(true);
      setErro(null);
      try {
        let idPasta = pastaId;
        if (escopo === 'pasta' && !idPasta) {
          idPasta = await obterOuCriarPastaTorre(token);
          setPastaId(idPasta);
        }
        const lista = await listarArquivosDrive(token, {
          pastaId: idPasta ?? undefined,
          busca: termoBusca ?? busca,
          escopo,
        });
        setArquivos(lista);
      } catch (err) {
        if (err instanceof ErroDriveAuth) {
          onSessionExpired();
        } else {
          setErro(err instanceof Error ? err.message : 'Falha ao carregar arquivos do Google Drive.');
        }
      } finally {
        setCarregando(false);
      }
    },
    [token, pastaId, escopo, busca, onSessionExpired]
  );

  useEffect(() => {
    if (!needsAuth && token) {
      void carregarArquivos();
    }
  }, [needsAuth, token, escopo, carregarArquivos]);

  const handleEnviarLog = async () => {
    if (!token) return;
    setEnviando('log');
    setErro(null);
    try {
      const idPasta = pastaId ?? (await obterOuCriarPastaTorre(token));
      setPastaId(idPasta);
      const nome = gerarNomeArquivoLog();
      const conteudo = gerarLog();
      await enviarArquivoTextoDrive(token, {
        nome,
        conteudo,
        mimeType: 'text/plain',
        pastaId: idPasta,
      });
      flashAviso(`Log "${nome}" salvo na pasta ${NOME_PASTA_DRIVE}.`);
      await carregarArquivos();
    } catch (err) {
      if (err instanceof ErroDriveAuth) {
        onSessionExpired();
      } else {
        setErro(err instanceof Error ? err.message : 'Não foi possível enviar o log ao Google Drive.');
      }
    } finally {
      setEnviando(null);
    }
  };

  const handleBackupConfig = async () => {
    if (!token) return;
    setEnviando('config');
    setErro(null);
    try {
      const idPasta = pastaId ?? (await obterOuCriarPastaTorre(token));
      setPastaId(idPasta);
      const existentes = await listarArquivosDrive(token, {
        pastaId: idPasta,
        busca: NOME_BACKUP_CONFIG,
        escopo: 'pasta',
      });
      const exato = existentes.find((f) => f.name === NOME_BACKUP_CONFIG);
      if (exato) {
        // Obrigatório: confirmar antes de sobrescrever arquivo existente no Drive
        setConfirmacao({ tipo: 'sobrescrever_config', arquivo: exato });
        setEnviando(null);
        return;
      }
      await enviarArquivoTextoDrive(token, {
        nome: NOME_BACKUP_CONFIG,
        conteudo: JSON.stringify(configAtual, null, 2),
        mimeType: 'application/json',
        pastaId: idPasta,
      });
      flashAviso(`Backup "${NOME_BACKUP_CONFIG}" criado no Google Drive.`);
      await carregarArquivos();
    } catch (err) {
      if (err instanceof ErroDriveAuth) {
        onSessionExpired();
      } else {
        setErro(err instanceof Error ? err.message : 'Falha ao salvar backup de configurações.');
      }
    } finally {
      setEnviando(null);
    }
  };

  const handleVisualizar = async (arquivo: ArquivoDrive) => {
    if (!token) return;
    setErro(null);
    try {
      const conteudo = await lerConteudoArquivoDrive(token, arquivo.id);
      setVisualizacao({ nome: arquivo.name, conteudo });
    } catch (err) {
      if (err instanceof ErroDriveAuth) {
        onSessionExpired();
      } else {
        setErro(err instanceof Error ? err.message : 'Não foi possível ler este arquivo.');
      }
    }
  };

  const handlePrepararRestaurar = async (arquivo: ArquivoDrive) => {
    if (!token) return;
    setErro(null);
    try {
      const conteudo = await lerConteudoArquivoDrive(token, arquivo.id);
      JSON.parse(conteudo); // valida JSON antes de pedir confirmação
      setConfirmacao({ tipo: 'restaurar_config', arquivo, conteudo });
    } catch (err) {
      if (err instanceof ErroDriveAuth) {
        onSessionExpired();
      } else {
        setErro('O arquivo selecionado não contém um backup JSON válido.');
      }
    }
  };

  const executarConfirmacao = async () => {
    if (!confirmacao || !token) return;
    setProcessandoConfirm(true);
    setErro(null);
    try {
      if (confirmacao.tipo === 'excluir') {
        await excluirArquivoDrive(token, confirmacao.arquivo.id);
        flashAviso(`Arquivo "${confirmacao.arquivo.name}" excluído do Google Drive.`);
        setConfirmacao(null);
        await carregarArquivos();
      } else if (confirmacao.tipo === 'sobrescrever_config') {
        await enviarArquivoTextoDrive(token, {
          nome: NOME_BACKUP_CONFIG,
          conteudo: JSON.stringify(configAtual, null, 2),
          mimeType: 'application/json',
          arquivoExistenteId: confirmacao.arquivo.id,
        });
        flashAviso(`Backup "${NOME_BACKUP_CONFIG}" atualizado no Google Drive.`);
        setConfirmacao(null);
        await carregarArquivos();
      } else if (confirmacao.tipo === 'restaurar_config') {
        const parsed = JSON.parse(confirmacao.conteudo) as unknown;
        onRestaurarConfig(parsed);
        flashAviso(`Configurações restauradas de "${confirmacao.arquivo.name}".`);
        setConfirmacao(null);
      }
    } catch (err) {
      if (err instanceof ErroDriveAuth) {
        setConfirmacao(null);
        onSessionExpired();
      } else {
        setErro(err instanceof Error ? err.message : 'Não foi possível concluir a operação.');
      }
    } finally {
      setProcessandoConfirm(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2.5 lg:p-5"
      data-testid="google-drive-modal"
    >
      <div className="industrial-panel industrial-clip relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-3 border-b border-red-500/35 bg-[#140a0d] px-4 py-2.5 lg:px-5 lg:py-3.5">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-[0.16em] text-stone-100 uppercase lg:text-xl">
                Google Drive
              </h2>
              <p className="font-mono text-[9.5px] tracking-wider text-stone-400 uppercase">
                Logs .TXT de desempenho e backup das configurações
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar painel Google Drive"
            className="flex h-8 w-8 items-center justify-center border border-stone-600/80 bg-[#1a0f12] text-stone-300 hover:border-red-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Conteúdo */}
        {needsAuth || !token ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-5 py-7 text-center lg:py-10">
            <div className="flex h-12 w-12 items-center justify-center border border-amber-400/50 bg-amber-500/10 text-amber-300">
              <HardDrive className="h-6 w-6" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h3 className="font-display text-xl font-bold tracking-[0.12em] text-stone-100 uppercase">
                Conectar sua conta Google
              </h3>
              <p className="text-xs leading-relaxed text-stone-300 lg:text-sm">
                Conecte o <strong>Google Drive</strong> para salvar seus logs <strong>.txt</strong> de FPS e controles
                direto na pasta <strong>{NOME_PASTA_DRIVE}</strong>, visualizar arquivos salvos e fazer backup das
                suas configurações.
              </p>
            </div>

            {authNotice && (
              <div className="max-w-md border border-amber-400/60 bg-amber-950/55 px-3 py-2 font-mono text-[11px] text-amber-200">
                {authNotice}
              </div>
            )}

            <BotaoGoogle onClick={() => void onSignIn()} carregando={isLoggingIn} />

            <p className="max-w-sm font-mono text-[10px] leading-relaxed text-stone-400">
              O token de acesso fica apenas na memória desta sessão e nenhuma alteração ou exclusão ocorre sem sua
              confirmação explícita.
            </p>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Barra da conta + ações principais */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/25 bg-[#12090c] px-4 py-2 lg:px-5">
              <div className="flex min-w-0 items-center gap-2">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full border border-stone-600"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full border border-stone-600 bg-stone-800 font-mono text-[11px] font-bold text-stone-200">
                    {(user?.displayName ?? user?.email ?? 'G').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate font-mono text-[11px] font-bold text-stone-100">
                    {user?.displayName || 'Conta Google conectada'}
                  </div>
                  <div className="truncate font-mono text-[9.5px] text-stone-400">{user?.email}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleEnviarLog()}
                  disabled={enviando !== null}
                  data-testid="btn-drive-upload-log"
                  className="industrial-clip-sm flex items-center gap-1.5 border border-red-400 bg-red-600 px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] text-white uppercase hover:bg-red-500 disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{enviando === 'log' ? 'Enviando...' : 'Salvar Log (.TXT)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleBackupConfig()}
                  disabled={enviando !== null}
                  className="industrial-clip-sm flex items-center gap-1.5 border border-amber-400/60 bg-[#1d120b] px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] text-amber-200 uppercase hover:border-amber-300 disabled:opacity-60"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  <span>{enviando === 'config' ? 'Salvando...' : 'Backup Config'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  title="Desconectar Google Drive"
                  className="flex items-center gap-1 border border-stone-600/80 bg-[#170e10] px-2.5 py-1.5 font-mono text-[10px] font-bold tracking-[0.1em] text-stone-300 uppercase hover:border-red-400 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sair</span>
                </button>
              </div>
            </div>

            {/* Filtro + busca */}
            <div className="flex flex-wrap items-center gap-2 border-b border-red-500/20 bg-[#0f080a] px-4 py-2 lg:px-5">
              <div className="flex shrink-0 border border-stone-700">
                <button
                  type="button"
                  onClick={() => setEscopo('pasta')}
                  className={`px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                    escopo === 'pasta' ? 'bg-red-600 text-white' : 'bg-[#150c0f] text-stone-400 hover:text-stone-200'
                  }`}
                >
                  Torre Vermelha
                </button>
                <button
                  type="button"
                  onClick={() => setEscopo('todos')}
                  className={`px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                    escopo === 'todos' ? 'bg-red-600 text-white' : 'bg-[#150c0f] text-stone-400 hover:text-stone-200'
                  }`}
                >
                  Todos no Drive
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void carregarArquivos(busca);
                }}
                className="flex min-w-[160px] flex-1 items-center gap-1.5"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
                  <input
                    type="text"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar arquivo..."
                    className="w-full border border-stone-700 bg-[#140a0d] py-1 pr-2 pl-7 font-mono text-[11px] text-stone-100 placeholder:text-stone-500 focus:border-amber-300 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void carregarArquivos(busca)}
                  aria-label="Atualizar lista do Google Drive"
                  className="flex h-7 w-7 items-center justify-center border border-stone-700 bg-[#140a0d] text-stone-300 hover:border-amber-300 hover:text-amber-200"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${carregando ? 'animate-spin' : ''}`} />
                </button>
              </form>
            </div>

            {/* Avisos / Erros */}
            {(erro || aviso) && (
              <div
                className={`border-b px-4 py-1.5 font-mono text-[11px] lg:px-5 ${
                  erro
                    ? 'border-red-500/40 bg-red-950/65 text-red-200'
                    : 'border-emerald-500/40 bg-emerald-950/60 text-emerald-200'
                }`}
              >
                {erro || aviso}
              </div>
            )}

            {/* Lista real de arquivos */}
            <div className="min-h-[140px] flex-1 overflow-y-auto px-4 py-2.5 lg:px-5">
              {carregando ? (
                <div className="space-y-2" aria-label="Carregando arquivos do Google Drive">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-11 animate-pulse border border-stone-800 bg-stone-900/60"
                    />
                  ))}
                </div>
              ) : arquivos.length === 0 ? (
                <div className="flex h-full min-h-[120px] flex-col items-center justify-center gap-1.5 py-6 text-center">
                  <Folder className="h-6 w-6 text-stone-500" />
                  <div className="font-mono text-xs font-bold text-stone-300 uppercase">
                    Nenhum arquivo encontrado
                  </div>
                  <p className="max-w-xs text-[11px] text-stone-400">
                    {escopo === 'pasta'
                      ? `Clique em "Salvar Log (.TXT)" ou "Backup Config" para enviar o primeiro arquivo à pasta ${NOME_PASTA_DRIVE}.`
                      : 'Tente outro termo de busca ou volte para a pasta Torre Vermelha.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-stone-800/80 border border-stone-800 bg-[#12090b]/80">
                  {arquivos.map((arq) => {
                    const tipo = identificarTipoArquivoTorre(arq.name, arq.mimeType);
                    const ehPasta = tipo === 'pasta';
                    const podeLer =
                      !ehPasta &&
                      (arq.mimeType.startsWith('text/') ||
                        arq.mimeType === 'application/json' ||
                        arq.name.toLowerCase().endsWith('.txt') ||
                        arq.name.toLowerCase().endsWith('.json'));
                    const ehConfig = tipo === 'config' || arq.name.toLowerCase().endsWith('.json');

                    return (
                      <div key={arq.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          {tipo === 'pasta' ? (
                            <Folder className="h-4 w-4 shrink-0 text-amber-300" />
                          ) : tipo === 'config' ? (
                            <FileJson className="h-4 w-4 shrink-0 text-amber-300" />
                          ) : (
                            <FileText className="h-4 w-4 shrink-0 text-red-400" />
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-mono text-[11px] font-bold text-stone-100">{arq.name}</div>
                            <div className="font-mono text-[9.5px] text-stone-400">
                              {formatarDataCurta(arq.modifiedTime)} · {formatarTamanhoBytes(arq.size)}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {podeLer && (
                            <button
                              type="button"
                              onClick={() => void handleVisualizar(arq)}
                              title="Visualizar conteúdo"
                              className="flex items-center gap-1 border border-stone-700 bg-[#180f11] px-2 py-1 font-mono text-[9.5px] font-bold text-stone-200 uppercase hover:border-amber-300 hover:text-amber-200"
                            >
                              <Eye className="h-3 w-3" />
                              <span>Ver</span>
                            </button>
                          )}
                          {ehConfig && (
                            <button
                              type="button"
                              onClick={() => void handlePrepararRestaurar(arq)}
                              title="Restaurar configurações deste backup"
                              className="flex items-center gap-1 border border-amber-500/50 bg-[#1c1309] px-2 py-1 font-mono text-[9.5px] font-bold text-amber-200 uppercase hover:border-amber-300"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Restaurar</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmacao({ tipo: 'excluir', arquivo: arq })}
                            title="Excluir arquivo do Google Drive"
                            aria-label={`Excluir ${arq.name}`}
                            className="flex h-6 w-6 items-center justify-center border border-stone-700 bg-[#180f11] text-stone-400 hover:border-red-400 hover:text-red-300"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Leitor de arquivo .TXT/.JSON */}
        {visualizacao && (
          <div className="absolute inset-0 z-20 flex flex-col bg-[#0d0709]/98">
            <div className="flex items-center justify-between gap-2 border-b border-red-500/35 px-4 py-2.5">
              <div className="truncate font-mono text-xs font-bold text-amber-200">{visualizacao.nome}</div>
              <button
                type="button"
                onClick={() => setVisualizacao(null)}
                className="flex items-center gap-1 border border-stone-600 px-2.5 py-1 font-mono text-[10px] font-bold text-stone-200 uppercase hover:border-amber-300"
              >
                <X className="h-3.5 w-3.5" />
                <span>Fechar</span>
              </button>
            </div>
            <pre className="flex-1 overflow-auto p-4 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-stone-200">
              {visualizacao.conteudo}
            </pre>
          </div>
        )}

        {/* Confirmação explícita obrigatória antes de alterar/excluir dados no Drive */}
        {confirmacao && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/82 p-4">
            <div className="industrial-panel industrial-clip w-full max-w-sm border border-amber-400/70 p-4 text-center lg:p-5">
              <AlertTriangle className="mx-auto h-6 w-6 text-amber-300" />
              <h3 className="mt-2 font-display text-lg font-bold tracking-[0.14em] text-stone-100 uppercase">
                {confirmacao.tipo === 'excluir'
                  ? 'Excluir arquivo?'
                  : confirmacao.tipo === 'sobrescrever_config'
                    ? 'Substituir backup?'
                    : 'Restaurar configurações?'}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                {confirmacao.tipo === 'excluir'
                  ? `Tem certeza que deseja excluir "${confirmacao.arquivo.name}" do seu Google Drive? Esta ação não pode ser desfeita.`
                  : confirmacao.tipo === 'sobrescrever_config'
                    ? `Já existe um arquivo "${confirmacao.arquivo.name}" na pasta ${NOME_PASTA_DRIVE}. Deseja substituir o conteúdo pelas configurações atuais?`
                    : `As configurações locais atuais serão substituídas pelo conteúdo de "${confirmacao.arquivo.name}".`}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={processandoConfirm}
                  onClick={() => setConfirmacao(null)}
                  className="border border-stone-600 bg-[#180f11] px-4 py-1.5 font-mono text-[10px] font-bold tracking-wider text-stone-200 uppercase hover:border-stone-400"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={processandoConfirm}
                  onClick={() => void executarConfirmacao()}
                  className={`industrial-clip-sm border px-4 py-1.5 font-mono text-[10px] font-bold tracking-wider text-white uppercase disabled:opacity-60 ${
                    confirmacao.tipo === 'excluir'
                      ? 'border-red-400 bg-red-600 hover:bg-red-500'
                      : 'border-amber-300 bg-amber-600 hover:bg-amber-500'
                  }`}
                >
                  {processandoConfirm
                    ? 'Aguarde...'
                    : confirmacao.tipo === 'excluir'
                      ? 'Excluir'
                      : confirmacao.tipo === 'sobrescrever_config'
                        ? 'Substituir'
                        : 'Restaurar'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
