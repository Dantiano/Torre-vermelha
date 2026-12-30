import { useState } from 'react';
import {
  Camera,
  Gauge,
  Gamepad2,
  LayoutGrid,
  Move,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CORES_RETICULO_HEX,
  ConfiguracoesJogo,
  CorReticulo,
  EstiloReticulo,
  LadoViewmodel,
  LimiteFps,
  ModoControlesToque,
  NivelNeblina,
  PlataformaHud,
  PosicaoArmaHud,
  PosicaoCalorHud,
  PosicaoVidaHud,
  PresetGrafico,
  PresetHud,
  QualidadeParticulas,
  QualidadeSombras,
  detectarPlataformaHud,
  obterPresetHudPorPlataforma,
} from '../torre/configuracoes';
import { BotaoExportarLog } from './BotaoExportarLog';

export type AbaConfig = 'camera' | 'controles' | 'graficos' | 'desempenho' | 'hud' | 'jogabilidade';

interface Props {
  config: ConfiguracoesJogo;
  emPartida: boolean;
  abaInicial?: AbaConfig;
  onAtualizar: <K extends keyof ConfiguracoesJogo>(chave: K, valor: ConfiguracoesJogo[K]) => void;
  onAplicarPreset: (preset: Exclude<PresetGrafico, 'personalizado'>) => void;
  onAplicarPresetHud: (preset: Exclude<PresetHud, 'personalizado'>) => void;
  onRedefinirHud: () => void;
  onAbrirEditorHud: () => void;
  onAbaMudar?: (aba: AbaConfig) => void;
  onGerarLog: () => string;
  onAbrirDrive: () => void;
  onRestaurar: () => void;
  onFechar: () => void;
}

const ABAS: readonly { id: AbaConfig; label: string; Icone: typeof Camera }[] = [
  { id: 'camera', label: 'Câmera', Icone: Camera },
  { id: 'controles', label: 'Controles', Icone: Gamepad2 },
  { id: 'graficos', label: 'Gráficos', Icone: Sparkles },
  { id: 'desempenho', label: 'Desempenho', Icone: Gauge },
  { id: 'hud', label: 'HUD', Icone: LayoutGrid },
  { id: 'jogabilidade', label: 'Jogabilidade', Icone: SlidersHorizontal },
];

function LinhaSlider({
  id,
  label,
  valorTexto,
  min,
  max,
  step,
  value,
  dica,
  onChange,
}: {
  id: string;
  label: string;
  valorTexto: string;
  min: number;
  max: number;
  step: number;
  value: number;
  dica?: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="border-b border-red-500/15 py-2.5 last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <label
          htmlFor={id}
          className="font-mono text-[11px] font-bold tracking-[0.14em] text-stone-200 uppercase"
        >
          {label}
        </label>
        <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
          {valorTexto}
        </span>
      </div>
      {dica && <p className="mt-0.5 text-[11px] leading-snug text-stone-400">{dica}</p>}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 h-2 w-full cursor-pointer appearance-none bg-stone-800 accent-red-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
      />
    </div>
  );
}

function LinhaToggle({
  label,
  ativo,
  dica,
  onToggle,
}: {
  label: string;
  ativo: boolean;
  dica?: string;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-red-500/15 py-2.5 last:border-b-0">
      <div className="min-w-0">
        <div className="font-mono text-[11px] font-bold tracking-[0.14em] text-stone-200 uppercase">
          {label}
        </div>
        {dica && <p className="mt-0.5 text-[11px] leading-snug text-stone-400">{dica}</p>}
      </div>
      <button
        type="button"
        aria-pressed={ativo}
        onClick={onToggle}
        className={`industrial-clip-sm shrink-0 border px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.14em] uppercase transition-colors whitespace-nowrap ${
          ativo
            ? 'border-amber-300/85 bg-red-600/80 text-white'
            : 'border-stone-600 bg-stone-900/90 text-stone-400 hover:border-stone-400 hover:text-stone-200'
        }`}
      >
        {ativo ? 'Ligado' : 'Desligado'}
      </button>
    </div>
  );
}

