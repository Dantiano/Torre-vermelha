import { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Gamepad2, Pause, Play, RotateCcw, Settings, Users, Volume2, VolumeX } from 'lucide-react';
import { MotorTorreVermelha, SnapshotHUD } from './torre/main';
import {
  ANDARES_CAMPANHA,
  BONUS_CURA_PROXIMO_ANDAR,
  CONFIG,
  CONFIG_CHEFE_5,
  IdAndar,
  formatarTempo,
  obterArsenalAtivo,
  obterConfigAndar,
  obterConfigArma,
} from './torre/regras';
import {
  CONFIG_PADRAO,
  CORES_RETICULO_HEX,
  ConfiguracoesJogo,
  IdBlocoHud,
  OffsetHud,
  PresetGrafico,
  PresetHud,
  clonarOffsetsHudPadrao,
} from './torre/configuracoes';

const ARSENAL_ETAPA_1 = obterArsenalAtivo();
import type { GerenciadorControles } from './torre/controles';
import { ControlesToque } from './components/ControlesToque';
import type { User } from 'firebase/auth';
import { AbaConfig, PainelConfiguracoes } from './components/PainelConfiguracoes';
import { BotaoExportarLog } from './components/BotaoExportarLog';
import { PainelGoogleDrive } from './components/PainelGoogleDrive';
import { PainelCoop } from './components/PainelCoop';
import { googleSignInDrive, initDriveAuth, logoutDrive } from './torre/googleDrive';
import { ClienteCoopTorre, StatusConexaoCoop } from './torre/coopCliente';
import type { SnapshotSalaCoop } from './torre/coopProtocolo';

const HUD_INICIAL: SnapshotHUD = {
  estado: 'title',
  vida: CONFIG.vidaMaxima,
  abates: 0,
  abatesMeta: ANDARES_CAMPANHA[0].metaAbates,
  abatesEmMovimento: 0,
  inimigosAtivos: 0,
  calorPercentual: 0,
  calorMaximoPercentual: 0,
  calorNiveis: 0,
  calorProgressoDecaimento: 0,
  calorFlashSubida: 0,
  calorFlashQueda: 0,
  danoAtual: obterConfigArma('ar04').danoBase,
  danoRecebidoTotal: 0,
  emMovimento: false,
  deslizando: false,
  recargaDeslizeFracao: 0,
  flashDano: 0,
  ultimoAnguloDanoDeg: null,
  acertoFlash: 0,
  abateFlash: 0,
  criticoCalorFlash: 0,
  ultimoEventoCalor: '',
  tempoPartida: 0,
  fps: 60,
  miraAssistida: true,
  mirandoAds: false,
  lunetaAtiva: false,
  armaId: 'ar04',
  armaCodigo: 'AR-04',
  armaNome: 'Sentinela',
  armaCategoria: 'Rifle',
  armaProjeteis: 1,
  alvoNaMira: 'nenhum',
  alvoNaMiraNome: '',
  sensibilidadeMira: 1.0,
  mutado: false,
  avisoInimigoProximo: false,
  andarId: 'b1',
  andarNumero: 1,
  andarNome: ANDARES_CAMPANHA[0].nome,
  andarSubtitulo: ANDARES_CAMPANHA[0].subtitulo,
  andarEhChefe: false,
  andarCorHex: ANDARES_CAMPANHA[0].corDestaqueHex,
  proximoAndarId: 'datacenter',
  proximoAndarNome: 'Data Center',
  modoCampanha: true,
  chefeVida: CONFIG_CHEFE_5.vidaMax,
  chefeVidaMax: CONFIG_CHEFE_5.vidaMax,
  chefeFase: 'fechado',
  chefeAbertura: 0,
  chefeAvisoAtaque: false,
  config: CONFIG_PADRAO,
};

