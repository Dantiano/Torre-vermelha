import { useRef, useState } from 'react';
import type { GerenciadorControles } from '../torre/controles';

interface Props {
  controlesRef: React.MutableRefObject<GerenciadorControles | null>;
  deslizando: boolean;
  recargaDeslizeFracao: number;
  mirandoAds: boolean;
  armaCodigo: string;
  onTrocarArma: () => void;
}

const RAIO_MAX = 46;

/**
 * Layout horizontal para Android (Galaxy S20 FE):
 * Analógico à esquerda, área de arrasto para mirar à direita,
 * botões dedicados de TIRO e DESLIZE com multi-touch independente.
 */
export function ControlesToque({
  controlesRef,
  deslizando,
  recargaDeslizeFracao,
  mirandoAds,
  armaCodigo,
  onTrocarArma,
}: Props) {
  const stickPointerId = useRef<number | null>(null);
  const stickCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [atirando, setAtirando] = useState(false);

  const onStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== null) return;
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
    if (stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    atualizarStick(e.clientX, e.clientY);
  };

  const onStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    stickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    controlesRef.current?.definirAnalogicoToque(0, 0);
  };

  const onAimDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    controlesRef.current?.iniciarMiraToque(e.pointerId, e.clientX, e.clientY);
  };

  const onAimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    controlesRef.current?.moverMiraToque(e.pointerId, e.clientX, e.clientY);
  };

  const onAimUp = (e: React.PointerEvent<HTMLDivElement>) => {
    controlesRef.current?.encerrarMiraToque(e.pointerId);
  };

  const onFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setAtirando(true);
    controlesRef.current?.definirTiroToque(true);
  };

  const onFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setAtirando(false);
    controlesRef.current?.definirTiroToque(false);
  };

  const onSlideDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    controlesRef.current?.acionarDeslizeToque();
  };

  const onAdsDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    controlesRef.current?.definirMiraAdsToque(!mirandoAds);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20" data-testid="touch-controls">
      {/* Zona de mira à direita (arrastar para girar câmera) */}
      <div
        onPointerDown={onAimDown}
        onPointerMove={onAimMove}
        onPointerUp={onAimUp}
        onPointerCancel={onAimUp}
        aria-label="Área de mira"
        className="pointer-events-auto absolute top-16 right-0 bottom-0 w-1/2 touch-none"
      />

      {/* Analógico virtual esquerdo */}
      <div
        onPointerDown={onStickDown}
        onPointerMove={onStickMove}
        onPointerUp={onStickUp}
        onPointerCancel={onStickUp}
        aria-label="Analógico de movimento"
        className="pointer-events-auto absolute bottom-5 left-5 flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-red-500/45 bg-black/35 sm:bottom-7 sm:left-7 sm:h-32 sm:w-32"
      >
        <div className="pointer-events-none h-20 w-20 rounded-full border border-red-400/20" />
        <div
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
          className="pointer-events-none absolute h-12 w-12 rounded-full border-2 border-red-300/80 bg-red-600/60 shadow-[0_0_16px_rgba(239,68,68,0.45)]"
        />
      </div>

      {/* Botões de ação à direita: troca rápida, MIRA (ADS), DESLIZE e TIRO */}
      <div className="pointer-events-auto absolute right-5 bottom-5 flex flex-col items-end gap-2.5 sm:right-7 sm:bottom-7">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Trocar arma"
          onPointerDown={(e) => {
            e.stopPropagation();
            onTrocarArma();
          }}
          className="industrial-clip-sm border border-red-400/55 bg-black/58 px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.16em] text-stone-100 uppercase active:scale-95"
        >
          ARMA · {armaCodigo}
        </button>

        <div className="flex items-end gap-2.5 sm:gap-3.5">
        <button
          type="button"
          tabIndex={-1}
          aria-label={mirandoAds ? 'Desativar mira precisa' : 'Ativar mira precisa'}
          aria-pressed={mirandoAds}
          onPointerDown={onAdsDown}
          className={`flex h-14 w-14 touch-none flex-col items-center justify-center rounded-full border-2 font-mono text-[9px] font-bold tracking-wider uppercase transition-transform active:scale-95 sm:h-[60px] sm:w-[60px] sm:text-[10px] ${
            mirandoAds
              ? 'border-amber-300 bg-amber-500/35 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
              : 'border-red-400/55 bg-black/50 text-stone-200'
          }`}
        >
          MIRA
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Deslizar"
          onPointerDown={onSlideDown}
          className={`relative flex h-[68px] w-[68px] touch-none flex-col items-center justify-center overflow-hidden rounded-full border-2 font-mono text-[9px] font-bold tracking-wide uppercase transition-transform active:scale-95 sm:h-[74px] sm:w-[74px] sm:text-[10px] ${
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

        <button
          type="button"
          tabIndex={-1}
          aria-label="Atirar"
          onPointerDown={onFireDown}
          onPointerUp={onFireUp}
          onPointerCancel={onFireUp}
          className={`flex h-20 w-20 touch-none items-center justify-center rounded-full border-2 font-mono text-xs font-bold tracking-widest uppercase transition-transform sm:h-24 sm:w-24 ${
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