function GrupoOpcoes<T extends string | number>({
  label,
  opcoes,
  valor,
  dica,
  onSelect,
}: {
  label: string;
  opcoes: readonly { id: T; texto: string }[];
  valor: T;
  dica?: string;
  onSelect: (id: T) => void;
}) {
  return (
    <div className="border-b border-red-500/15 py-2.5 last:border-b-0">
      <div className="font-mono text-[11px] font-bold tracking-[0.14em] text-stone-200 uppercase">
        {label}
      </div>
      {dica && <p className="mt-0.5 text-[11px] leading-snug text-stone-400">{dica}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {opcoes.map((op) => {
          const ativo = op.id === valor;
          return (
            <button
              key={String(op.id)}
              type="button"
              aria-pressed={ativo}
              onClick={() => onSelect(op.id)}
              className={`industrial-clip-sm border px-2.5 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] uppercase transition-colors whitespace-nowrap ${
                ativo
                  ? 'border-amber-300/90 bg-red-600/85 text-white'
                  : 'border-stone-700 bg-stone-900/85 text-stone-300 hover:border-red-400/60 hover:text-white'
              }`}
            >
              {op.texto}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PainelConfiguracoes({
  config,
  emPartida,
  abaInicial = 'camera',
  onAtualizar,
  onAplicarPreset,
  onAplicarPresetHud,
  onRedefinirHud,
  onAbrirEditorHud,
  onAbaMudar,
  onGerarLog,
  onAbrirDrive,
  onRestaurar,
  onFechar,
}: Props) {
  const [aba, setAba] = useState<AbaConfig>(abaInicial);
  const [confirmarReset, setConfirmarReset] = useState(false);

  const trocarAba = (novaAba: AbaConfig) => {
    setAba(novaAba);
    onAbaMudar?.(novaAba);
  };

  const detectarEAplicarPlataforma = () => {
    const toque =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);
    const gamepadAtivo =
      typeof navigator !== 'undefined' &&
      typeof navigator.getGamepads === 'function' &&
      Array.from(navigator.getGamepads()).some((g) => Boolean(g && g.connected));
    const plataforma = detectarPlataformaHud({
      largura: typeof window !== 'undefined' ? window.innerWidth : 1280,
      altura: typeof window !== 'undefined' ? window.innerHeight : 720,
      toque,
      gamepadAtivo,
    });
    onAplicarPresetHud(obterPresetHudPorPlataforma(plataforma));
  };

  const redefinirCameraArma = () => {
    onAtualizar('fovBase', 74);
    onAtualizar('fovDinamico', true);
    onAtualizar('fovAdsZoom', 1.0);
    onAtualizar('vmOffsetX', 0);
    onAtualizar('vmOffsetY', 0);
    onAtualizar('vmOffsetZ', 0);
    onAtualizar('vmEscala', 1.0);
    onAtualizar('vmLado', 'direita');
    onAtualizar('vmOscilacao', 1.0);
  };

  const painelNaDireita = emPartida && config.vmLado === 'esquerda';

  const rotuloPresetHud: Record<PresetHud, string> = {
    padrao: 'Padrão',
    compacto: 'Compacto',
    celular: 'Celular',
    controle_tv: 'Controle / TV',
    minimalista: 'Minimalista',
    personalizado: 'Personalizado',
  };

  const rotuloPlataforma: Record<PlataformaHud, string> = {
    desktop: 'Desktop',
    celular: 'Celular',
    tablet: 'Tablet',
    tv: 'Controle / TV',
  };

  const plataformaAtual: PlataformaHud =
    typeof window === 'undefined'
      ? 'desktop'
      : detectarPlataformaHud({
          largura: window.innerWidth,
          altura: window.innerHeight,
          toque: window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window,
          gamepadAtivo:
            typeof navigator !== 'undefined' &&
            typeof navigator.getGamepads === 'function' &&
            Array.from(navigator.getGamepads()).some((g) => Boolean(g && g.connected)),
        });

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center p-3 sm:p-5 ${
        aba === 'hud'
          ? 'justify-center bg-black/22'
          : emPartida
            ? painelNaDireita
              ? 'justify-end bg-black/22'
              : 'justify-start bg-black/22'
            : 'justify-center bg-black/68 md:justify-start md:pl-10'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Configurações do jogo"
      data-testid="settings-panel"
    >
      <div
        className={`industrial-panel industrial-clip flex w-full max-w-[656px] flex-col overflow-hidden ${
          aba === 'hud' ? 'max-h-[76vh]' : 'max-h-[90vh]'
        }`}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-3 border-b border-red-500/30 bg-[#180c0f]/95 px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-xl font-bold tracking-[0.16em] text-stone-100 uppercase sm:text-2xl">
              Configurações
            </h2>
            <p className="font-mono text-[10px] tracking-[0.16em] text-red-300/80 uppercase">
              {emPartida
                ? painelNaDireita
                  ? 'Prévia 3D ao vivo à esquerda · Salvo automaticamente'
                  : 'Prévia 3D ao vivo à direita · Salvo automaticamente'
                : 'Salvo automaticamente neste navegador'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar configurações"
            onClick={onFechar}
            className="flex h-9 w-9 shrink-0 items-center justify-center border border-red-500/40 bg-black/60 text-stone-200 hover:border-red-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navegação de abas */}
        <div
          role="tablist"
          aria-label="Categorias de configuração"
          className="flex gap-1 overflow-x-auto border-b border-red-500/25 bg-[#11080a]/95 px-3 py-2 sm:justify-between sm:px-4"
        >
          {ABAS.map(({ id, label, Icone }) => {
            const ativa = aba === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={ativa}
                onClick={() => trocarAba(id)}
                className={`industrial-clip-sm flex shrink-0 items-center gap-1 border px-2 py-1.5 font-mono text-[9.5px] font-bold tracking-[0.06em] uppercase transition-colors whitespace-nowrap sm:gap-1.5 sm:px-2.5 sm:text-[10px] sm:tracking-[0.08em] ${
                  ativa
                    ? 'border-amber-300/85 bg-red-600/85 text-white'
                    : 'border-red-500/25 bg-black/45 text-stone-400 hover:border-red-400/55 hover:text-stone-100'
                }`}
              >
                <Icone className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Conteúdo rolável da aba ativa */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
          {aba === 'camera' && (
            <div>
              <LinhaSlider
                id="cfg-fov-base"
                label="Campo de Visão (FOV)"
                valorTexto={`${config.fovBase}°`}
                min={60}
                max={105}
                step={1}
                value={config.fovBase}
                dica="Ajusta a abertura da câmera. Valores altos ampliam a visão lateral."
                onChange={(v) => onAtualizar('fovBase', v)}
              />
              <LinhaToggle
                label="FOV Dinâmico"
                ativo={config.fovDinamico}
                dica="Expande o FOV ao deslizar, receber dano ou abater com Calor."
                onToggle={() => onAtualizar('fovDinamico', !config.fovDinamico)}
              />
              <LinhaSlider
                id="cfg-fov-ads"
                label="Zoom da Mira (ADS)"
                valorTexto={`${Math.round(config.fovAdsZoom * 100)}%`}
                min={0.7}
                max={1.2}
                step={0.05}
                value={config.fovAdsZoom}
                dica="Menos que 100% aproxima mais o alvo ao mirar."
                onChange={(v) => onAtualizar('fovAdsZoom', v)}
              />

              <div className="mt-3 border-t border-red-500/30 pt-2">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-red-300 uppercase">
                    Viewmodel (Posição da Arma)
                  </span>
                  <button
                    type="button"
                    onClick={redefinirCameraArma}
                    className="font-mono text-[10px] font-bold tracking-wider text-stone-400 uppercase hover:text-amber-300"
                  >
                    Redefinir posição
                  </button>
                </div>

                <GrupoOpcoes<LadoViewmodel>
                  label="Mão Dominante"
                  valor={config.vmLado}
                  opcoes={[
                    { id: 'direita', texto: 'Direita' },
                    { id: 'esquerda', texto: 'Esquerda' },
                  ]}
                  onSelect={(v) => onAtualizar('vmLado', v)}
                />
                <LinhaSlider
                  id="cfg-vm-x"
                  label="Posição Horizontal (X)"
                  valorTexto={`${config.vmOffsetX >= 0 ? '+' : ''}${config.vmOffsetX.toFixed(2)}`}
                  min={-0.12}
                  max={0.12}
                  step={0.01}
                  value={config.vmOffsetX}
                  onChange={(v) => onAtualizar('vmOffsetX', v)}
                />
                <LinhaSlider
                  id="cfg-vm-y"
                  label="Altura (Y)"
                  valorTexto={`${config.vmOffsetY >= 0 ? '+' : ''}${config.vmOffsetY.toFixed(2)}`}
                  min={-0.12}
                  max={0.12}
                  step={0.01}
                  value={config.vmOffsetY}
                  onChange={(v) => onAtualizar('vmOffsetY', v)}
                />
                <LinhaSlider
                  id="cfg-vm-z"
                  label="Profundidade (Z)"
                  valorTexto={`${config.vmOffsetZ >= 0 ? '+' : ''}${config.vmOffsetZ.toFixed(2)}`}
                  min={-0.15}
                  max={0.15}
                  step={0.01}
                  value={config.vmOffsetZ}
                  dica="Negativo afasta a arma da câmera; positivo aproxima."
                  onChange={(v) => onAtualizar('vmOffsetZ', v)}
                />
                <LinhaSlider
                  id="cfg-vm-escala"
                  label="Escala da Arma"
                  valorTexto={`${Math.round(config.vmEscala * 100)}%`}
                  min={0.75}
                  max={1.25}
                  step={0.01}
                  value={config.vmEscala}
                  onChange={(v) => onAtualizar('vmEscala', v)}
                />
                <LinhaSlider
                  id="cfg-vm-sway"
                  label="Oscilação em Movimento"
                  valorTexto={`${Math.round(config.vmOscilacao * 100)}%`}
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={config.vmOscilacao}
                  onChange={(v) => onAtualizar('vmOscilacao', v)}
                />
              </div>
            </div>
          )}

          {aba === 'controles' && (
            <div>
              <LinhaSlider
                id="cfg-sens-geral"
                label="Sensibilidade Geral"
                valorTexto={`${config.sensGeral.toFixed(2)}x`}
                min={0.4}
                max={2.5}
                step={0.05}
                value={config.sensGeral}
                onChange={(v) => onAtualizar('sensGeral', v)}
              />
              <LinhaSlider
                id="cfg-sens-ads"
                label="Sensibilidade em Mira (ADS)"
                valorTexto={`${config.sensAds.toFixed(2)}x`}
                min={0.3}
                max={1.5}
                step={0.05}
                value={config.sensAds}
                onChange={(v) => onAtualizar('sensAds', v)}
              />
              <LinhaSlider
                id="cfg-sens-h"
                label="Sensibilidade Horizontal (X)"
                valorTexto={`${config.sensHorizontal.toFixed(2)}x`}
                min={0.5}
                max={1.8}
                step={0.05}
                value={config.sensHorizontal}
                onChange={(v) => onAtualizar('sensHorizontal', v)}
              />
              <LinhaSlider
                id="cfg-sens-v"
                label="Sensibilidade Vertical (Y)"
                valorTexto={`${config.sensVertical.toFixed(2)}x`}
                min={0.5}
                max={1.8}
                step={0.05}
                value={config.sensVertical}
                onChange={(v) => onAtualizar('sensVertical', v)}
              />
              <LinhaToggle
                label="Inverter Eixo Vertical (Y)"
                ativo={config.inverterY}
                onToggle={() => onAtualizar('inverterY', !config.inverterY)}
              />
              <LinhaSlider
                id="cfg-deadzone"
                label="Zona Morta do Controle"
                valorTexto={`${Math.round(config.deadzoneGamepad * 100)}%`}
                min={0.05}
                max={0.35}
                step={0.01}
                value={config.deadzoneGamepad}
                dica="Evita movimento fantasma em analógicos desgastados."
                onChange={(v) => onAtualizar('deadzoneGamepad', v)}
              />
              <LinhaSlider
                id="cfg-acel-toque"
                label="Aceleração de Mira (Toque)"
                valorTexto={`${Math.round(config.aceleracaoToque * 100)}%`}
                min={0}
                max={1.0}
                step={0.05}
                value={config.aceleracaoToque}
                dica="0% desativa aceleração para giro linear na tela sensível ao toque."
                onChange={(v) => onAtualizar('aceleracaoToque', v)}
              />
              <GrupoOpcoes<ModoControlesToque>
                label="Botões de Toque na Tela"
                valor={config.controlesToqueAuto}
                opcoes={[
                  { id: 'auto', texto: 'Auto' },
                  { id: 'sempre', texto: 'Sempre' },
                  { id: 'oculto', texto: 'Oculto' },
                ]}
                onSelect={(v) => onAtualizar('controlesToqueAuto', v)}
              />
            </div>
          )}

          {aba === 'graficos' && (
            <div>
              <GrupoOpcoes<Exclude<PresetGrafico, 'personalizado'>>
                label={`Perfil Rápido · ${config.presetGrafico === 'personalizado' ? 'Personalizado' : config.presetGrafico}`}
                valor={config.presetGrafico === 'personalizado' ? ('__none__' as never) : config.presetGrafico}
                opcoes={[
                  { id: 'baixo', texto: 'Baixo' },
                  { id: 'medio', texto: 'Médio' },
                  { id: 'alto', texto: 'Alto' },
                  { id: 'ultra', texto: 'Ultra' },
                ]}
                onSelect={(p) => onAplicarPreset(p)}
              />

              <div className="mt-2 font-mono text-[10px] font-bold tracking-[0.2em] text-red-300 uppercase">
                Básicos
              </div>
              <LinhaSlider
                id="cfg-res-scale"
                label="Escala de Resolução"
                valorTexto={`${Math.round(config.escalaResolucao * 100)}%`}
                min={0.5}
                max={1.5}
                step={0.05}
                value={config.escalaResolucao}
                dica="Reduzir para 75% aumenta bastante o FPS em telas Full HD+."
                onChange={(v) => onAtualizar('escalaResolucao', v)}
              />
              <LinhaSlider
                id="cfg-brilho"
                label="Brilho / Exposição"
                valorTexto={`${config.brilhoExposicao.toFixed(2)}`}
                min={0.7}
                max={1.6}
                step={0.02}
                value={config.brilhoExposicao}
                onChange={(v) => onAtualizar('brilhoExposicao', v)}
              />
              <GrupoOpcoes<QualidadeSombras>
                label="Sombras Dinâmicas"
                valor={config.qualidadeSombras}
                opcoes={[
                  { id: 'desligado', texto: 'Desligado' },
                  { id: 'media', texto: 'Média' },
                  { id: 'alta', texto: 'Alta' },
                ]}
                onSelect={(v) => onAtualizar('qualidadeSombras', v)}
              />

              <div className="mt-3 font-mono text-[10px] font-bold tracking-[0.2em] text-red-300 uppercase">
                Avançados
              </div>
              <GrupoOpcoes<NivelNeblina>
                label="Neblina Atmosférica"
                valor={config.neblinaAtmosferica}
                opcoes={[
                  { id: 'desligado', texto: 'Desligado' },
                  { id: 'baixa', texto: 'Baixa' },
                  { id: 'normal', texto: 'Normal' },
                  { id: 'densa', texto: 'Densa' },
                ]}
                onSelect={(v) => onAtualizar('neblinaAtmosferica', v)}
              />
              <LinhaSlider
                id="cfg-reflexos"
                label="Reflexos de Ambiente"
                valorTexto={`${Math.round(config.reflexosAmbiente * 100)}%`}
                min={0}
                max={1.0}
                step={0.02}
                value={config.reflexosAmbiente}
                onChange={(v) => onAtualizar('reflexosAmbiente', v)}
              />
              <GrupoOpcoes<QualidadeParticulas>
                label="Densidade de Partículas"
                valor={config.efeitosParticulas}
                opcoes={[
                  { id: 'baixo', texto: 'Baixa' },
                  { id: 'medio', texto: 'Média' },
                  { id: 'alto', texto: 'Alta' },
                ]}
                onSelect={(v) => onAtualizar('efeitosParticulas', v)}
              />
              <LinhaToggle
                label="Luzes Pontuais Extras"
                ativo={config.luzesDinamicas}
                dica="Desligue para aliviar GPU móvel mantendo a luz principal do elevador."
                onToggle={() => onAtualizar('luzesDinamicas', !config.luzesDinamicas)}
              />
              <LinhaToggle
                label="Fumaça e Cones de Luz"
                ativo={config.fumacaCones}
                onToggle={() => onAtualizar('fumacaCones', !config.fumacaCones)}
              />
              <LinhaToggle
                label="Feixes Laser das Armas"
                ativo={config.feixesLaser}
                onToggle={() => onAtualizar('feixesLaser', !config.feixesLaser)}
              />
              <LinhaToggle
                label="Ragdoll Físico ao Abater"
                ativo={config.ragdollFisico}
                dica="Desligue para reduzir cálculos de física em abates consecutivos."
                onToggle={() => onAtualizar('ragdollFisico', !config.ragdollFisico)}
              />
            </div>
          )}

          {aba === 'desempenho' && (
            <div>
              <LinhaToggle
                label="Modo Economia (Android / S20 FE)"
                ativo={config.modoEconomia}
                dica="Aplica perfil leve (resolução 75%, sem sombras/fumaça/ragdoll) e fixa em até 60 FPS."
                onToggle={() => onAtualizar('modoEconomia', !config.modoEconomia)}
              />
              <GrupoOpcoes<LimiteFps>
                label="Limite de FPS"
                valor={config.limiteFps}
                dica="Fixar em 60 FPS ajuda a evitar aquecimento e quedas bruscas no celular."
                opcoes={[
                  { id: 0, texto: 'Ilimitado' },
                  { id: 30, texto: '30' },
                  { id: 60, texto: '60' },
                  { id: 90, texto: '90' },
                  { id: 120, texto: '120' },
                ]}
                onSelect={(v) => onAtualizar('limiteFps', v)}
              />
              <LinhaToggle
                label="Mostrar Contador de FPS"
                ativo={config.mostrarFps}
                onToggle={() => onAtualizar('mostrarFps', !config.mostrarFps)}
              />

              <div className="mt-3 border border-red-500/25 bg-black/45 p-3 text-xs leading-relaxed text-stone-300">
                <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-amber-300 uppercase">
                  Dica de Fluidez
                </p>
                <p className="mt-1">
                  Se notar aquecimento ou queda abaixo de 60 FPS no celular, reduza primeiro a{' '}
                  <strong className="text-stone-100">Escala de Resolução</strong> e desligue{' '}
                  <strong className="text-stone-100">Sombras</strong> e{' '}
                  <strong className="text-stone-100">Fumaça</strong> na aba Gráficos.
                </p>
              </div>
            </div>
          )}

          {aba === 'hud' && (
            <div data-testid="hud-settings-tab">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-red-500/25 pb-2.5">
                <div className="min-w-0">
                  <div className="font-mono text-[11px] font-bold tracking-[0.14em] text-stone-200 uppercase">
                    Perfil · <span className="text-amber-300">{rotuloPresetHud[config.presetHud]}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-400">
                    Plataforma detectada: <strong className="text-stone-200">{rotuloPlataforma[plataformaAtual]}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={detectarEAplicarPlataforma}
                    className="industrial-clip-sm border border-amber-300/65 bg-amber-500/15 px-2.5 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] text-amber-200 uppercase hover:bg-amber-500/25"
                  >
                    Auto ({rotuloPlataforma[plataformaAtual]})
                  </button>
                  <button
                    type="button"
                    onClick={onAbrirEditorHud}
                    data-testid="open-hud-editor"
                    className="industrial-clip-sm flex items-center gap-1.5 border border-red-400 bg-red-600/85 px-2.5 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] text-white uppercase hover:bg-red-500"
                  >
                    <Move className="h-3.5 w-3.5" />
                    <span>Arrastar na Tela</span>
                  </button>
                </div>
              </div>

              <GrupoOpcoes<Exclude<PresetHud, 'personalizado'>>
                label="Presets por Plataforma"
                valor={config.presetHud === 'personalizado' ? ('__none__' as never) : config.presetHud}
                dica="Ajusta escala, margem segura, opacidade e elementos para cada tipo de tela."
                opcoes={[
                  { id: 'padrao', texto: 'Padrão' },
                  { id: 'compacto', texto: 'Compacto' },
                  { id: 'celular', texto: 'Celular' },
                  { id: 'controle_tv', texto: 'Controle / TV' },
                  { id: 'minimalista', texto: 'Minimalista' },
                ]}
                onSelect={(p) => onAplicarPresetHud(p)}
              />

              <div className="mt-3 font-mono text-[10px] font-bold tracking-[0.2em] text-red-300 uppercase">
                Aparência Global
              </div>
              <LinhaSlider
                id="cfg-hud-escala"
                label="Escala do HUD"
                valorTexto={`${Math.round(config.hudEscala * 100)}%`}
                min={0.7}
                max={1.4}
                step={0.05}
                value={config.hudEscala}
                dica="Aumente em TVs e monitores grandes; reduza para liberar visão central."
                onChange={(v) => onAtualizar('hudEscala', v)}
              />
              <LinhaSlider
                id="cfg-hud-opacidade"
                label="Opacidade do HUD"
                valorTexto={`${Math.round(config.hudOpacidade * 100)}%`}
                min={0.35}
                max={1.0}
                step={0.05}
                value={config.hudOpacidade}
                onChange={(v) => onAtualizar('hudOpacidade', v)}
              />
              <LinhaSlider
                id="cfg-hud-margem"
                label="Margem Segura / Borda"
                valorTexto={`${config.hudMargemSegura} px`}
                min={0}
                max={48}
                step={2}
                value={config.hudMargemSegura}
                dica="Protege contra entalhes, cantos arredondados de celular e recorte de TV."
                onChange={(v) => onAtualizar('hudMargemSegura', v)}
              />

              <div className="mt-3 font-mono text-[10px] font-bold tracking-[0.2em] text-red-300 uppercase">
                Posicionamento dos Blocos
              </div>
              <GrupoOpcoes<PosicaoVidaHud>
                label="Vida e Abates"
                valor={config.hudPosicaoVida}
                opcoes={[
                  { id: 'topo_esq', texto: 'Topo Esq.' },
                  { id: 'base_esq', texto: 'Base Esq.' },
                  { id: 'topo_dir', texto: 'Topo Dir.' },
                ]}
                onSelect={(v) => onAtualizar('hudPosicaoVida', v)}
              />
              <GrupoOpcoes<PosicaoCalorHud>
                label="Indicador de Calor"
                valor={config.hudPosicaoCalor}
                opcoes={[
                  { id: 'topo_centro', texto: 'Topo Centro' },
                  { id: 'base_centro', texto: 'Base Centro' },
                  { id: 'acima_mira', texto: 'Acima da Mira' },
                ]}
                onSelect={(v) => onAtualizar('hudPosicaoCalor', v)}
              />
              <GrupoOpcoes<PosicaoArmaHud>
                label="Barra de Arma"
                valor={config.hudPosicaoArma}
                opcoes={[
                  { id: 'base_dir', texto: 'Base Dir.' },
                  { id: 'base_esq', texto: 'Base Esq.' },
                  { id: 'topo_dir', texto: 'Topo Dir.' },
                ]}
                onSelect={(v) => onAtualizar('hudPosicaoArma', v)}
              />

              <div className="mt-3 font-mono text-[10px] font-bold tracking-[0.2em] text-red-300 uppercase">
                Elementos Visíveis
              </div>
              <LinhaToggle
                label="Barra de Vida"
                ativo={config.hudMostrarVida}
                onToggle={() => onAtualizar('hudMostrarVida', !config.hudMostrarVida)}
              />
              <LinhaToggle
                label="Contador de Abates"
                ativo={config.hudMostrarAbates}
                onToggle={() => onAtualizar('hudMostrarAbates', !config.hudMostrarAbates)}
              />
              <LinhaToggle
                label="Barra de Calor"
                ativo={config.hudMostrarCalor}
                onToggle={() => onAtualizar('hudMostrarCalor', !config.hudMostrarCalor)}
              />
              <LinhaToggle
                label="Barra do Arsenal"
                ativo={config.hudMostrarArma}
                dica="Opcional no celular, onde já existe o botão rápido de trocar arma."
                onToggle={() => onAtualizar('hudMostrarArma', !config.hudMostrarArma)}
              />
              <LinhaToggle
                label="Botões Utilitários no Topo"
                ativo={config.hudMostrarUtilitarios}
                dica="Em telas de toque mantém um botão compacto de pausa/configuração."
                onToggle={() => onAtualizar('hudMostrarUtilitarios', !config.hudMostrarUtilitarios)}
              />
              <LinhaToggle
                label="Nome do Inimigo na Mira"
                ativo={config.hudMostrarAlvoNome}
                onToggle={() => onAtualizar('hudMostrarAlvoNome', !config.hudMostrarAlvoNome)}
              />
              <LinhaToggle
                label="Contador de FPS"
                ativo={config.mostrarFps}
                onToggle={() => onAtualizar('mostrarFps', !config.mostrarFps)}
              />

              <div className="mt-3 font-mono text-[10px] font-bold tracking-[0.2em] text-red-300 uppercase">
                Controles de Toque (Celular / Tablet)
              </div>
              <GrupoOpcoes<ModoControlesToque>
                label="Exibição dos Botões de Toque"
                valor={config.controlesToqueAuto}
                opcoes={[
                  { id: 'auto', texto: 'Auto' },
                  { id: 'sempre', texto: 'Sempre' },
                  { id: 'oculto', texto: 'Oculto' },
                ]}
                onSelect={(v) => onAtualizar('controlesToqueAuto', v)}
              />
              <LinhaToggle
                label="Inverter Lados (Modo Canhoto)"
                ativo={config.toqueInverterLados}
                dica="Move o analógico para a direita e os botões de ação para a esquerda."
                onToggle={() => onAtualizar('toqueInverterLados', !config.toqueInverterLados)}
              />
              <LinhaSlider
                id="cfg-toque-escala"
                label="Escala dos Botões de Toque"
                valorTexto={`${Math.round(config.toqueEscala * 100)}%`}
                min={0.75}
                max={1.35}
                step={0.05}
                value={config.toqueEscala}
                onChange={(v) => onAtualizar('toqueEscala', v)}
              />
              <LinhaSlider
                id="cfg-toque-opacidade"
                label="Opacidade dos Controles de Toque"
                valorTexto={`${Math.round(config.toqueOpacidade * 100)}%`}
                min={0.35}
                max={1.0}
                step={0.05}
                value={config.toqueOpacidade}
                onChange={(v) => onAtualizar('toqueOpacidade', v)}
              />
              <LinhaSlider
                id="cfg-toque-margem"
                label="Margem da Borda (Toque)"
                valorTexto={`${config.toqueMargemBorda} px`}
                min={8}
                max={48}
                step={2}
                value={config.toqueMargemBorda}
                onChange={(v) => onAtualizar('toqueMargemBorda', v)}
              />
              <LinhaToggle
                label="Botão Mira (ADS)"
                ativo={config.toqueMostrarAds}
                onToggle={() => onAtualizar('toqueMostrarAds', !config.toqueMostrarAds)}
              />
              <LinhaToggle
                label="Botão Deslize"
                ativo={config.toqueMostrarDeslize}
                onToggle={() => onAtualizar('toqueMostrarDeslize', !config.toqueMostrarDeslize)}
              />
              <LinhaToggle
                label="Botão Trocar Arma"
                ativo={config.toqueMostrarTrocaArma}
                onToggle={() => onAtualizar('toqueMostrarTrocaArma', !config.toqueMostrarTrocaArma)}
              />

              <div className="mt-3 flex justify-end border-t border-red-500/20 pt-2.5">
                <button
                  type="button"
                  onClick={onRedefinirHud}
                  className="industrial-clip-sm flex items-center gap-1.5 border border-stone-600 bg-stone-900/90 px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.14em] text-stone-300 uppercase hover:border-amber-300 hover:text-amber-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Redefinir Somente HUD</span>
                </button>
              </div>
            </div>
          )}

          {aba === 'jogabilidade' && (
            <div>
              <LinhaToggle
                label="Mira Assistida"
                ativo={config.miraAssistida}
                dica="Desaceleração suave sobre inimigos e leve rastreio ao se mover."
                onToggle={() => onAtualizar('miraAssistida', !config.miraAssistida)}
              />
              <LinhaSlider
                id="cfg-assist-forca"
                label="Força da Mira Assistida"
                valorTexto={`${Math.round(config.forcaMiraAssistida * 100)}%`}
                min={0}
                max={1.5}
                step={0.05}
                value={config.forcaMiraAssistida}
                onChange={(v) => onAtualizar('forcaMiraAssistida', v)}
              />
              <LinhaSlider
                id="cfg-balanco-cam"
                label="Balanço da Câmera"
                valorTexto={`${Math.round(config.balancoCamera * 100)}%`}
                min={0}
                max={1.5}
                step={0.05}
                value={config.balancoCamera}
                dica="0% remove balanço de passos e inclinação lateral."
                onChange={(v) => onAtualizar('balancoCamera', v)}
              />
              <LinhaSlider
                id="cfg-tremor-cam"
                label="Tremor de Impacto / Tiro"
                valorTexto={`${Math.round(config.tremorCamera * 100)}%`}
                min={0}
                max={1.5}
                step={0.05}
                value={config.tremorCamera}
                onChange={(v) => onAtualizar('tremorCamera', v)}
              />

              <div className="mt-3 font-mono text-[10px] font-bold tracking-[0.2em] text-red-300 uppercase">
                Mira Central e Feedback
              </div>
              <GrupoOpcoes<EstiloReticulo>
                label="Estilo da Mira"
                valor={config.estiloReticulo}
                opcoes={[
                  { id: 'tatico', texto: 'Tático' },
                  { id: 'cruz', texto: 'Cruz' },
                  { id: 'ponto', texto: 'Ponto' },
                ]}
                onSelect={(v) => onAtualizar('estiloReticulo', v)}
              />
              <div className="border-b border-red-500/15 py-2.5">
                <div className="font-mono text-[11px] font-bold tracking-[0.14em] text-stone-200 uppercase">
                  Cor da Mira
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(['vermelho', 'ambar', 'branco', 'verde'] as const).map((cor) => {
                    const ativo = config.corReticulo === cor;
                    const rotulo: Record<CorReticulo, string> = {
                      vermelho: 'Vermelho',
                      ambar: 'Âmbar',
                      branco: 'Branco',
                      verde: 'Verde',
                    };
                    return (
                      <button
                        key={cor}
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => onAtualizar('corReticulo', cor)}
                        className={`industrial-clip-sm flex items-center gap-2 border px-2.5 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] uppercase transition-colors ${
                          ativo
                            ? 'border-amber-300/90 bg-red-600/80 text-white'
                            : 'border-stone-700 bg-stone-900/85 text-stone-300 hover:border-stone-500'
                        }`}
                      >
                        <span
                          className="inline-block h-2.5 w-2.5 border border-black/60"
                          style={{ backgroundColor: CORES_RETICULO_HEX[cor] }}
                          aria-hidden="true"
                        />
                        <span>{rotulo[cor]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <LinhaSlider
                id="cfg-ret-tam"
                label="Tamanho da Mira"
                valorTexto={`${Math.round(config.tamanhoReticulo * 100)}%`}
                min={0.7}
                max={1.5}
                step={0.05}
                value={config.tamanhoReticulo}
                onChange={(v) => onAtualizar('tamanhoReticulo', v)}
              />

              <LinhaToggle
                label="Número de Dano na Vida (-20)"
                ativo={config.mostrarDanoFlutuante}
                onToggle={() => onAtualizar('mostrarDanoFlutuante', !config.mostrarDanoFlutuante)}
              />
              <LinhaToggle
                label="Arco Direcional de Dano"
                ativo={config.indicadorDanoDirecional}
                onToggle={() => onAtualizar('indicadorDanoDirecional', !config.indicadorDanoDirecional)}
              />

              <div className="mt-3 font-mono text-[10px] font-bold tracking-[0.2em] text-red-300 uppercase">
                Áudio
              </div>
              <LinhaSlider
                id="cfg-vol-mestre"
                label="Volume Geral"
                valorTexto={config.mutado ? 'Mudo' : `${Math.round(config.volumeMestre * 100)}%`}
                min={0}
                max={1.0}
                step={0.05}
                value={config.volumeMestre}
                onChange={(v) => {
                  onAtualizar('volumeMestre', v);
                  if (v > 0 && config.mutado) onAtualizar('mutado', false);
                }}
              />
              <LinhaToggle
                label="Silenciar Som"
                ativo={config.mutado}
                onToggle={() => onAtualizar('mutado', !config.mutado)}
              />
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-red-500/30 bg-[#140a0d]/95 px-4 py-3 sm:px-5">
          {confirmarReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onRestaurar();
                  setConfirmarReset(false);
                }}
                className="industrial-clip-sm border border-amber-300 bg-amber-600/85 px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.14em] text-white uppercase hover:bg-amber-500"
              >
                Confirmar Restauração
              </button>
              <button
                type="button"
                onClick={() => setConfirmarReset(false)}
                className="px-2 py-1.5 font-mono text-[10px] font-bold tracking-wider text-stone-400 uppercase hover:text-stone-100"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmarReset(true)}
              className="flex items-center gap-1.5 px-2 py-1.5 font-mono text-[10px] font-bold tracking-[0.14em] text-stone-400 uppercase hover:text-amber-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restaurar Padrões</span>
            </button>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <BotaoExportarLog gerarLog={onGerarLog} onAbrirDrive={onAbrirDrive} compacto />
            <button
              type="button"
              onClick={onFechar}
              className="industrial-clip-sm border border-red-400 bg-red-600 px-5 py-2 font-display text-sm font-bold tracking-[0.16em] text-white uppercase hover:bg-red-500"
            >
              Concluir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
