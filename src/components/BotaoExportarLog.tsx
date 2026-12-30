import { useState } from 'react';
import { Check, Copy, Download, HardDrive, Share2 } from 'lucide-react';
import {
  baixarArquivoTxt,
  compartilharArquivoTxt,
  copiarTextoLog,
  gerarNomeArquivoLog,
  podeCompartilharArquivoTxt,
} from '../torre/telemetria';

interface Props {
  gerarLog: () => string;
  compacto?: boolean;
  onAbrirDrive?: () => void;
  className?: string;
}

/**
 * Botão reutilizável para exportar o log de diagnóstico em .TXT (download, cópia, compartilhar e Google Drive).
 * Zero window.alert/window.open — feedback inline discreto.
 */
export function BotaoExportarLog({ gerarLog, compacto = false, onAbrirDrive, className = '' }: Props) {
  const [status, setStatus] = useState<'idle' | 'baixado' | 'copiado' | 'compartilhado' | 'erro'>('idle');
  const temShare = podeCompartilharArquivoTxt();

  const flash = (novo: 'baixado' | 'copiado' | 'compartilhado' | 'erro') => {
    setStatus(novo);
    window.setTimeout(() => setStatus('idle'), 2200);
  };

  const onBaixar = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    const ok = baixarArquivoTxt(gerarLog(), gerarNomeArquivoLog());
    flash(ok ? 'baixado' : 'erro');
  };

  const onCopiar = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    const ok = await copiarTextoLog(gerarLog());
    flash(ok ? 'copiado' : 'erro');
  };

  const onCompartilhar = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    const ok = await compartilharArquivoTxt(gerarLog(), gerarNomeArquivoLog());
    if (ok) flash('compartilhado');
  };

  const rotuloBaixar =
    status === 'baixado'
      ? 'Log Baixado'
      : status === 'erro'
        ? 'Falhou'
        : compacto
          ? 'Log .TXT'
          : 'Baixar Log (.TXT)';

  return (
    <div className={`inline-flex flex-wrap items-center gap-1.5 ${className}`} data-testid="export-log-actions">
      <button
        type="button"
        onClick={onBaixar}
        data-testid="btn-download-log"
        aria-label="Baixar log de diagnóstico em formato txt"
        className={`industrial-clip-sm flex items-center gap-1.5 border font-mono font-bold tracking-[0.12em] uppercase transition-colors ${
          compacto ? 'px-2.5 py-1.5 text-[10px]' : 'px-3 py-1.5 text-[10px]'
        } ${
          status === 'baixado'
            ? 'border-emerald-400 bg-emerald-700/80 text-white'
            : status === 'erro'
              ? 'border-red-400 bg-red-800/80 text-white'
              : 'border-amber-400/55 bg-[#1a1012]/90 text-amber-200 hover:border-amber-300 hover:text-white'
        }`}
      >
        {status === 'baixado' ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
        <span>{rotuloBaixar}</span>
      </button>

      <button
        type="button"
        onClick={onCopiar}
        data-testid="btn-copy-log"
        aria-label="Copiar log de diagnóstico"
        title="Copiar texto do log"
        className={`industrial-clip-sm flex items-center gap-1 border px-2 py-1.5 font-mono text-[10px] font-bold tracking-[0.1em] uppercase transition-colors ${
          status === 'copiado'
            ? 'border-emerald-400 bg-emerald-700/80 text-white'
            : 'border-stone-600/80 bg-[#140b0d]/90 text-stone-300 hover:border-amber-300 hover:text-amber-200'
        }`}
      >
        {status === 'copiado' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        <span>{status === 'copiado' ? 'Copiado' : 'Copiar'}</span>
      </button>

      {onAbrirDrive && (
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onAbrirDrive();
          }}
          data-testid="btn-open-drive"
          aria-label="Abrir Google Drive"
          title="Salvar ou consultar arquivos no Google Drive"
          className="industrial-clip-sm flex items-center gap-1 border border-stone-600/80 bg-[#140b0d]/90 px-2 py-1.5 font-mono text-[10px] font-bold tracking-[0.1em] text-stone-200 uppercase transition-colors hover:border-amber-300 hover:text-amber-200"
        >
          <HardDrive className="h-3.5 w-3.5 text-amber-300" />
          <span>Drive</span>
        </button>
      )}

      {temShare && !compacto && (
        <button
          type="button"
          onClick={onCompartilhar}
          aria-label="Compartilhar arquivo de log"
          title="Enviar log .txt"
          className="industrial-clip-sm flex items-center gap-1 border border-stone-600/80 bg-[#140b0d]/90 px-2 py-1.5 font-mono text-[10px] font-bold tracking-[0.1em] text-stone-300 uppercase transition-colors hover:border-amber-300 hover:text-amber-200"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span>{status === 'compartilhado' ? 'Enviado' : 'Enviar'}</span>
        </button>
      )}
    </div>
  );
}