function detectarDispositivoToqueOuCompacto(): boolean {
  if (typeof window === 'undefined') return false;
  const temToque = window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
  const compacto = window.innerWidth <= 960 || window.innerHeight <= 540;
  return temToque || compacto;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const motorRef = useRef<MotorTorreVermelha | null>(null);
  const controlesRef = useRef<GerenciadorControles | null>(null);

  const [hud, setHud] = useState<SnapshotHUD>(HUD_INICIAL);
  const [vidaGhost, setVidaGhost] = useState<number>(CONFIG.vidaMaxima);
  const [configAberto, setConfigAberto] = useState<boolean>(false);
  const [abaConfig, setAbaConfig] = useState<AbaConfig>('camera');
  const [modoEdicaoHud, setModoEdicaoHud] = useState<boolean>(false);
  const [driveAberto, setDriveAberto] = useState<boolean>(false);
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveNeedsAuth, setDriveNeedsAuth] = useState<boolean>(true);
  const [driveLoggingIn, setDriveLoggingIn] = useState<boolean>(false);
  const [driveNotice, setDriveNotice] = useState<string | null>(null);
  const coopRef = useRef<ClienteCoopTorre | null>(null);
  const [coopAberto, setCoopAberto] = useState<boolean>(false);
  const [coopStatus, setCoopStatus] = useState<StatusConexaoCoop>('desconectado');
  const [coopSnapshot, setCoopSnapshot] = useState<SnapshotSalaCoop | null>(null);
  const [coopMeuId, setCoopMeuId] = useState<string | null>(null);
  const [coopErro, setCoopErro] = useState<string | null>(null);
  const [coopCodigoConvite, setCoopCodigoConvite] = useState<string>('');
  const [coopAviso, setCoopAviso] = useState<string | null>(null);
  const [viewportCompacto, setViewportCompacto] = useState<boolean>(() => detectarDispositivoToqueOuCompacto());
  const dragBlocoRef = useRef<{
    bloco: IdBlocoHud;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const mostrarToque =
    hud.config.controlesToqueAuto === 'sempre'
      ? true
      : hud.config.controlesToqueAuto === 'oculto'
        ? false
        : viewportCompacto;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const motor = new MotorTorreVermelha(container, (snap) => {
      setHud(snap);
    });
    motorRef.current = motor;
    controlesRef.current = motor.controles;

    const params = new URLSearchParams(window.location.search);
    const andarParam = params.get('andar');
    if (andarParam) {
      const cfg = obterConfigAndar(andarParam);
      motor.selecionarAndar(cfg.id);
    }
    const salaParam = params.get('sala');
    if (salaParam) {
      setCoopCodigoConvite(salaParam.toUpperCase().slice(0, 6));
      setCoopAberto(true);
    }
    if (params.get('autostart') === '1' && !salaParam) {
      motor.iniciarPartida(false, false);
    }

    const clienteCoop = new ClienteCoopTorre({
      onStatus: (st) => setCoopStatus(st),
      onEstado: (snap, meuId) => {
        setCoopSnapshot(snap);
        setCoopMeuId(meuId);
        setCoopErro(null);
        motor.aplicarEstadoCoop(snap, meuId);
        if (snap.fase === 'playing') {
          setCoopAberto(false);
        }
      },
      onEvento: (ev) => {
        motor.aplicarEventoCoop(ev);
        if (ev.texto && (ev.evento === 'aviso' || ev.evento === 'reanimado')) {
          setCoopAviso(ev.texto);
          window.setTimeout(() => setCoopAviso((a) => (a === ev.texto ? null : a)), 3200);
        }
      },
      onErro: (msg) => setCoopErro(msg),
    });
    coopRef.current = clienteCoop;
    motor.definirCallbacksCoop({
      onEstadoJogador: (est) => clienteCoop.enviarEstadoJogador(est),
      onTiroJogador: (payload) => clienteCoop.enviarTiro(payload),
    });

    const onResize = () => {
      setViewportCompacto(detectarDispositivoToqueOuCompacto());
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      clienteCoop.sairSala();
      coopRef.current = null;
      motor.descartar();
      motorRef.current = null;
      controlesRef.current = null;
    };
  }, []);

  // Barra fantasma de dano (delayed trailing rally bar)
  useEffect(() => {
    if (hud.vida >= vidaGhost) {
      setVidaGhost(hud.vida);
      return;
    }
    const id = window.setTimeout(() => {
      setVidaGhost((prev) => Math.max(hud.vida, prev - 6));
    }, 110);
    return () => window.clearTimeout(id);
  }, [hud.vida, vidaGhost]);

  const iniciar = useCallback((e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    setConfigAberto(false);
    motorRef.current?.iniciarPartida(!mostrarToque);
  }, [mostrarToque]);

  const selecionarAndar = useCallback((id: IdAndar, e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    motorRef.current?.selecionarAndar(id);
  }, []);

  const avancarAndar = useCallback((e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    setConfigAberto(false);
    motorRef.current?.avancarProximoAndar(!mostrarToque);
  }, [mostrarToque]);

  const abrirConfiguracoes = useCallback((e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    if (hud.estado === 'playing') {
      motorRef.current?.pausar();
    }
    setConfigAberto(true);
  }, [hud.estado]);

  const atualizarConfig = useCallback(<K extends keyof ConfiguracoesJogo>(chave: K, valor: ConfiguracoesJogo[K]) => {
    motorRef.current?.atualizarConfiguracao(chave, valor);
  }, []);

  const aplicarPresetGrafico = useCallback((preset: Exclude<PresetGrafico, 'personalizado'>) => {
    motorRef.current?.definirPresetGrafico(preset);
  }, []);

  const aplicarPresetHud = useCallback((preset: Exclude<PresetHud, 'personalizado'>) => {
    motorRef.current?.definirPresetHud(preset);
  }, []);

  const redefinirHud = useCallback(() => {
    motorRef.current?.redefinirHud();
  }, []);

  const atualizarOffsetHud = useCallback((bloco: IdBlocoHud, offset: OffsetHud) => {
    motorRef.current?.atualizarOffsetHud(bloco, offset);
  }, []);

  const zerarOffsetsHud = useCallback(() => {
    motorRef.current?.atualizarConfiguracao('hudOffsets', clonarOffsetsHudPadrao());
  }, []);

  const abrirEditorHud = useCallback(() => {
    setConfigAberto(false);
    setModoEdicaoHud(true);
  }, []);

  const fecharEditorHud = useCallback(() => {
    setModoEdicaoHud(false);
    setAbaConfig('hud');
    setConfigAberto(true);
  }, []);

  const iniciarDragBloco = useCallback(
    (bloco: IdBlocoHud, e: React.PointerEvent<HTMLDivElement>) => {
      if (!modoEdicaoHud) return;
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const orig = hud.config.hudOffsets[bloco];
      dragBlocoRef.current = {
        bloco,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origX: orig.x,
        origY: orig.y,
      };
    },
    [hud.config.hudOffsets, modoEdicaoHud],
  );

  const moverDragBloco = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const st = dragBlocoRef.current;
      if (!st || st.pointerId !== e.pointerId) return;
      e.stopPropagation();
      atualizarOffsetHud(st.bloco, {
        x: Math.round(st.origX + (e.clientX - st.startX)),
        y: Math.round(st.origY + (e.clientY - st.startY)),
      });
    },
    [atualizarOffsetHud],
  );

  const encerrarDragBloco = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragBlocoRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragBlocoRef.current = null;
  }, []);

  const restaurarConfig = useCallback(() => {
    motorRef.current?.restaurarConfiguracoesPadrao();
  }, []);

  const gerarLogTxt = useCallback(() => motorRef.current?.gerarLogTxt() ?? '', []);

  // Autenticação do Google Drive (token exclusivamente em memória)
  useEffect(() => {
    return initDriveAuth(
      (user, token) => {
        setDriveUser(user);
        setDriveToken(token);
        setDriveNeedsAuth(false);
      },
      () => {
        setDriveUser(null);
        setDriveToken(null);
        setDriveNeedsAuth(true);
      }
    );
  }, []);

  const abrirDrive = useCallback(() => {
    setDriveNotice(null);
    setDriveAberto(true);
  }, []);

  const handleDriveSignIn = useCallback(async () => {
    setDriveLoggingIn(true);
    setDriveNotice(null);
    try {
      const res = await googleSignInDrive();
      setDriveUser(res.user);
      setDriveToken(res.accessToken);
      setDriveNeedsAuth(false);
    } catch {
      setDriveNotice('Login cancelado ou bloqueado. Permita pop-ups e tente novamente.');
    } finally {
      setDriveLoggingIn(false);
    }
  }, []);

  const handleDriveLogout = useCallback(async () => {
    await logoutDrive();
    setDriveUser(null);
    setDriveToken(null);
    setDriveNeedsAuth(true);
  }, []);

  const handleDriveSessionExpired = useCallback(() => {
    setDriveToken(null);
    setDriveNeedsAuth(true);
    setDriveNotice('Sua sessão do Google Drive expirou. Conecte-se novamente.');
  }, []);

  const handleRestaurarConfigDrive = useCallback((dados: unknown) => {
    motorRef.current?.aplicarConfiguracoesCompletas(dados);
  }, []);

  const abrirCoop = useCallback(() => {
    setCoopErro(null);
    setCoopAberto(true);
  }, []);

  const sairDaSalaCoop = useCallback(() => {
    coopRef.current?.sairSala();
    setCoopSnapshot(null);
    setCoopMeuId(null);
    setCoopErro(null);
    motorRef.current?.sairDoCoop();
  }, []);

  // Enter / Space inicia da tela título (exceto quando algum painel está aberto)
  useEffect(() => {
    if (hud.estado !== 'title' || configAberto || modoEdicaoHud || driveAberto || coopAberto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        motorRef.current?.iniciarPartida(!mostrarToque);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.estado, mostrarToque, configAberto, modoEdicaoHud, driveAberto, coopAberto]);

  // Escape fecha Co-op / Drive / Editor HUD / Configurações antes de afetar pausa/jogo e bloqueia atalhos de gameplay
  useEffect(() => {
    motorRef.current?.definirPainelConfigAberto(configAberto || modoEdicaoHud || driveAberto || coopAberto);
    if (!configAberto && !modoEdicaoHud && !driveAberto && !coopAberto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        if (coopAberto) {
          setCoopAberto(false);
        } else if (driveAberto) {
          setDriveAberto(false);
        } else if (modoEdicaoHud) {
          fecharEditorHud();
        } else {
          setConfigAberto(false);
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [configAberto, modoEdicaoHud, driveAberto, coopAberto, fecharEditorHud]);

  const calorAtivo = hud.calorPercentual > 0;
  const vidaCritica = hud.vida <= 20;
  const corReticuloBase = CORES_RETICULO_HEX[hud.config.corReticulo];
  const cfgHud = hud.config;
  const previaHudAtiva =
    modoEdicaoHud || (configAberto && (hud.estado === 'paused' || abaConfig === 'hud'));
  const exibirHud = hud.estado === 'playing' || previaHudAtiva;
  const somentePreviaHud = previaHudAtiva && !modoEdicaoHud;
  const margemHudPx = 12 + cfgHud.hudMargemSegura;
  const safeTop = `calc(env(safe-area-inset-top, 0px) + ${margemHudPx}px)`;
  const safeBottom = `calc(env(safe-area-inset-bottom, 0px) + ${margemHudPx}px)`;
  const safeLeft = `calc(env(safe-area-inset-left, 0px) + ${margemHudPx}px)`;
  const safeRight = `calc(env(safe-area-inset-right, 0px) + ${margemHudPx}px)`;
  const utilitariosVisiveis = cfgHud.hudMostrarUtilitarios || (hud.estado === 'playing' && mostrarToque);
  const topoDirBaseOffset = cfgHud.hudMostrarUtilitarios || cfgHud.mostrarFps ? 48 : 0;

  const offVida = cfgHud.hudOffsets.vida;
  const offCalor = cfgHud.hudOffsets.calor;
  const offArma = cfgHud.hudOffsets.arma;

  const styleVida: React.CSSProperties = {
    opacity: cfgHud.hudOpacidade,
    transform: `translate(${offVida.x}px, ${offVida.y}px) scale(${cfgHud.hudEscala})`,
    transformOrigin:
      cfgHud.hudPosicaoVida === 'base_esq'
        ? 'bottom left'
        : cfgHud.hudPosicaoVida === 'topo_dir'
          ? 'top right'
          : 'top left',
    top:
      cfgHud.hudPosicaoVida === 'base_esq'
        ? undefined
        : cfgHud.hudPosicaoVida === 'topo_dir'
          ? `calc(env(safe-area-inset-top, 0px) + ${margemHudPx + topoDirBaseOffset}px)`
          : safeTop,
    bottom: cfgHud.hudPosicaoVida === 'base_esq' ? safeBottom : undefined,
    left: cfgHud.hudPosicaoVida === 'topo_dir' ? undefined : safeLeft,
    right: cfgHud.hudPosicaoVida === 'topo_dir' ? safeRight : undefined,
  };

  const styleCalor: React.CSSProperties = {
    opacity: cfgHud.hudOpacidade,
    transform:
      cfgHud.hudPosicaoCalor === 'acima_mira'
        ? `translate(calc(-50% + ${offCalor.x}px), ${offCalor.y}px) scale(${cfgHud.hudEscala})`
        : `translate(calc(-50% + ${offCalor.x}px), ${offCalor.y}px) scale(${cfgHud.hudEscala})`,
    transformOrigin: cfgHud.hudPosicaoCalor === 'topo_centro' ? 'top center' : 'bottom center',
    left: '50%',
    top:
      cfgHud.hudPosicaoCalor === 'topo_centro'
        ? safeTop
        : cfgHud.hudPosicaoCalor === 'acima_mira'
          ? 'calc(50% - 110px)'
          : undefined,
    bottom: cfgHud.hudPosicaoCalor === 'base_centro' ? safeBottom : undefined,
  };

  const topoDirArmaExtra =
    cfgHud.hudPosicaoArma === 'topo_dir'
      ? topoDirBaseOffset +
        (cfgHud.hudPosicaoVida === 'topo_dir' && (cfgHud.hudMostrarVida || cfgHud.hudMostrarAbates)
          ? Math.round(98 * cfgHud.hudEscala)
          : 0)
      : 0;

  const styleArma: React.CSSProperties = {
    opacity: cfgHud.hudOpacidade,
    transform: `translate(${offArma.x}px, ${offArma.y}px) scale(${cfgHud.hudEscala})`,
    transformOrigin:
      cfgHud.hudPosicaoArma === 'base_esq'
        ? 'bottom left'
        : cfgHud.hudPosicaoArma === 'topo_dir'
          ? 'top right'
          : 'bottom right',
    top:
      cfgHud.hudPosicaoArma === 'topo_dir'
        ? `calc(env(safe-area-inset-top, 0px) + ${margemHudPx + topoDirArmaExtra}px)`
        : undefined,
    bottom: cfgHud.hudPosicaoArma === 'topo_dir' ? undefined : safeBottom,
    left: cfgHud.hudPosicaoArma === 'base_esq' ? safeLeft : undefined,
    right: cfgHud.hudPosicaoArma === 'base_esq' ? undefined : safeRight,
  };

  const styleUtilitarios: React.CSSProperties = {
    top: safeTop,
    right: safeRight,
    opacity: cfgHud.hudOpacidade,
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b0708]">
      {/* Canvas Three.js isolado de re-renders React */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* Vinheta de dano recebido / vida crítica */}
      <div
        className="damage-flash-overlay fixed inset-0 z-10"
        style={{
          opacity:
            hud.estado === 'playing'
              ? Math.max(hud.flashDano * 0.85, vidaCritica ? 0.34 : 0)
              : 0,
          background:
            'radial-gradient(circle at center, transparent 36%, rgba(220, 22, 18, 0.82) 100%)',
        }}
      />

      {/* Pulso periférico âmbar-dourado ao executar abate crítico com Calor */}
      <div
        className="damage-flash-overlay fixed inset-0 z-10"
        style={{
          opacity: hud.estado === 'playing' ? hud.criticoCalorFlash * 0.52 : 0,
          background:
            'radial-gradient(circle at center, transparent 48%, rgba(255, 178, 36, 0.58) 100%)',
        }}
      />

      {/* Aviso periférico sutil quando inimigo está telegrafando ataque corpo a corpo */}
      {hud.estado === 'playing' && hud.avisoInimigoProximo && (
        <div
          className="pointer-events-none fixed inset-0 z-10 border-2 border-amber-400/55"
          aria-hidden="true"
        />
      )}

      {/* TELA TÍTULO */}
      {hud.estado === 'title' && !previaHudAtiva && (
        <div
          className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-5 sm:p-9"
          style={{
            background:
              'linear-gradient(95deg, rgba(8, 3, 4, 0.80) 0%, rgba(8, 3, 4, 0.36) 46%, rgba(8, 3, 4, 0.08) 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="font-mono text-[11px] font-bold tracking-[0.26em] uppercase hud-text-shadow" style={{ color: hud.andarCorHex }}>
              EDIFÍCIO MERIDIANO · ANDAR 0{hud.andarNumero} · {hud.andarNome}
            </div>
            <div className="hidden font-mono text-[10px] font-bold tracking-[0.18em] text-stone-300/80 uppercase lg:block hud-text-shadow">
              B1 → Data Center → Arsenal → Escritórios → Chefe 5
            </div>
          </div>

          <div className="flex max-w-4xl flex-col items-start gap-4">
            {/* Emblema SVG customizado Torre Vermelha */}
            <svg
              viewBox="0 0 460 112"
              className="w-[220px] drop-shadow-[0_10px_28px_rgba(0,0,0,0.9)] sm:w-[270px] lg:w-[410px]"
              role="img"
              aria-label="Torre Vermelha"
            >
              <g>
                <polygon points="0,12 22,0 32,0 32,96 0,108" fill="#dc2626" />
                <polygon points="10,20 24,12 24,84 10,92" fill="#1b090b" />
                <rect x="14" y="28" width="6" height="10" fill="#ff5b4f" />
                <rect x="14" y="46" width="6" height="10" fill="#ff5b4f" />
                <rect x="14" y="64" width="6" height="10" fill="#ff5b4f" />
              </g>
              <text
                x="48"
                y="50"
                fill="#f8efec"
                fontFamily="Chakra Petch, sans-serif"
                fontSize="50"
                fontWeight="700"
                letterSpacing="5"
              >
                TORRE
              </text>
              <text
                x="48"
                y="98"
                fill="#ff4236"
                fontFamily="Chakra Petch, sans-serif"
                fontSize="44"
                fontWeight="700"
                letterSpacing="4"
              >
                VERMELHA
              </text>
              <line x1="48" y1="60" x2="365" y2="60" stroke="#dc2626" strokeWidth="2.5" strokeOpacity="0.85" />
            </svg>

            {/* Seletor de Andar / Chefe com prévia 3D ao vivo */}
            <div className="pointer-events-auto flex flex-col gap-1" data-testid="floor-selector">
              <div className="font-mono text-[9.5px] font-bold tracking-[0.18em] text-stone-300/85 uppercase hud-text-shadow lg:text-[10px]">
                Selecionar Andar · {hud.andarSubtitulo}
              </div>
              <div className="flex flex-wrap gap-1 sm:flex-nowrap lg:gap-1.5">
                {ANDARES_CAMPANHA.map((andar) => {
                  const ativo = andar.id === hud.andarId;
                  return (
                    <button
                      key={andar.id}
                      type="button"
                      aria-pressed={ativo}
                      aria-label={`Selecionar andar ${andar.numero} ${andar.nome}`}
                      data-floor-id={andar.id}
                      onClick={(e) => selecionarAndar(andar.id, e)}
                      className={`industrial-clip-sm whitespace-nowrap border px-2 py-1 font-mono text-[9.5px] font-bold tracking-[0.08em] uppercase transition-colors lg:px-3 lg:py-1.5 lg:text-[11px] lg:tracking-[0.12em] ${
                        ativo
                          ? 'bg-[#1a0d10]/95 text-white'
                          : 'border-stone-600/70 bg-[#12090b]/82 text-stone-300 hover:border-stone-300 hover:text-white'
                      }`}
                      style={ativo ? { borderColor: andar.corDestaqueHex, color: andar.corDestaqueHex } : undefined}
                    >
                      0{andar.numero} · {andar.nomeCurto}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:gap-3">
              <button
                type="button"
                data-start="true"
                onClick={iniciar}
                className="industrial-clip-sm pointer-events-auto flex items-center gap-2 border border-red-400 bg-red-600 px-5 py-2 font-display text-sm font-bold tracking-[0.18em] text-white uppercase shadow-[0_10px_30px_rgba(220,38,38,0.4)] transition-colors hover:bg-red-500 active:bg-red-700 lg:gap-3 lg:px-8 lg:py-3 lg:text-lg lg:tracking-[0.22em]"
              >
                <Play className="h-4 w-4 fill-current lg:h-5 lg:w-5" />
                <span>{hud.andarEhChefe ? 'Enfrentar Chefe' : `Iniciar · 0${hud.andarNumero}`}</span>
              </button>
              <button
                type="button"
                onClick={abrirCoop}
                data-testid="btn-open-coop"
                aria-label="Abrir modo Co-op online"
                className="industrial-clip-sm pointer-events-auto flex items-center gap-2 border border-sky-400/65 bg-[#0f1821]/90 px-3.5 py-2 font-display text-xs font-bold tracking-[0.14em] text-sky-200 uppercase transition-colors hover:border-sky-300 hover:text-white lg:gap-2.5 lg:px-5 lg:py-3 lg:text-sm lg:tracking-[0.18em]"
              >
                <Users className="h-4 w-4" />
                <span>{coopSnapshot ? `Co-op · ${coopSnapshot.codigo}` : 'Co-op'}</span>
              </button>
              <button
                type="button"
                onClick={abrirConfiguracoes}
                aria-label="Abrir configurações"
                className="industrial-clip-sm pointer-events-auto flex items-center gap-2 border border-red-500/50 bg-[#12090b]/88 px-3.5 py-2 font-display text-xs font-bold tracking-[0.14em] text-stone-100 uppercase transition-colors hover:border-amber-300/80 hover:text-amber-200 lg:gap-2.5 lg:px-5 lg:py-3 lg:text-sm lg:tracking-[0.18em]"
              >
                <Settings className="h-4 w-4" />
                <span>Configurações</span>
              </button>
              <div className="pointer-events-auto">
                <BotaoExportarLog gerarLog={gerarLogTxt} onAbrirDrive={abrirDrive} compacto />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[9.5px] tracking-wider text-stone-300/85 uppercase hud-text-shadow lg:text-[11px]">
            <span className="truncate">WASD Mover · 1-2 Trocar · Dir./V Mira · Clique/F Atirar · Shift/Espaço Deslizar</span>
            <span className="whitespace-nowrap" style={{ color: hud.andarCorHex }}>
              0{hud.andarNumero} {hud.andarNome} · {hud.andarSubtitulo}
            </span>
          </div>
        </div>
      )}

      {/* HUD ATIVO E PRÉVIA AO VIVO */}
      {exibirHud && (
        <div className="pointer-events-none fixed inset-0 z-20" data-testid="hud-root">
          {/* Luneta telescópica SR-20 "Alvorecer" em ADS (atrás dos clusters do HUD) */}
          {hud.estado === 'playing' && hud.lunetaAtiva && (
            <div
              className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center"
              data-testid="sniper-scope"
              style={{
                background:
                  'radial-gradient(circle at center, transparent 29%, rgba(6, 3, 4, 0.94) 31%, rgba(6, 3, 4, 0.96) 100%)',
              }}
              aria-hidden="true"
            >
              <svg viewBox="0 0 400 400" className="h-[72vmin] w-[72vmin]">
                <circle cx="200" cy="200" r="190" fill="none" stroke="#dc2626" strokeWidth="2.4" strokeOpacity="0.82" />
                <circle cx="200" cy="200" r="184" fill="none" stroke="#f5f5f4" strokeWidth="0.9" strokeOpacity="0.28" />
                <line x1="12" y1="200" x2="178" y2="200" stroke="#f8efec" strokeWidth="1.2" strokeOpacity="0.72" />
                <line x1="222" y1="200" x2="388" y2="200" stroke="#f8efec" strokeWidth="1.2" strokeOpacity="0.72" />
                <line x1="200" y1="12" x2="200" y2="178" stroke="#f8efec" strokeWidth="1.2" strokeOpacity="0.72" />
                <line x1="200" y1="222" x2="200" y2="388" stroke="#f8efec" strokeWidth="1.2" strokeOpacity="0.72" />
                <line x1="130" y1="194" x2="130" y2="206" stroke="#f87171" strokeWidth="1.1" />
                <line x1="160" y1="196" x2="160" y2="204" stroke="#f8efec" strokeWidth="1" />
                <line x1="240" y1="196" x2="240" y2="204" stroke="#f8efec" strokeWidth="1" />
                <line x1="270" y1="194" x2="270" y2="206" stroke="#f87171" strokeWidth="1.1" />
                <line x1="195" y1="236" x2="205" y2="236" stroke="#f87171" strokeWidth="1.1" />
                <line x1="193" y1="268" x2="207" y2="268" stroke="#f87171" strokeWidth="1.1" />
                <circle
                  cx="200"
                  cy="200"
                  r="3.2"
                  fill={hud.alvoNaMira === 'travado' ? '#fbbf24' : '#ff3b30'}
                />
              </svg>
            </div>
          )}

          {/* Cluster VIDA + ABATES */}
          {(cfgHud.hudMostrarVida || cfgHud.hudMostrarAbates) && (
            <div
              onPointerDown={(e) => iniciarDragBloco('vida', e)}
              onPointerMove={moverDragBloco}
              onPointerUp={encerrarDragBloco}
              onPointerCancel={encerrarDragBloco}
              style={styleVida}
              data-testid="hud-cluster-vida"
              data-position={cfgHud.hudPosicaoVida}
              className={`absolute z-10 flex flex-col gap-2 ${
                modoEdicaoHud
                  ? 'pointer-events-auto cursor-grab rounded border-2 border-dashed border-amber-300 p-1 touch-none active:cursor-grabbing'
                  : ''
              }`}
            >
              {modoEdicaoHud && (
                <span className="pointer-events-none absolute -top-5 left-0 whitespace-nowrap bg-[#14090c]/95 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-amber-300 uppercase">
                  Vida / Abates
                </span>
              )}

              {cfgHud.hudMostrarVida && (
                <div
                  className={`industrial-clip-sm relative border px-3 py-2 transition-colors sm:min-w-[184px] ${
                    hud.flashDano > 0.15
                      ? 'border-red-300 bg-[#3a090b]/92'
                      : 'border-red-500/40 bg-[#12090b]/85'
                  }`}
                  style={{
                    transform: hud.flashDano > 0.08 ? `translateX(${Math.round(hud.flashDano * 4)}px)` : undefined,
                  }}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-red-300/85 uppercase">
                      Vida
                    </span>
                    <span
                      data-testid="hud-hp"
                      className={`font-mono text-2xl leading-none font-bold tabular-nums sm:text-3xl ${
                        hud.flashDano > 0.25
                          ? 'text-white'
                          : vidaCritica
                            ? 'text-red-400'
                            : 'text-stone-100'
                      }`}
                    >
                      {hud.vida}
                    </span>
                  </div>
                  <div className="relative mt-1.5 h-2 w-full overflow-hidden bg-black/70">
                    <div
                      className="absolute inset-y-0 left-0 bg-amber-300/80 transition-[width] duration-150"
                      style={{ width: `${Math.max(0, Math.min(100, (vidaGhost / CONFIG.vidaMaxima) * 100))}%` }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 bg-red-500 transition-[width] duration-75"
                      style={{ width: `${Math.max(0, Math.min(100, (hud.vida / CONFIG.vidaMaxima) * 100))}%` }}
                    />
                  </div>

                  {hud.estado === 'playing' && hud.config.mostrarDanoFlutuante && hud.flashDano > 0.1 && (
                    <div
                      className="pointer-events-none absolute -right-12 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-red-300 tabular-nums hud-text-shadow"
                      style={{
                        opacity: Math.min(1, hud.flashDano * 1.4),
                        transform: `translateY(${Math.round((hud.flashDano - 1) * 14)}px)`,
                      }}
                    >
                      -{CONFIG.danoInimigo}
                    </div>
                  )}
                </div>
              )}

              {cfgHud.hudMostrarAbates && (
                <div className="flex flex-col gap-0.5 pl-1 hud-text-shadow">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-stone-300/80 uppercase">
                      {hud.andarEhChefe ? 'Chefe' : 'Abates'}
                    </span>
                    <span data-testid="hud-kills" className="font-mono text-xl font-bold text-stone-100 tabular-nums">
                      {hud.andarEhChefe ? `0${hud.andarNumero}` : `${hud.abates}/${hud.abatesMeta}`}
                    </span>
                  </div>
                  <div
                    data-testid="hud-floor-badge"
                    className="font-mono text-[10px] font-bold tracking-[0.16em] uppercase"
                    style={{ color: hud.andarCorHex }}
                  >
                    0{hud.andarNumero} · {hud.andarNome}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Cluster CALOR (sistema de recompensa por movimento) */}
          {cfgHud.hudMostrarCalor && (
            <div
              onPointerDown={(e) => iniciarDragBloco('calor', e)}
              onPointerMove={moverDragBloco}
              onPointerUp={encerrarDragBloco}
              onPointerCancel={encerrarDragBloco}
              style={styleCalor}
              data-testid="hud-cluster-calor"
              data-position={cfgHud.hudPosicaoCalor}
              className={`absolute z-10 flex flex-col items-center gap-1.5 ${
                modoEdicaoHud
                  ? 'pointer-events-auto cursor-grab rounded border-2 border-dashed border-amber-300 p-1 touch-none active:cursor-grabbing'
                  : ''
              }`}
            >
              {modoEdicaoHud && (
                <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#14090c]/95 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-amber-300 uppercase">
                  Calor
                </span>
              )}

              <div
                className={`industrial-clip-sm border px-2.5 py-1 transition-colors lg:px-3 lg:py-1.5 ${
                  hud.criticoCalorFlash > 0.15
                    ? 'border-amber-200 bg-[#3a1f0a]/92'
                    : calorAtivo
                      ? 'border-amber-400/70 bg-[#1e0c0a]/88'
                      : 'border-red-500/30 bg-[#12090b]/78'
                }`}
                style={{
                  transform: hud.criticoCalorFlash > 0.08 ? `scale(${1 + hud.criticoCalorFlash * 0.08})` : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2 lg:gap-3">
                  <span className="font-mono text-[10px] font-bold tracking-[0.22em] text-amber-300/90 uppercase">
                    Calor
                  </span>
                  <span
                    data-testid="hud-heat"
                    className={`font-mono text-base leading-none font-bold tabular-nums ${
                      hud.criticoCalorFlash > 0.2
                        ? 'text-amber-100'
                        : calorAtivo
                          ? 'text-amber-300'
                          : 'text-stone-300'
                    }`}
                  >
                    +{hud.calorPercentual}%
                  </span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      hud.criticoCalorFlash > 0.15 ? 'font-bold text-amber-200' : 'text-stone-400'
                    }`}
                  >
                    {hud.armaProjeteis > 1
                      ? `${hud.armaProjeteis}×${Math.round(hud.danoAtual / hud.armaProjeteis)} (${hud.danoAtual})`
                      : `${hud.danoAtual} DANO`}
                  </span>
                </div>
                <div className="mt-1 flex gap-1">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className={`h-1.5 w-6 transition-colors ${
                        idx < hud.calorNiveis
                          ? hud.criticoCalorFlash > 0.2 || idx >= 4
                            ? 'bg-amber-300'
                            : 'bg-red-500'
                          : 'bg-white/12'
                      }`}
                    />
                  ))}
                </div>
                {calorAtivo && (
                  <div className="mt-1 h-[3px] w-full overflow-hidden bg-black/70">
                    <div
                      className="h-full bg-red-400/85"
                      style={{
                        width: `${Math.max(0, Math.round((1 - hud.calorProgressoDecaimento) * 100))}%`,
                      }}
                    />
                  </div>
                )}
              </div>

              {hud.estado === 'playing' && hud.criticoCalorFlash > 0.1 && hud.ultimoEventoCalor && (
                <div
                  data-testid="hud-crit-callout"
                  className="industrial-clip-sm border border-amber-300/80 bg-[#2b1407]/90 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.18em] text-amber-200 uppercase"
                  style={{
                    opacity: Math.min(1, hud.criticoCalorFlash * 1.45),
                    transform: `translateY(${Math.round((1 - hud.criticoCalorFlash) * -6)}px)`,
                  }}
                >
                  {hud.ultimoEventoCalor}
                </div>
              )}
            </div>
          )}

          {/* Barra do Chefe Andar 5 (Sistema Central) */}
          {hud.andarEhChefe && hud.estado === 'playing' && (
            <div
              data-testid="boss-hp-bar"
              className="pointer-events-none fixed left-1/2 z-10 w-[min(360px,56vw)] -translate-x-1/2"
              style={{
                top:
                  cfgHud.hudPosicaoCalor === 'topo_centro' && cfgHud.hudMostrarCalor
                    ? `calc(env(safe-area-inset-top, 0px) + ${margemHudPx + 66 * cfgHud.hudEscala}px)`
                    : safeTop,
                opacity: cfgHud.hudOpacidade,
              }}
            >
              <div
                className={`industrial-clip-sm border px-3 py-1.5 transition-colors ${
                  hud.chefeAvisoAtaque
                    ? 'border-red-300 bg-[#32090b]/92'
                    : hud.chefeAbertura >= 0.45
                      ? 'border-[#ffd045] bg-[#1e1508]/90'
                      : 'border-red-500/45 bg-[#12090b]/86'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-xs font-bold tracking-[0.18em] text-stone-100 uppercase">
                    Sistema Central
                  </span>
                  <span
                    className={`font-mono text-[10px] font-bold tracking-[0.12em] uppercase ${
                      hud.chefeAbertura >= 0.45 ? 'text-[#ffd045]' : 'text-stone-400'
                    }`}
                  >
                    {hud.chefeAvisoAtaque
                      ? 'Disparo Iminente'
                      : hud.chefeAbertura >= 0.45
                        ? 'Pontos Fracos Expostos'
                        : 'Blindagem Fechada'}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden bg-black/75">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.chefeAbertura >= 0.45 ? 'bg-[#ffd045]' : 'bg-red-500'
                    }`}
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.chefeVida / Math.max(1, hud.chefeVidaMax)) * 100))}%`,
                    }}
                  />
                </div>
                <div className="mt-0.5 flex justify-end font-mono text-[9px] font-bold text-stone-300 tabular-nums">
                  {hud.chefeVida} / {hud.chefeVidaMax}
                </div>
              </div>
            </div>
          )}

          {/* Cluster superior direito: Botões utilitários + FPS (embaixo em telas estreitas para não cobrir Calor) */}
          {(utilitariosVisiveis || cfgHud.mostrarFps) && (
            <div
              style={styleUtilitarios}
              className={`absolute z-10 flex flex-col-reverse items-end gap-1 lg:flex-row lg:items-center lg:gap-1.5 ${
                somentePreviaHud || modoEdicaoHud ? 'pointer-events-none' : 'pointer-events-auto'
              }`}
            >
              {cfgHud.mostrarFps && (
                <div
                  data-testid="hud-fps"
                  className="font-mono text-[10px] font-bold tracking-wider text-stone-200/90 tabular-nums hud-text-shadow lg:mr-1 lg:text-xs"
                >
                  {hud.fps} FPS
                </div>
              )}

              <div className="flex items-center gap-1 lg:gap-1.5">
              {cfgHud.hudMostrarUtilitarios && (
                <>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={hud.miraAssistida ? 'Desativar mira assistida' : 'Ativar mira assistida'}
                    title={hud.miraAssistida ? 'Mira assistida: LIGADA [K]' : 'Mira assistida: DESLIGADA [K]'}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      motorRef.current?.alternarMiraAssistida();
                    }}
                    className={`flex h-8 w-8 items-center justify-center border lg:h-9 lg:w-9 ${
                      hud.miraAssistida
                        ? 'border-amber-400/75 bg-amber-500/20 text-amber-200'
                        : 'border-red-500/35 bg-[#12090b]/85 text-stone-400'
                    }`}
                  >
                    <Crosshair className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={mostrarToque ? 'Ocultar controles de toque' : 'Mostrar controles de toque'}
                    title="Controles de toque"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      atualizarConfig('controlesToqueAuto', mostrarToque ? 'oculto' : 'sempre');
                    }}
                    className={`flex h-8 w-8 items-center justify-center border lg:h-9 lg:w-9 ${
                      mostrarToque
                        ? 'border-red-400/75 bg-red-600/25 text-red-100'
                        : 'border-red-500/35 bg-[#12090b]/85 text-stone-300'
                    }`}
                  >
                    <Gamepad2 className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={hud.mutado ? 'Ativar som' : 'Silenciar som'}
                    title="Som [M]"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      motorRef.current?.alternarMudo();
                    }}
                    className="flex h-8 w-8 items-center justify-center border border-red-500/35 bg-[#12090b]/85 text-stone-200 hover:border-red-400 lg:h-9 lg:w-9"
                  >
                    {hud.mutado ? <VolumeX className="h-3.5 w-3.5 lg:h-4 lg:w-4" /> : <Volume2 className="h-3.5 w-3.5 lg:h-4 lg:w-4" />}
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Abrir configurações"
                    title="Configurações"
                    onClick={abrirConfiguracoes}
                    className="flex h-8 w-8 items-center justify-center border border-red-500/35 bg-[#12090b]/85 text-stone-200 hover:border-amber-300 lg:h-9 lg:w-9"
                  >
                    <Settings className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Reiniciar partida"
                    title="Reiniciar [R]"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      motorRef.current?.iniciarPartida(!mostrarToque);
                    }}
                    className="flex h-8 w-8 items-center justify-center border border-red-500/35 bg-[#12090b]/85 text-stone-200 hover:border-red-400 lg:h-9 lg:w-9"
                  >
                    <RotateCcw className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Pausar jogo"
                    title="Pausar [P]"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      motorRef.current?.pausar();
                    }}
                    className="flex h-8 w-8 items-center justify-center border border-red-500/35 bg-[#12090b]/85 text-stone-200 hover:border-red-400 lg:h-9 lg:w-9"
                  >
                    <Pause className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                  </button>
                </>
              )}

              {!cfgHud.hudMostrarUtilitarios && hud.estado === 'playing' && mostrarToque && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Pausar jogo"
                  title="Pausar"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    motorRef.current?.pausar();
                  }}
                  className="flex h-8 w-8 items-center justify-center border border-red-500/45 bg-[#12090b]/85 text-stone-200 hover:border-amber-300 lg:h-9 lg:w-9"
                >
                  <Pause className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                </button>
              )}
              </div>
            </div>
          )}

          {/* Retículo central dinâmico + indicador direcional de dano + burst crítico de Calor */}
          {!hud.lunetaAtiva && (
          <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            {/* Arco direcional mostrando de qual lado veio o dano */}
            {hud.config.indicadorDanoDirecional && hud.flashDano > 0.08 && hud.ultimoAnguloDanoDeg !== null && (
              <svg
                viewBox="0 0 120 120"
                className="pointer-events-none absolute top-1/2 left-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2"
                style={{
                  opacity: Math.min(1, hud.flashDano * 1.3),
                  transform: `translate(-50%, -50%) rotate(${Math.round(hud.ultimoAnguloDanoDeg)}deg)`,
                }}
                aria-hidden="true"
              >
                <path
                  d="M 30 26 A 48 48 0 0 1 90 26"
                  fill="none"
                  stroke="#ff3b30"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <polygon points="60,4 52,16 68,16" fill="#ff5a4f" />
              </svg>
            )}

            {/* Pulso losango dourado em abate crítico com Calor */}
            {hud.criticoCalorFlash > 0.12 && (
              <svg
                viewBox="0 0 80 80"
                className="pointer-events-none absolute top-1/2 left-1/2 h-16 w-16"
                style={{
                  opacity: Math.min(1, hud.criticoCalorFlash * 1.15),
                  transform: `translate(-50%, -50%) scale(${0.8 + (1 - hud.criticoCalorFlash) * 0.65})`,
                }}
                aria-hidden="true"
              >
                <polygon
                  points="40,6 74,40 40,74 6,40"
                  fill="none"
                  stroke="#ffc83d"
                  strokeWidth="2.5"
                />
              </svg>
            )}

            <svg
              viewBox="0 0 40 40"
              className="h-10 w-10"
              data-testid="hud-crosshair"
              data-reticle-style={hud.config.estiloReticulo}
              data-reticle-color={hud.config.corReticulo}
              style={{ transform: `scale(${hud.config.tamanhoReticulo})` }}
              aria-hidden="true"
            >
              {hud.alvoNaMira !== 'nenhum' && (
                <g
                  stroke={hud.alvoNaMira === 'travado' ? '#fbbf24' : corReticuloBase}
                  strokeWidth={hud.alvoNaMira === 'travado' ? '1.8' : '1.2'}
                  strokeOpacity={hud.alvoNaMira === 'travado' ? '0.92' : '0.52'}
                  fill="none"
                >
                  <path d="M 10 14 L 7 14 L 7 26 L 10 26" />
                  <path d="M 30 14 L 33 14 L 33 26 L 30 26" />
                </g>
              )}
              {hud.config.estiloReticulo === 'tatico' && (
                <circle
                  cx="20"
                  cy="20"
                  r={
                    hud.deslizando
                      ? '10'
                      : hud.criticoCalorFlash > 0.2
                        ? '9.5'
                        : hud.mirandoAds
                          ? '5.2'
                          : '7'
                  }
                  fill="none"
                  stroke={
                    hud.criticoCalorFlash > 0.2
                      ? '#ffc83d'
                      : hud.acertoFlash > 0.2 || hud.alvoNaMira === 'travado'
                        ? '#fbbf24'
                        : corReticuloBase
                  }
                  strokeWidth={hud.criticoCalorFlash > 0.2 || hud.alvoNaMira === 'travado' ? '2' : '1.5'}
                  strokeOpacity={hud.mirandoAds ? '0.78' : '0.88'}
                />
              )}
              {hud.config.estiloReticulo !== 'ponto' && (
                <>
                  <line
                    x1="20"
                    y1={hud.mirandoAds ? '8.5' : '6'}
                    x2="20"
                    y2={hud.mirandoAds ? '13.5' : '12'}
                    stroke={
                      hud.alvoNaMira === 'travado'
                        ? '#fbbf24'
                        : hud.config.estiloReticulo === 'cruz'
                          ? corReticuloBase
                          : '#f8efec'
                    }
                    strokeWidth={hud.mirandoAds ? '1.3' : '1.6'}
                  />
                  <line
                    x1="20"
                    y1={hud.mirandoAds ? '26.5' : '28'}
                    x2="20"
                    y2={hud.mirandoAds ? '31.5' : '34'}
                    stroke={
                      hud.alvoNaMira === 'travado'
                        ? '#fbbf24'
                        : hud.config.estiloReticulo === 'cruz'
                          ? corReticuloBase
                          : '#f8efec'
                    }
                    strokeWidth={hud.mirandoAds ? '1.3' : '1.6'}
                  />
                  <line
                    x1={hud.mirandoAds ? '8.5' : '6'}
                    y1="20"
                    x2={hud.mirandoAds ? '13.5' : '12'}
                    y2="20"
                    stroke={
                      hud.alvoNaMira === 'travado'
                        ? '#fbbf24'
                        : hud.config.estiloReticulo === 'cruz'
                          ? corReticuloBase
                          : '#f8efec'
                    }
                    strokeWidth={hud.mirandoAds ? '1.3' : '1.6'}
                  />
                  <line
                    x1={hud.mirandoAds ? '26.5' : '28'}
                    y1="20"
                    x2={hud.mirandoAds ? '31.5' : '34'}
                    y2="20"
                    stroke={
                      hud.alvoNaMira === 'travado'
                        ? '#fbbf24'
                        : hud.config.estiloReticulo === 'cruz'
                          ? corReticuloBase
                          : '#f8efec'
                    }
                    strokeWidth={hud.mirandoAds ? '1.3' : '1.6'}
                  />
                </>
              )}
              <circle
                cx="20"
                cy="20"
                r={hud.config.estiloReticulo === 'ponto' ? '2.4' : hud.mirandoAds ? '1.35' : '1.6'}
                fill={
                  hud.criticoCalorFlash > 0.2 || hud.alvoNaMira === 'travado'
                    ? '#ffc83d'
                    : corReticuloBase
                }
              />
              {hud.acertoFlash > 0.15 && (
                <g stroke={hud.abateFlash > 0.2 ? (hud.criticoCalorFlash > 0.2 ? '#ffc83d' : '#ff3b30') : '#fcd34d'} strokeWidth="2.4">
                  <line x1="11" y1="11" x2="16" y2="16" />
                  <line x1="29" y1="11" x2="24" y2="16" />
                  <line x1="11" y1="29" x2="16" y2="24" />
                  <line x1="29" y1="29" x2="24" y2="24" />
                </g>
              )}
            </svg>

            {cfgHud.hudMostrarAlvoNome && hud.alvoNaMira !== 'nenhum' && hud.alvoNaMiraNome && (
              <div
                data-testid="hud-target-name"
                className={`mt-1 text-center font-mono text-[9px] font-bold tracking-[0.2em] uppercase hud-text-shadow ${
                  hud.alvoNaMira === 'travado' ? 'text-amber-300' : 'text-red-300/80'
                }`}
              >
                {hud.alvoNaMiraNome}
              </div>
            )}
          </div>
          )}

          {/* Barra compacta do Arsenal (desktop/TV; configurável também no celular) */}
          {cfgHud.hudMostrarArma && (!mostrarToque || modoEdicaoHud) && (
            <div
              onPointerDown={(e) => iniciarDragBloco('arma', e)}
              onPointerMove={moverDragBloco}
              onPointerUp={encerrarDragBloco}
              onPointerCancel={encerrarDragBloco}
              style={styleArma}
              data-testid="hud-weapon-bar"
              data-position={cfgHud.hudPosicaoArma}
              className={`absolute z-10 flex flex-col gap-1.5 ${
                cfgHud.hudPosicaoArma === 'base_esq' ? 'items-start' : 'items-end'
              } ${
                somentePreviaHud ? 'pointer-events-none' : 'pointer-events-auto'
              } ${
                modoEdicaoHud
                  ? 'cursor-grab rounded border-2 border-dashed border-amber-300 p-1 touch-none active:cursor-grabbing'
                  : ''
              }`}
            >
              {modoEdicaoHud && (
                <span className="pointer-events-none absolute -top-5 right-0 whitespace-nowrap bg-[#14090c]/95 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-amber-300 uppercase">
                  Barra de Arma
                </span>
              )}
              <div className="industrial-clip-sm flex items-baseline gap-2 border border-red-500/30 bg-[#12090b]/84 px-2.5 py-0.5 hud-text-shadow">
                <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-red-300/90 uppercase">
                  {hud.armaCategoria}
                </span>
                <span
                  data-testid="hud-weapon-name"
                  className="font-display text-lg font-bold tracking-[0.14em] text-stone-100 uppercase"
                >
                  {hud.armaCodigo} · {hud.armaNome}
                </span>
              </div>
              <div className="flex gap-1">
                {ARSENAL_ETAPA_1.map((arma) => {
                  const ativa = arma.id === hud.armaId;
                  return (
                    <button
                      key={arma.id}
                      type="button"
                      tabIndex={-1}
                      aria-label={`Equipar ${arma.codigo} ${arma.nome}`}
                      aria-pressed={ativa}
                      onClick={(e) => {
                        if (modoEdicaoHud || somentePreviaHud) return;
                        e.currentTarget.blur();
                        motorRef.current?.selecionarArma(arma.id);
                      }}
                      className={`industrial-clip-sm border px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider uppercase transition-colors ${
                        modoEdicaoHud ? 'pointer-events-none' : ''
                      } ${
                        ativa
                          ? 'border-amber-300/90 bg-red-600/85 text-white'
                          : 'border-red-500/35 bg-[#12090b]/82 text-stone-400 hover:border-red-400/70 hover:text-stone-100'
                      }`}
                    >
                      {arma.tecla} {arma.codigo}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Controles de toque horizontais personalizáveis */}
          {mostrarToque && (
            <ControlesToque
              controlesRef={controlesRef}
              deslizando={hud.deslizando}
              recargaDeslizeFracao={hud.recargaDeslizeFracao}
              mirandoAds={hud.mirandoAds}
              armaCodigo={hud.armaCodigo}
              onTrocarArma={() => motorRef.current?.ciclarArma(1)}
              escala={cfgHud.toqueEscala}
              opacidade={cfgHud.toqueOpacidade}
              margemPx={cfgHud.toqueMargemBorda}
              inverterLados={cfgHud.toqueInverterLados}
              mostrarAds={cfgHud.toqueMostrarAds}
              mostrarDeslize={cfgHud.toqueMostrarDeslize}
              mostrarTrocaArma={cfgHud.toqueMostrarTrocaArma}
              offsetAnalogico={cfgHud.hudOffsets.analogico}
              offsetAcoes={cfgHud.hudOffsets.acoes_toque}
              modoEdicao={modoEdicaoHud}
              somentePrevia={somentePreviaHud}
              onArrastarBloco={atualizarOffsetHud}
            />
          )}
        </div>
      )}

      {/* BARRA FLUTUANTE DO EDITOR DE LAYOUT DO HUD */}
      {modoEdicaoHud && (
        <div
          className="pointer-events-auto fixed top-1/2 left-1/2 z-50 flex -translate-x-1/2 translate-y-12 flex-wrap items-center justify-center gap-2 border border-amber-300/80 bg-[#14090c]/95 px-4 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.75)]"
          data-testid="hud-editor-bar"
        >
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-amber-200 uppercase">
            Arraste os blocos com mouse ou toque
          </span>
          <button
            type="button"
            onClick={zerarOffsetsHud}
            className="industrial-clip-sm border border-stone-600 bg-stone-900 px-3 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-stone-200 uppercase hover:border-amber-300 hover:text-amber-200"
          >
            Zerar Posições
          </button>
          <button
            type="button"
            onClick={fecharEditorHud}
            data-testid="close-hud-editor"
            className="industrial-clip-sm border border-red-400 bg-red-600 px-3.5 py-1 font-mono text-[10px] font-bold tracking-[0.14em] text-white uppercase hover:bg-red-500"
          >
            Concluir Layout
          </button>
        </div>
      )}

      {/* MODAL DE PAUSA */}
      {hud.estado === 'paused' && !configAberto && !modoEdicaoHud && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-3 lg:p-4">
          <div className="industrial-panel industrial-clip max-h-[95vh] w-full max-w-sm overflow-y-auto p-4 text-center lg:p-6">
            <h2 className="font-display text-2xl font-bold tracking-[0.18em] text-stone-100 uppercase lg:text-3xl">
              Pausado
            </h2>
            <p className="mt-0.5 font-mono text-[11px] tracking-wider uppercase lg:mt-1 lg:text-xs" style={{ color: hud.andarCorHex }}>
              Andar 0{hud.andarNumero} · {hud.andarNome}
            </p>

            <div className="mt-3 flex flex-col gap-2 lg:mt-5 lg:gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  motorRef.current?.retomar();
                }}
                className="industrial-clip-sm border border-red-400 bg-red-600 px-5 py-2.5 font-display text-base font-bold tracking-[0.18em] text-white uppercase hover:bg-red-500"
              >
                Retomar
              </button>
              <button
                type="button"
                onClick={() => setConfigAberto(true)}
                className="industrial-clip-sm flex items-center justify-center gap-2 border border-amber-400/55 bg-stone-900/95 px-5 py-2.5 font-display text-sm font-bold tracking-[0.16em] text-amber-200 uppercase hover:border-amber-300"
              >
                <Settings className="h-4 w-4" />
                <span>Configurações</span>
              </button>
              {!coopSnapshot ? (
                <button
                  type="button"
                  onClick={iniciar}
                  className="industrial-clip-sm border border-red-500/45 bg-stone-900 px-5 py-2.5 font-display text-sm font-bold tracking-[0.16em] text-stone-100 uppercase hover:border-red-400"
                >
                  Reiniciar
                </button>
              ) : coopMeuId === coopSnapshot.hostId ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    coopRef.current?.avancarOuReiniciar('reiniciar');
                  }}
                  className="industrial-clip-sm border border-sky-400/55 bg-stone-900 px-5 py-2.5 font-display text-sm font-bold tracking-[0.16em] text-sky-100 uppercase hover:border-sky-300"
                >
                  Reiniciar Esquadrão
                </button>
              ) : null}
              {coopSnapshot ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    sairDaSalaCoop();
                    motorRef.current?.voltarAoTitulo();
                  }}
                  className="px-5 py-2 font-mono text-xs tracking-widest text-sky-300/85 uppercase hover:text-sky-100"
                >
                  Sair da Sala Co-op
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    motorRef.current?.voltarAoTitulo();
                  }}
                  className="px-5 py-2 font-mono text-xs tracking-widest text-stone-400 uppercase hover:text-stone-100"
                >
                  Voltar ao Título
                </button>
              )}
              <div className="border-t border-red-500/25 pt-3">
                <BotaoExportarLog gerarLog={gerarLogTxt} onAbrirDrive={abrirDrive} className="justify-center" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAINEL COMPLETO DE CONFIGURAÇÕES */}
      {configAberto && (
        <PainelConfiguracoes
          config={hud.config}
          emPartida={hud.estado === 'paused'}
          abaInicial={abaConfig}
          onAtualizar={atualizarConfig}
          onAplicarPreset={aplicarPresetGrafico}
          onAplicarPresetHud={aplicarPresetHud}
          onRedefinirHud={redefinirHud}
          onAbrirEditorHud={abrirEditorHud}
          onAbaMudar={setAbaConfig}
          onGerarLog={gerarLogTxt}
          onAbrirDrive={abrirDrive}
          onRestaurar={restaurarConfig}
          onFechar={() => setConfigAberto(false)}
        />
      )}

      {/* MODAL DE ANDAR LIMPO (TRANSICÃO DA CAMPANHA) */}
      {hud.estado === 'floor_clear' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 lg:p-4">
          <div className="industrial-panel industrial-clip max-h-[95vh] w-full max-w-md overflow-y-auto p-4 text-center lg:p-7">
            <div className="font-mono text-[10px] font-bold tracking-[0.24em] uppercase" style={{ color: hud.andarCorHex }}>
              Andar 0{hud.andarNumero} Limpo
            </div>
            <h2 className="mt-1 font-display text-3xl font-bold tracking-[0.16em] text-amber-300 uppercase sm:text-4xl">
              {hud.andarNome}
            </h2>
            <p className="mt-1 font-mono text-xs tracking-wider text-stone-300/85 uppercase">
              Recuperação tática +{BONUS_CURA_PROXIMO_ANDAR} vida · Calor preservado
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="border border-red-500/30 bg-black/45 p-3">
                <div className="font-mono text-[10px] tracking-widest text-stone-400 uppercase">Abates</div>
                <div className="mt-1 font-mono text-xl font-bold text-stone-100 tabular-nums">
                  {hud.abates}/{hud.abatesMeta}
                </div>
              </div>
              <div className="border border-red-500/30 bg-black/45 p-3">
                <div className="font-mono text-[10px] tracking-widest text-stone-400 uppercase">Calor</div>
                <div className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
                  +{hud.calorPercentual}%
                </div>
              </div>
              <div className="border border-red-500/30 bg-black/45 p-3">
                <div className="font-mono text-[10px] tracking-widest text-stone-400 uppercase">Tempo</div>
                <div className="mt-1 font-mono text-xl font-bold text-stone-100 tabular-nums">
                  {formatarTempo(hud.tempoPartida)}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              {coopSnapshot && coopMeuId !== coopSnapshot.hostId ? (
                <div className="industrial-clip-sm border border-sky-400/50 bg-[#0e1620]/90 px-6 py-3 font-mono text-xs font-bold tracking-[0.16em] text-sky-200 uppercase">
                  Aguardando host avançar...
                </div>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  onClick={(e) => {
                    if (coopSnapshot) {
                      e.currentTarget.blur();
                      coopRef.current?.avancarOuReiniciar('proximo');
                    } else {
                      avancarAndar(e);
                    }
                  }}
                  className="industrial-clip-sm border border-amber-300 bg-red-600 px-6 py-3 font-display text-base font-bold tracking-[0.18em] text-white uppercase hover:bg-red-500"
                >
                  Avançar · {hud.proximoAndarNome ?? 'Próximo Andar'}
                </button>
              )}
              {(!coopSnapshot || coopMeuId === coopSnapshot.hostId) && (
                <button
                  type="button"
                  onClick={(e) => {
                    if (coopSnapshot) {
                      e.currentTarget.blur();
                      coopRef.current?.avancarOuReiniciar('reiniciar');
                    } else {
                      iniciar(e);
                    }
                  }}
                  className="industrial-clip-sm border border-red-500/45 bg-stone-900 px-5 py-2 font-display text-sm font-bold tracking-[0.16em] text-stone-100 uppercase hover:border-red-400"
                >
                  Reiniciar Andar
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (coopSnapshot) sairDaSalaCoop();
                  motorRef.current?.voltarAoTitulo();
                }}
                className="px-5 py-2 font-mono text-xs tracking-widest text-stone-400 uppercase hover:text-stone-100"
              >
                {coopSnapshot ? 'Sair da Sala Co-op' : 'Voltar ao Título'}
              </button>
              <div className="border-t border-red-500/25 pt-3">
                <BotaoExportarLog gerarLog={gerarLogTxt} onAbrirDrive={abrirDrive} className="justify-center" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE VITÓRIA / DERROTA */}
      {(hud.estado === 'victory' || hud.estado === 'defeat') && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 lg:p-4">
          <div className="industrial-panel industrial-clip max-h-[95vh] w-full max-w-md overflow-y-auto p-4 text-center lg:p-7">
            <h2
              className={`font-display text-4xl font-bold tracking-[0.18em] uppercase ${
                hud.estado === 'victory' ? 'text-amber-300' : 'text-red-400'
              }`}
            >
              {hud.estado === 'victory'
                ? hud.andarEhChefe
                  ? 'Chefe Derrotado'
                  : 'Setor Limpo'
                : 'Queda'}
            </h2>
            <p className="mt-1 font-mono text-xs tracking-wider text-stone-300/80 uppercase">
              {hud.estado === 'victory'
                ? hud.andarEhChefe
                  ? 'Sistema Central neutralizado — Torre 01–05 concluída'
                  : `Andar 0${hud.andarNumero} (${hud.andarNome}) concluído`
                : `Vida chegou a zero em ${hud.andarNome}`}
            </p>

            <div className="mt-6 grid grid-cols-3 gap-2.5">
              <div className="border border-red-500/30 bg-black/45 p-3">
                <div className="font-mono text-[10px] tracking-widest text-stone-400 uppercase">
                  {hud.andarEhChefe ? 'Chefe' : 'Abates'}
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-stone-100 tabular-nums">
                  {hud.andarEhChefe ? `${hud.chefeVida}/${hud.chefeVidaMax}` : `${hud.abates}/${hud.abatesMeta}`}
                </div>
              </div>
              <div className="border border-red-500/30 bg-black/45 p-3">
                <div className="font-mono text-[10px] tracking-widest text-stone-400 uppercase">Calor Máx.</div>
                <div className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
                  +{hud.calorMaximoPercentual}%
                </div>
              </div>
              <div className="border border-red-500/30 bg-black/45 p-3">
                <div className="font-mono text-[10px] tracking-widest text-stone-400 uppercase">Tempo</div>
                <div className="mt-1 font-mono text-xl font-bold text-stone-100 tabular-nums">
                  {formatarTempo(hud.tempoPartida)}
                </div>
              </div>
            </div>

            <div className="mt-3 font-mono text-[11px] text-stone-400 tabular-nums">
              Abates em movimento: {hud.abatesEmMovimento} · Dano recebido: {hud.danoRecebidoTotal}
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              {coopSnapshot && coopMeuId !== coopSnapshot.hostId ? (
                <div className="industrial-clip-sm border border-sky-400/50 bg-[#0e1620]/90 px-6 py-3 font-mono text-xs font-bold tracking-[0.16em] text-sky-200 uppercase">
                  Aguardando host reiniciar...
                </div>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  onClick={(e) => {
                    if (coopSnapshot) {
                      e.currentTarget.blur();
                      coopRef.current?.avancarOuReiniciar(
                        hud.estado === 'victory' && hud.andarEhChefe ? 'proximo' : 'reiniciar',
                      );
                    } else if (hud.estado === 'victory' && hud.andarEhChefe) {
                      avancarAndar(e);
                    } else {
                      iniciar(e);
                    }
                  }}
                  className="industrial-clip-sm border border-red-400 bg-red-600 px-6 py-3 font-display text-base font-bold tracking-[0.2em] text-white uppercase hover:bg-red-500"
                >
                  {hud.estado === 'victory' && hud.andarEhChefe
                    ? 'Nova Campanha (B1)'
                    : hud.estado === 'victory'
                      ? 'Jogar Novamente'
                      : 'Reiniciar Andar'}
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (coopSnapshot) sairDaSalaCoop();
                  motorRef.current?.voltarAoTitulo();
                }}
                className="px-5 py-2 font-mono text-xs tracking-widest text-stone-400 uppercase hover:text-stone-100"
              >
                {coopSnapshot ? 'Sair da Sala Co-op' : 'Voltar ao Seletor de Andares'}
              </button>
              <div className="border-t border-red-500/25 pt-3">
                <BotaoExportarLog gerarLog={gerarLogTxt} onAbrirDrive={abrirDrive} className="justify-center" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY CO-OP EM PARTIDA (ALIADOS, AVISOS E ESTADO ABATIDO) */}
      {coopSnapshot && hud.estado === 'playing' && (
        <>
          <div
            className="pointer-events-none fixed left-3 top-[132px] z-20 flex flex-col gap-1 lg:left-5 lg:top-[152px]"
            data-testid="coop-hud-squad"
          >
            <div className="inline-flex w-fit items-center gap-1.5 border border-sky-400/45 bg-[#0f161f]/86 px-2 py-0.5 font-mono text-[9.5px] font-bold tracking-wider text-sky-200 uppercase">
              <span>Sala {coopSnapshot.codigo}</span>
              <span className="text-stone-400">· {coopSnapshot.jogadores.length}/4</span>
            </div>
            {coopSnapshot.jogadores
              .filter((j) => j.id !== coopMeuId)
              .map((j) => (
                <div
                  key={j.id}
                  className="flex w-36 items-center justify-between gap-2 border border-stone-700/80 bg-[#12090b]/82 px-2 py-1"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: j.corHex }} />
                    <span className="truncate font-mono text-[10px] font-bold text-stone-100">{j.nome}</span>
                  </div>
                  <span
                    className={`font-mono text-[9.5px] font-bold tabular-nums ${
                      j.abatido ? 'text-amber-300' : 'text-stone-300'
                    }`}
                  >
                    {j.abatido ? 'ABAT.' : `${j.vida}`}
                  </span>
                </div>
              ))}
          </div>

          {coopAviso && (
            <div className="pointer-events-none fixed top-20 left-1/2 z-30 -translate-x-1/2 border border-sky-400/60 bg-[#0e1620]/92 px-3 py-1 font-mono text-[10.5px] font-bold tracking-wider text-sky-100 uppercase">
              {coopAviso}
            </div>
          )}

          {coopSnapshot.jogadores.find((j) => j.id === coopMeuId)?.abatido && (
            <div className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-4">
              <div className="border border-amber-300 bg-[#2b1407]/94 px-5 py-2.5 text-center">
                <div className="font-display text-lg font-bold tracking-[0.18em] text-amber-200 uppercase">
                  Você foi abatido
                </div>
                <div className="font-mono text-[10px] tracking-wider text-stone-200 uppercase">
                  Aguarde um aliado se aproximar para reanimar
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* PAINEL CO-OP ONLINE */}
      {coopAberto && (
        <PainelCoop
          status={coopStatus}
          snapshot={coopSnapshot}
          meuId={coopMeuId}
          codigoInicial={coopCodigoConvite}
          andarPadrao={hud.andarId}
          erro={coopErro}
          onCriarSala={(nome, andarId) => coopRef.current?.criarSala(nome, andarId)}
          onEntrarSala={(codigo, nome) => coopRef.current?.entrarSala(codigo, nome)}
          onSelecionarAndar={(andarId) => coopRef.current?.selecionarAndar(andarId)}
          onIniciarSala={() => coopRef.current?.iniciarPartida()}
          onSairSala={sairDaSalaCoop}
          onFechar={() => setCoopAberto(false)}
        />
      )}

      {/* PAINEL DO GOOGLE DRIVE */}
      {driveAberto && (
        <PainelGoogleDrive
          user={driveUser}
          token={driveToken}
          needsAuth={driveNeedsAuth}
          isLoggingIn={driveLoggingIn}
          authNotice={driveNotice}
          onSignIn={handleDriveSignIn}
          onLogout={handleDriveLogout}
          onSessionExpired={handleDriveSessionExpired}
          gerarLog={gerarLogTxt}
          configAtual={hud.config}
          onRestaurarConfig={handleRestaurarConfigDrive}
          onFechar={() => setDriveAberto(false)}
        />
      )}
    </div>
  );
}
