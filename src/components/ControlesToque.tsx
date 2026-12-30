import { useRef, useState } from 'react';
import type { GerenciadorControles } from '../torre/controles';
import type { OffsetHud } from '../torre/configuracoes';

interface Props {
  controlesRef: React.MutableRefObject<GerenciadorControles | null>;
  deslizando: boolean;
  recargaDeslizeFracao: number;
  mirandoAds: boolean;
  armaCodigo: string;
  onTrocarArma: () => void;
  escala?: number;
  opacidade?: number;
  margemPx?: number;
  inverterLados?: boolean;
  mostrarAds?: boolean;
  mostrarDeslize?: boolean;
  mostrarTrocaArma?: boolean;
  offsetAnalogico?: OffsetHud;
  offsetAcoes?: OffsetHud;
  modoEdicao?: boolean;
  somentePrevia?: boolean;
  onArrastarBloco?: (bloco: 'analogico' | 'acoes_toque', offset: OffsetHud) => void;
}

const RAIO_MAX = 46;
const OFFSET_ZERO: OffsetHud = { x: 0, y: 0 };

/**
 * Layout horizontal personalizável para Android (Galaxy S20 FE), tablet e desktop:
 * Suporta escala, opacidade, margem segura, inversão para canhotos,
 * visibilidade individual de botões e arraste livre em modo de edição.
 */
