import { useState } from 'react';
import { Check, Copy, Crown, LogOut, Play, Users, Wifi, X } from 'lucide-react';
import { ANDARES_CAMPANHA, IdAndar, obterConfigAndar } from '../torre/regras';
import type { SnapshotSalaCoop } from '../torre/coopProtocolo';
import type { StatusConexaoCoop } from '../torre/coopCliente';

interface Props {
  status: StatusConexaoCoop;
  snapshot: SnapshotSalaCoop | null;
  meuId: string | null;
  codigoInicial?: string;
  andarPadrao: IdAndar;
  erro: string | null;
  onCriarSala: (nome: string, andarId: IdAndar) => void;
  onEntrarSala: (codigo: string, nome: string) => void;
  onSelecionarAndar: (andarId: IdAndar) => void;
  onIniciarSala: () => void;
  onSairSala: () => void;
  onFechar: () => void;
}

export function PainelCoop({
  status,
  snapshot,
  meuId,
  codigoInicial = '',
  andarPadrao,
  erro,
  onCriarSala,
  onEntrarSala,
  onSelecionarAndar,
  onIniciarSala,
  onSairSala,
  onFechar,
}: Props) {
  const [nome, setNome] = useState(() => {
    try {
      return window.localStorage.getItem('torre_vermelha_nome_coop') || 'Operador';
    } catch {
      return 'Operador';
    }
  });
  const [codigoInput, setCodigoInput] = useState(codigoInicial);
  const [andarCriar, setAndarCriar] = useState<IdAndar>(andarPadrao);
  const [copiado, setCopiado] = useState(false);

  const salvarNomeLocal = (valor: string) => {
    setNome(valor);
    try {
      window.localStorage.setItem('torre_vermelha_nome_coop', valor);
    } catch {
      // ignora erro de storage
    }
  };

  const copiarLinkConvite = async () => {
    if (!snapshot) return;
    const url = `${window.location.origin}${window.location.pathname}?sala=${snapshot.codigo}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // fallback silencioso
    }
  };

  const souHost = Boolean(snapshot && meuId && snapshot.hostId === meuId);
  const carregando = status === 'conectando' || status === 'reconectando';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2.5 lg:p-5"
      data-testid="coop-modal"
    >
      <div className="industrial-panel industrial-clip flex max-h-[95vh] w-full max-w-xl flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2 border-b border-red-500/35 bg-[#140a0d] px-4 py-2.5 lg:px-5 lg:py-3">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-sky-300" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-[0.16em] text-stone-100 uppercase lg:text-xl">
                Co-op Online
              </h2>
              <p className="flex items-center gap-1.5 font-mono text-[9.5px] tracking-wider text-stone-400 uppercase">
                <Wifi
                  className={`h-3 w-3 ${
                    status === 'conectado'
                      ? 'text-emerald-400'
                      : carregando
                        ? 'text-amber-300'
                        : 'text-stone-500'
                  }`}
                />
                <span>
                  {status === 'conectado'
                    ? 'Conectado · Até 4 operadores'
                    : status === 'reconectando'
                      ? 'Reconectando...'
                      : status === 'conectando'
                        ? 'Conectando...'
                        : 'Servidor em tempo real pronto'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar painel Co-op"
            className="flex h-8 w-8 items-center justify-center border border-stone-600/80 bg-[#1a0f12] text-stone-300 hover:border-red-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Corpo */}
        <div className="flex-1 overflow-y-auto px-4 py-3 lg:px-5 lg:py-4">
          {erro && (
            <div className="mb-3 border border-red-400/60 bg-red-950/65 px-3 py-1.5 font-mono text-[11px] text-red-200">
              {erro}
            </div>
          )}

          {!snapshot ? (
            <div className="space-y-3">
              {/* Nome do operador */}
              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold tracking-[0.16em] text-stone-300 uppercase">
                  Seu Nome
                </label>
                <input
                  type="text"
                  maxLength={18}
                  value={nome}
                  onChange={(e) => salvarNomeLocal(e.target.value)}
                  placeholder="Operador"
                  className="w-full border border-stone-600/80 bg-[#130a0c] px-3 py-1.5 font-mono text-xs text-stone-100 focus:border-sky-300 focus:outline-none"
                />
              </div>

              {/* Grade Criar vs Entrar */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="border border-red-500/35 bg-[#12090b]/85 p-3">
                  <div className="font-display text-sm font-bold tracking-[0.14em] text-amber-300 uppercase">
                    Criar Sala
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {ANDARES_CAMPANHA.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setAndarCriar(a.id)}
                        className={`border px-2 py-1 font-mono text-[9.5px] font-bold uppercase ${
                          andarCriar === a.id
                            ? 'bg-[#1d0f12] text-white'
                            : 'border-stone-700 bg-[#140a0c] text-stone-400 hover:text-stone-200'
                        }`}
                        style={andarCriar === a.id ? { borderColor: a.corDestaqueHex, color: a.corDestaqueHex } : undefined}
                      >
                        0{a.numero} · {a.nomeCurto}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={carregando}
                    data-testid="btn-coop-create"
                    onClick={() => onCriarSala(nome, andarCriar)}
                    className="industrial-clip-sm mt-3 flex w-full items-center justify-center gap-2 border border-red-400 bg-red-600 px-4 py-2 font-display text-sm font-bold tracking-[0.16em] text-white uppercase hover:bg-red-500 disabled:opacity-60"
                  >
                    <Users className="h-4 w-4" />
                    <span>{carregando ? 'Conectando...' : 'Criar Sala'}</span>
                  </button>
                </div>

                <div className="flex flex-col justify-between border border-sky-500/35 bg-[#0f1318]/85 p-3">
                  <div>
                    <div className="font-display text-sm font-bold tracking-[0.14em] text-sky-300 uppercase">
                      Entrar com Código
                    </div>
                    <input
                      type="text"
                      maxLength={6}
                      value={codigoInput}
                      onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                      placeholder="EX: K7P4M"
                      data-testid="input-coop-code"
                      className="mt-2 w-full border border-stone-600/80 bg-[#0d1116] px-3 py-2 text-center font-mono text-base font-bold tracking-[0.28em] text-sky-200 uppercase placeholder:tracking-normal placeholder:text-stone-500 focus:border-sky-300 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={carregando || codigoInput.trim().length < 4}
                    data-testid="btn-coop-join"
                    onClick={() => onEntrarSala(codigoInput, nome)}
                    className="industrial-clip-sm mt-3 flex w-full items-center justify-center gap-2 border border-sky-400 bg-sky-600 px-4 py-2 font-display text-sm font-bold tracking-[0.16em] text-white uppercase hover:bg-sky-500 disabled:opacity-50"
                  >
                    <span>Entrar na Sala</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Código e link de convite */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-sky-500/40 bg-[#0f1419]/90 px-3.5 py-2.5">
                <div>
                  <div className="font-mono text-[9.5px] font-bold tracking-[0.2em] text-sky-300 uppercase">
                    Código da Sala
                  </div>
                  <div
                    className="font-mono text-2xl font-bold tracking-[0.28em] text-white"
                    data-testid="coop-room-code"
                  >
                    {snapshot.codigo}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void copiarLinkConvite()}
                    className="industrial-clip-sm flex items-center gap-1.5 border border-sky-400/60 bg-[#14202b] px-3 py-1.5 font-mono text-[10px] font-bold tracking-wider text-sky-200 uppercase hover:border-sky-300"
                  >
                    {copiado ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiado ? 'Link Copiado' : 'Copiar Convite'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSairSala}
                    className="flex items-center gap-1 border border-stone-600 bg-[#180f11] px-2.5 py-1.5 font-mono text-[10px] font-bold text-stone-300 uppercase hover:border-red-400 hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sair</span>
                  </button>
                </div>
              </div>

              {/* Lista de jogadores */}
              <div className="border border-red-500/25 bg-[#12090b]/85 p-3">
                <div className="mb-2 font-mono text-[10px] font-bold tracking-[0.18em] text-stone-400 uppercase">
                  Esquadrão ({snapshot.jogadores.length}/4)
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {snapshot.jogadores.map((j) => (
                    <div
                      key={j.id}
                      className="flex items-center justify-between gap-2 border border-stone-800 bg-[#180e11] px-2.5 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: j.corHex }}
                        />
                        <span className="truncate font-mono text-xs font-bold text-stone-100">
                          {j.nome}
                          {j.id === meuId ? ' (Você)' : ''}
                        </span>
                      </div>
                      <span className="flex shrink-0 items-center gap-1 font-mono text-[9.5px] uppercase text-stone-400">
                        {j.host && <Crown className="h-3 w-3 text-amber-300" />}
                        {j.conectado ? (j.host ? 'Host' : 'Pronto') : 'Reconectando'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Seleção de Andar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-red-500/25 bg-[#12090b]/85 p-3">
                <div className="font-mono text-[10px] font-bold tracking-[0.16em] text-stone-400 uppercase">
                  Andar Inicial ·{' '}
                  <span style={{ color: obterConfigAndar(snapshot.andarId).corDestaqueHex }}>
                    {obterConfigAndar(snapshot.andarId).nome}
                  </span>
                </div>
                {souHost && snapshot.fase === 'lobby' && (
                  <div className="flex flex-wrap gap-1">
                    {ANDARES_CAMPANHA.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => onSelecionarAndar(a.id)}
                        className={`border px-2 py-1 font-mono text-[9.5px] font-bold uppercase ${
                          snapshot.andarId === a.id
                            ? 'bg-[#1d0f12] text-white'
                            : 'border-stone-700 bg-[#140a0c] text-stone-400 hover:text-stone-200'
                        }`}
                        style={
                          snapshot.andarId === a.id
                            ? { borderColor: a.corDestaqueHex, color: a.corDestaqueHex }
                            : undefined
                        }
                      >
                        0{a.numero} · {a.nomeCurto}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Ação Iniciar */}
              {souHost && snapshot.fase === 'lobby' ? (
                <button
                  type="button"
                  data-testid="btn-coop-start"
                  onClick={onIniciarSala}
                  className="industrial-clip-sm flex w-full items-center justify-center gap-2 border border-red-400 bg-red-600 px-5 py-2.5 font-display text-base font-bold tracking-[0.2em] text-white uppercase hover:bg-red-500"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Iniciar Missão Co-op</span>
                </button>
              ) : snapshot.fase === 'lobby' ? (
                <div className="border border-stone-700 bg-[#140a0d] py-2.5 text-center font-mono text-xs text-stone-300 uppercase">
                  Aguardando o host iniciar a missão...
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