export function ControlesToque({
  controlesRef,
  deslizando,
  recargaDeslizeFracao,
  mirandoAds,
  armaCodigo,
  onTrocarArma,
  escala = 1.0,
  opacidade = 0.95,
  margemPx = 20,
  inverterLados = false,
  mostrarAds = true,
  mostrarDeslize = true,
  mostrarTrocaArma = true,
  offsetAnalogico = OFFSET_ZERO,
  offsetAcoes = OFFSET_ZERO,
  modoEdicao = false,
  somentePrevia = false,
  onArrastarBloco,
}: Props) {
  const stickPointerId = useRef<number | null>(null);
  const stickCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragEstado = useRef<{
    bloco: 'analogico' | 'acoes_toque';
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [atirando, setAtirando] = useState(false);

  const interativo = !modoEdicao && !somentePrevia;

  const iniciarDrag = (
    bloco: 'analogico' | 'acoes_toque',
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    if (!modoEdicao || !onArrastarBloco) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const orig = bloco === 'analogico' ? offsetAnalogico : offsetAcoes;
    dragEstado.current = {
      bloco,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: orig.x,
      origY: orig.y,
    };
  };

  const moverDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragEstado.current;
    if (!st || st.pointerId !== e.pointerId || !onArrastarBloco) return;
    e.stopPropagation();
    onArrastarBloco(st.bloco, {
      x: Math.round(st.origX + (e.clientX - st.startX)),
      y: Math.round(st.origY + (e.clientY - st.startY)),
    });
  };

  const encerrarDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragEstado.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragEstado.current = null;
  };

  const onStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (modoEdicao) {
      iniciarDrag('analogico', e);
      return;
    }
    if (!interativo || stickPointerId.current !== null) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    stickPointerId.current = e.pointerId;
    stickCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    atualizarStick(e.clientX, e.clientY);
  };

  const atualizarStick = (clientX: number, clientY: number) => {
    let dx = clientX - stickCenter.current.x;
    let dy = clientY - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > RAIO_MAX) {
      dx = (dx / dist) * RAIO_MAX;
      dy = (dy / dist) * RAIO_MAX;
    }
    setKnobOffset({ x: dx, y: dy });
    // Y invertido: arrastar para cima = andar para frente (+1)
    controlesRef.current?.definirAnalogicoToque(dx / RAIO_MAX, -dy / RAIO_MAX);
  };

  const onStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (modoEdicao) {
      moverDrag(e);
      return;
    }
    if (!interativo || stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    atualizarStick(e.clientX, e.clientY);
  };

  const onStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (modoEdicao) {
      encerrarDrag(e);
      return;
    }
    if (!interativo || stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    stickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    controlesRef.current?.definirAnalogicoToque(0, 0);
  };

  const onAimDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interativo) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    controlesRef.current?.iniciarMiraToque(e.pointerId, e.clientX, e.clientY);
  };

  const onAimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interativo) return;
    controlesRef.current?.moverMiraToque(e.pointerId, e.clientX, e.clientY);
  };

  const onAimUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interativo) return;
    controlesRef.current?.encerrarMiraToque(e.pointerId);
  };

  const onFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!interativo) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setAtirando(true);
    controlesRef.current?.definirTiroToque(true);
  };

  const onFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!interativo) return;
    e.stopPropagation();
    setAtirando(false);
    controlesRef.current?.definirTiroToque(false);
  };

  const onSlideDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!interativo) return;
    e.stopPropagation();
    controlesRef.current?.acionarDeslizeToque();
  };

  const onAdsDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!interativo) return;
    e.stopPropagation();
    controlesRef.current?.definirMiraAdsToque(!mirandoAds);
  };

  const stickStyle: React.CSSProperties = {
    bottom: `calc(env(safe-area-inset-bottom, 0px) + ${margemPx}px)`,
    left: inverterLados ? undefined : `calc(env(safe-area-inset-left, 0px) + ${margemPx}px)`,
    right: inverterLados ? `calc(env(safe-area-inset-right, 0px) + ${margemPx}px)` : undefined,
    opacity: opacidade,
    transform: `translate(${offsetAnalogico.x}px, ${offsetAnalogico.y}px) scale(${escala})`,
    transformOrigin: inverterLados ? 'bottom right' : 'bottom left',
  };

  const acoesStyle: React.CSSProperties = {
    bottom: `calc(env(safe-area-inset-bottom, 0px) + ${margemPx}px)`,
    right: inverterLados ? undefined : `calc(env(safe-area-inset-right, 0px) + ${margemPx}px)`,
    left: inverterLados ? `calc(env(safe-area-inset-left, 0px) + ${margemPx}px)` : undefined,
    opacity: opacidade,
    transform: `translate(${offsetAcoes.x}px, ${offsetAcoes.y}px) scale(${escala})`,
    transformOrigin: inverterLados ? 'bottom left' : 'bottom right',
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20"
      data-testid="touch-controls"
      data-touch-handed={inverterLados ? 'canhoto' : 'destro'}
    >
      {/* Zona de mira (lado oposto ao analógico) */}
      {interativo && (
        <div
          onPointerDown={onAimDown}
          onPointerMove={onAimMove}
          onPointerUp={onAimUp}
          onPointerCancel={onAimUp}
          aria-label="Área de mira"
          className={`pointer-events-auto absolute top-16 bottom-0 w-1/2 touch-none ${
            inverterLados ? 'left-0' : 'right-0'
          }`}
        />
      )}

      {/* Analógico virtual */}
      <div
        onPointerDown={onStickDown}
        onPointerMove={onStickMove}
        onPointerUp={onStickUp}
        onPointerCancel={onStickUp}
        aria-label="Analógico de movimento"
        style={stickStyle}
        data-testid="touch-stick"
        className={`absolute flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 bg-black/35 sm:h-32 sm:w-32 ${
          somentePrevia ? 'pointer-events-none' : 'pointer-events-auto'
        } ${
          modoEdicao
            ? 'cursor-grab border-dashed border-amber-300 active:cursor-grabbing'
            : 'border-red-500/45'
        }`}
      >
        {modoEdicao && (
          <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#14090c]/95 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-amber-300 uppercase">
            Analógico
          </span>
        )}
        <div className="pointer-events-none h-20 w-20 rounded-full border border-red-400/20" />
        <div
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
          className="pointer-events-none absolute h-12 w-12 rounded-full border-2 border-red-300/80 bg-red-600/60 shadow-[0_0_16px_rgba(239,68,68,0.45)]"
        />
      </div>

      {/* Botões de ação: troca rápida, MIRA (ADS), DESLIZE e TIRO */}
      <div
        onPointerDown={modoEdicao ? (e) => iniciarDrag('acoes_toque', e) : undefined}
        onPointerMove={modoEdicao ? moverDrag : undefined}
        onPointerUp={modoEdicao ? encerrarDrag : undefined}
        onPointerCancel={modoEdicao ? encerrarDrag : undefined}
        style={acoesStyle}
        data-testid="touch-actions"
        className={`absolute flex flex-col gap-2.5 ${
          somentePrevia ? 'pointer-events-none' : 'pointer-events-auto'
        } ${inverterLados ? 'items-start' : 'items-end'} ${
          modoEdicao ? 'cursor-grab rounded-xl border-2 border-dashed border-amber-300 p-1.5 touch-none active:cursor-grabbing' : ''
        }`}
      >
        {modoEdicao && (
          <span className="pointer-events-none absolute -top-5 right-0 whitespace-nowrap bg-[#14090c]/95 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-amber-300 uppercase">
            Botões de Ação
          </span>
        )}

        {mostrarTrocaArma && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Trocar arma"
            onPointerDown={(e) => {
              if (!interativo) return;
              e.stopPropagation();
              onTrocarArma();
            }}
            className={`industrial-clip-sm border border-red-400/55 bg-black/58 px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.16em] text-stone-100 uppercase active:scale-95 ${
              modoEdicao ? 'pointer-events-none' : ''
            }`}
          >
            ARMA · {armaCodigo}
          </button>
        )}

        <div className={`flex items-end gap-2.5 sm:gap-3.5 ${inverterLados ? 'flex-row-reverse' : 'flex-row'}`}>
          {mostrarAds && (
            <button
              type="button"
              tabIndex={-1}
              aria-label={mirandoAds ? 'Desativar mira precisa' : 'Ativar mira precisa'}
              aria-pressed={mirandoAds}
              onPointerDown={onAdsDown}
              className={`flex h-14 w-14 touch-none flex-col items-center justify-center rounded-full border-2 font-mono text-[9px] font-bold tracking-wider uppercase transition-transform active:scale-95 sm:h-[60px] sm:w-[60px] sm:text-[10px] ${
                modoEdicao ? 'pointer-events-none' : ''
              } ${
                mirandoAds
                  ? 'border-amber-300 bg-amber-500/35 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                  : 'border-red-400/55 bg-black/50 text-stone-200'
              }`}
            >
              MIRA
            </button>
          )}

          {mostrarDeslize && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Deslizar"
              onPointerDown={onSlideDown}
              className={`relative flex h-[68px] w-[68px] touch-none flex-col items-center justify-center overflow-hidden rounded-full border-2 font-mono text-[9px] font-bold tracking-wide uppercase transition-transform active:scale-95 sm:h-[74px] sm:w-[74px] sm:text-[10px] ${
                modoEdicao ? 'pointer-events-none' : ''
              } ${
                deslizando
                  ? 'border-amber-300 bg-amber-500/40 text-amber-100'
                  : recargaDeslizeFracao > 0
                    ? 'border-stone-500/60 bg-black/55 text-stone-400'
                    : 'border-red-400/70 bg-black/50 text-red-100'
              }`}
            >
              {recargaDeslizeFracao > 0 && (
                <div
                  className="pointer-events-none absolute right-0 bottom-0 left-0 bg-red-500/25"
                  style={{ height: `${Math.round(recargaDeslizeFracao * 100)}%` }}
                />
              )}
              <span className="relative z-10">DESLIZE</span>
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            aria-label="Atirar"
            onPointerDown={onFireDown}
            onPointerUp={onFireUp}
            onPointerCancel={onFireUp}
            className={`flex h-20 w-20 touch-none items-center justify-center rounded-full border-2 font-mono text-xs font-bold tracking-widest uppercase transition-transform sm:h-24 sm:w-24 ${
              modoEdicao ? 'pointer-events-none' : ''
            } ${
              atirando
                ? 'scale-95 border-amber-200 bg-red-600/85 text-white shadow-[0_0_24px_rgba(255,70,50,0.65)]'
                : 'border-red-400/85 bg-red-700/60 text-red-50 shadow-[0_0_14px_rgba(220,38,38,0.4)]'
            }`}
          >
            TIRO
          </button>
        </div>
      </div>
    </div>
  );
}
