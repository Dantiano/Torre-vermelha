import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ANDARES_CAMPANHA,
  BONUS_CURA_PROXIMO_ANDAR,
  CONFIG,
  EstadoChefe5,
  IdAndar,
  IdArma,
  OBSTACULOS_SALA,
  OBSTACULO_PLATAFORMA_CHEFE_5,
  PONTOS_SPAWN_INIMIGOS,
  aplicarDanoChefe5,
  aplicarDanoJogador,
  avancarCicloChefe5,
  calcularDirecaoArquetipo,
  criarEstadoChefe5,
  escolherArquetipoAndar,
  obterConfigAndar,
  obterConfigArma,
  obterProximoAndar,
  obterVidaMaximaInimigo,
  resolverColisaoCirculoArena,
} from './regras.ts';

const OBSTACULOS_CHEFE_5 = [...OBSTACULOS_SALA, OBSTACULO_PLATAFORMA_CHEFE_5] as const;
const DANO_TORRETA_CHEFE_5 = 16;
const CENTRO_Z_CHEFE_5 = -7.5;
import {
  CORES_COOP,
  EstadoInimigoRede,
  EstadoJogadorRede,
  EventoSalaCoop,
  FaseSalaCoop,
  MAX_JOGADORES_SALA,
  MensagemClienteCoop,
  MensagemServidorCoop,
  RAIO_REANIMACAO,
  SnapshotSalaCoop,
  TEMPO_REANIMACAO_S,
  TICK_BROADCAST_HZ,
  TICK_SIMULACAO_HZ,
  VIDA_POS_REANIMACAO,
  calcularDanoPermitidoRede,
  gerarCodigoSala,
  normalizarCodigoSala,
  sanitizarNomeJogador,
} from './coopProtocolo.ts';

interface InimigoServidor extends EstadoInimigoRede {
  timerAtaque: number;
  ladoFlanco: number;
  timerTrocaFlanco: number;
}

interface JogadorServidor extends EstadoJogadorRede {
  ws: WebSocket | null;
  desconectadoEm: number | null;
}

interface SalaCoopServidor {
  codigo: string;
  andarId: IdAndar;
  fase: FaseSalaCoop;
  hostId: string;
  abates: number;
  metaAbates: number;
  spawnedTotal: number;
  proximoInimigoId: number;
  spawnTimer: number;
  tempoPartida: number;
  chefeEstado: EstadoChefe5 | null;
  chefeAtaqueTimer: number;
  chefeAvisoAtivo: boolean;
  chefeTorretaLado: 'esquerda' | 'direita';
  jogadores: Map<string, JogadorServidor>;
  inimigos: InimigoServidor[];
  ultimoBroadcastMs: number;
}

const GRACE_RECONEXAO_MS = 25_000;
const RAIO_INIMIGO = 0.52;
const VEL_BASE_INIMIGO = {
  perseguidor: 3.1,
  flanqueador: 4.1,
  investida: 2.35,
  drone: 3.7,
} as const;

function enviarWs(ws: WebSocket | null, msg: MensagemServidorCoop): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // conexão em encerramento
  }
}

export class ServidorCoopTorre {
  private readonly wss: WebSocketServer;
  private readonly salas = new Map<string, SalaCoopServidor>();
  private readonly clienteSala = new WeakMap<WebSocket, { codigo: string; jogadorId: string }>();
  private readonly interval: NodeJS.Timeout;
  private seqEvento = 1;

  constructor(httpServer: Server) {
    this.wss = new WebSocketServer({ server: httpServer, path: '/ws' });
    this.wss.on('connection', (ws, req) => this.onConnection(ws, req));

    const dt = 1 / TICK_SIMULACAO_HZ;
    this.interval = setInterval(() => this.tick(dt), Math.round(dt * 1000));
  }

  fechar(): void {
    clearInterval(this.interval);
    this.wss.close();
  }

  private gerarIdUnico(prefixo: string): string {
    return `${prefixo}_${crypto.randomBytes(6).toString('hex')}`;
  }

  private criarCodigoUnico(): string {
    for (let i = 0; i < 20; i++) {
      const c = gerarCodigoSala();
      if (!this.salas.has(c)) return c;
    }
    return gerarCodigoSala() + String(this.salas.size);
  }

  private snapshot(sala: SalaCoopServidor): SnapshotSalaCoop {
    const jogadores: EstadoJogadorRede[] = Array.from(sala.jogadores.values()).map((j) => ({
      id: j.id,
      nome: j.nome,
      corHex: j.corHex,
      host: j.id === sala.hostId,
      pronto: j.pronto,
      conectado: j.conectado,
      x: Number(j.x.toFixed(2)),
      y: Number(j.y.toFixed(2)),
      z: Number(j.z.toFixed(2)),
      yaw: Number(j.yaw.toFixed(3)),
      pitch: Number(j.pitch.toFixed(3)),
      armaId: j.armaId,
      vida: Math.round(j.vida),
      abatido: j.abatido,
      progressoReanimacao: Number(j.progressoReanimacao.toFixed(2)),
      deslizando: j.deslizando,
      calorPct: Math.round(j.calorPct),
      abates: j.abates,
    }));

    return {
      codigo: sala.codigo,
      andarId: sala.andarId,
      fase: sala.fase,
      hostId: sala.hostId,
      abates: sala.abates,
      metaAbates: sala.metaAbates,
      tempoPartida: Number(sala.tempoPartida.toFixed(1)),
      jogadores,
      inimigos: sala.inimigos.map((e) => ({
        id: e.id,
        arquetipo: e.arquetipo,
        x: Number(e.x.toFixed(2)),
        y: Number(e.y.toFixed(2)),
        z: Number(e.z.toFixed(2)),
        yaw: Number(e.yaw.toFixed(3)),
        vida: Math.round(e.vida),
        vidaMax: e.vidaMax,
        atacando: e.atacando,
      })),
      chefe: sala.chefeEstado
        ? {
            vida: Math.round(sala.chefeEstado.vida),
            vidaMax: sala.chefeEstado.vidaMax,
            abertura: Number(sala.chefeEstado.abertura.toFixed(2)),
            avisoAtaque: sala.chefeAvisoAtivo,
            torretaLado: sala.chefeTorretaLado,
          }
        : null,
    };
  }

  private broadcastEstado(sala: SalaCoopServidor): void {
    const msg: MensagemServidorCoop = { tipo: 'sala:estado', snapshot: this.snapshot(sala) };
    for (const j of sala.jogadores.values()) {
      enviarWs(j.ws, msg);
    }
    sala.ultimoBroadcastMs = Date.now();
  }

  private broadcastEvento(
    sala: SalaCoopServidor,
    evento: Omit<EventoSalaCoop, 'id' | 'tipo'>,
    excluirJogadorId?: string
  ): void {
    const msg: EventoSalaCoop = {
      id: `ev_${this.seqEvento++}`,
      tipo: 'sala:evento',
      ...evento,
    };
    for (const j of sala.jogadores.values()) {
      if (excluirJogadorId && j.id === excluirJogadorId) continue;
      enviarWs(j.ws, msg);
    }
  }

  private escolherCorDisponivel(sala: SalaCoopServidor): string {
    const usadas = new Set(Array.from(sala.jogadores.values()).map((j) => j.corHex));
    return CORES_COOP.find((c) => !usadas.has(c)) ?? CORES_COOP[sala.jogadores.size % CORES_COOP.length];
  }

  private posicionarSpawnJogadores(sala: SalaCoopServidor): void {
    const lista = Array.from(sala.jogadores.values());
    const espaco = 1.6;
    lista.forEach((j, idx) => {
      const offset = (idx - (lista.length - 1) / 2) * espaco;
      j.x = offset;
      j.y = 0;
      j.z = 9.2;
      j.yaw = 0;
      j.pitch = 0;
      j.deslizando = false;
      j.progressoReanimacao = 0;
    });
  }

  private iniciarAndar(sala: SalaCoopServidor, andarId: IdAndar, preservarVida: boolean): void {
    const cfg = obterConfigAndar(andarId);
    sala.andarId = cfg.id;
    sala.fase = 'playing';
    sala.abates = 0;
    sala.metaAbates = cfg.metaAbates;
    sala.spawnedTotal = 0;
    sala.spawnTimer = 0.6;
    sala.tempoPartida = 0;
    sala.inimigos = [];

    if (cfg.ehChefe) {
      sala.chefeEstado = criarEstadoChefe5();
      sala.chefeAtaqueTimer = 2.6;
      sala.chefeAvisoAtivo = false;
      sala.chefeTorretaLado = 'esquerda';
    } else {
      sala.chefeEstado = null;
      sala.chefeAvisoAtivo = false;
    }

    for (const j of sala.jogadores.values()) {
      j.abatido = false;
      j.progressoReanimacao = 0;
      j.vida = preservarVida
        ? Math.min(CONFIG.vidaMaxima, Math.max(40, j.vida + BONUS_CURA_PROXIMO_ANDAR))
        : CONFIG.vidaMaxima;
      if (!preservarVida) j.abates = 0;
    }
    this.posicionarSpawnJogadores(sala);

    if (!cfg.ehChefe) {
      const iniciais = Math.min(2, cfg.metaAbates);
      for (let i = 0; i < iniciais; i++) {
        this.spawnarInimigoSala(sala);
      }
    }

    this.broadcastEvento(sala, {
      evento: 'aviso',
      texto: `Andar 0${cfg.numero} · ${cfg.nome} iniciado!`,
      corHex: cfg.corDestaqueHex,
    });
    this.broadcastEstado(sala);
  }

  private spawnarInimigoSala(sala: SalaCoopServidor): void {
    const cfg = obterConfigAndar(sala.andarId);
    if (cfg.ehChefe) return;
    if (sala.inimigos.length >= CONFIG.maxInimigosAtivos) return;
    if (sala.spawnedTotal >= sala.metaAbates) return;

    const arquetipo = escolherArquetipoAndar(sala.andarId, sala.spawnedTotal);
    const vidaMax = obterVidaMaximaInimigo(arquetipo);
    const ponto = PONTOS_SPAWN_INIMIGOS[sala.spawnedTotal % PONTOS_SPAWN_INIMIGOS.length];

    const ini: InimigoServidor = {
      id: sala.proximoInimigoId++,
      arquetipo,
      x: ponto.x,
      y: arquetipo === 'drone' ? 1.85 : 0,
      z: ponto.z,
      yaw: 0,
      vida: vidaMax,
      vidaMax,
      atacando: false,
      timerAtaque: 1.5 + Math.random() * 0.9,
      ladoFlanco: Math.random() < 0.5 ? -1 : 1,
      timerTrocaFlanco: 2.2 + Math.random() * 1.4,
    };
    sala.inimigos.push(ini);
    sala.spawnedTotal++;
  }

  private onConnection(ws: WebSocket, _req: IncomingMessage): void {
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as MensagemClienteCoop;
        if (!msg || typeof msg !== 'object' || typeof msg.tipo !== 'string') return;
        this.processarMensagem(ws, msg);
      } catch {
        enviarWs(ws, { tipo: 'sala:erro', mensagem: 'Mensagem inválida recebida pelo servidor.' });
      }
    });

    ws.on('close', () => this.onDisconnect(ws));
  }

  private onDisconnect(ws: WebSocket): void {
    const ref = this.clienteSala.get(ws);
    if (!ref) return;
    this.clienteSala.delete(ws);

    const sala = this.salas.get(ref.codigo);
    if (!sala) return;
    const jogador = sala.jogadores.get(ref.jogadorId);
    if (!jogador || jogador.ws !== ws) return;

    jogador.ws = null;
    jogador.conectado = false;
    jogador.desconectadoEm = Date.now();

    if (sala.hostId === jogador.id) {
      const outro = Array.from(sala.jogadores.values()).find((j) => j.conectado && j.id !== jogador.id);
      if (outro) {
        sala.hostId = outro.id;
      }
    }

    this.broadcastEvento(sala, {
      evento: 'aviso',
      texto: `${jogador.nome} desconectou.`,
      corHex: jogador.corHex,
    });
    this.broadcastEstado(sala);
  }

  private removerDaSalaAtual(ws: WebSocket): void {
    const ref = this.clienteSala.get(ws);
    if (!ref) return;
    this.clienteSala.delete(ws);
    const sala = this.salas.get(ref.codigo);
    if (!sala) return;
    sala.jogadores.delete(ref.jogadorId);
    if (sala.jogadores.size === 0) {
      this.salas.delete(sala.codigo);
      return;
    }
    if (sala.hostId === ref.jogadorId) {
      const next = Array.from(sala.jogadores.values())[0];
      sala.hostId = next.id;
    }
    this.broadcastEstado(sala);
  }

  private processarMensagem(ws: WebSocket, msg: MensagemClienteCoop): void {
    if (msg.tipo === 'sala:criar') {
      this.removerDaSalaAtual(ws);
      const codigo = this.criarCodigoUnico();
      const cfg = obterConfigAndar(msg.andarId ?? ANDARES_CAMPANHA[0].id);
      const jogadorId = this.gerarIdUnico('p');
      const nome = sanitizarNomeJogador(msg.nome, 'Host');

      const sala: SalaCoopServidor = {
        codigo,
        andarId: cfg.id,
        fase: 'lobby',
        hostId: jogadorId,
        abates: 0,
        metaAbates: cfg.metaAbates,
        spawnedTotal: 0,
        proximoInimigoId: 1,
        spawnTimer: 1,
        tempoPartida: 0,
        chefeEstado: null,
        chefeAtaqueTimer: 2.6,
        chefeAvisoAtivo: false,
        chefeTorretaLado: 'esquerda',
        jogadores: new Map(),
        inimigos: [],
        ultimoBroadcastMs: 0,
      };

      const jogador: JogadorServidor = {
        id: jogadorId,
        nome,
        corHex: CORES_COOP[0],
        host: true,
        pronto: true,
        conectado: true,
        x: 0,
        y: 0,
        z: 9.2,
        yaw: 0,
        pitch: 0,
        armaId: 'ar04',
        vida: CONFIG.vidaMaxima,
        abatido: false,
        progressoReanimacao: 0,
        deslizando: false,
        calorPct: 0,
        abates: 0,
        ws,
        desconectadoEm: null,
      };
      sala.jogadores.set(jogadorId, jogador);
      this.salas.set(codigo, sala);
      this.clienteSala.set(ws, { codigo, jogadorId });

      enviarWs(ws, { tipo: 'sala:bem_vindo', jogadorId, snapshot: this.snapshot(sala) });
      return;
    }

    if (msg.tipo === 'sala:entrar') {
      const codigo = normalizarCodigoSala(msg.codigo);
      const sala = this.salas.get(codigo);
      if (!sala) {
        enviarWs(ws, { tipo: 'sala:erro', mensagem: `Sala "${codigo || '?'}" não encontrada.` });
        return;
      }

      // Reconexão idempotente com o mesmo jogadorId
      if (msg.jogadorId && sala.jogadores.has(msg.jogadorId)) {
        const existente = sala.jogadores.get(msg.jogadorId)!;
        existente.ws = ws;
        existente.conectado = true;
        existente.desconectadoEm = null;
        this.clienteSala.set(ws, { codigo, jogadorId: existente.id });
        enviarWs(ws, { tipo: 'sala:bem_vindo', jogadorId: existente.id, snapshot: this.snapshot(sala) });
        this.broadcastEstado(sala);
        return;
      }

      if (sala.jogadores.size >= MAX_JOGADORES_SALA) {
        enviarWs(ws, { tipo: 'sala:erro', mensagem: 'Esta sala já está cheia (máximo 4 jogadores).' });
        return;
      }

      this.removerDaSalaAtual(ws);
      const jogadorId = this.gerarIdUnico('p');
      const nome = sanitizarNomeJogador(msg.nome, `Operador ${sala.jogadores.size + 1}`);
      const corHex = this.escolherCorDisponivel(sala);

      const jogador: JogadorServidor = {
        id: jogadorId,
        nome,
        corHex,
        host: false,
        pronto: true,
        conectado: true,
        x: (sala.jogadores.size - 1) * 1.4,
        y: 0,
        z: 9.2,
        yaw: 0,
        pitch: 0,
        armaId: 'ar04',
        vida: CONFIG.vidaMaxima,
        abatido: false,
        progressoReanimacao: 0,
        deslizando: false,
        calorPct: 0,
        abates: 0,
        ws,
        desconectadoEm: null,
      };
      sala.jogadores.set(jogadorId, jogador);
      this.clienteSala.set(ws, { codigo, jogadorId });

      enviarWs(ws, { tipo: 'sala:bem_vindo', jogadorId, snapshot: this.snapshot(sala) });
      this.broadcastEvento(sala, {
        evento: 'aviso',
        texto: `${nome} entrou na sala.`,
        corHex,
      });
      this.broadcastEstado(sala);
      return;
    }

    const ref = this.clienteSala.get(ws);
    if (!ref) return;
    const sala = this.salas.get(ref.codigo);
    if (!sala) return;
    const jogador = sala.jogadores.get(ref.jogadorId);
    if (!jogador) return;

    if (msg.tipo === 'sala:sair') {
      this.removerDaSalaAtual(ws);
      return;
    }

    if (msg.tipo === 'sala:andar' && sala.hostId === jogador.id && sala.fase === 'lobby') {
      const cfg = obterConfigAndar(msg.andarId);
      sala.andarId = cfg.id;
      sala.metaAbates = cfg.metaAbates;
      this.broadcastEstado(sala);
      return;
    }

    if (msg.tipo === 'sala:pronto') {
      jogador.pronto = Boolean(msg.pronto);
      this.broadcastEstado(sala);
      return;
    }

    if (msg.tipo === 'sala:iniciar' && sala.hostId === jogador.id) {
      this.iniciarAndar(sala, sala.andarId, false);
      return;
    }

    if (msg.tipo === 'sala:avancar' && sala.hostId === jogador.id) {
      if (msg.modo === 'proximo' && sala.fase === 'floor_clear') {
        const prox = obterProximoAndar(sala.andarId);
        if (prox) {
          this.iniciarAndar(sala, prox.id, true);
        } else {
          this.iniciarAndar(sala, 'b1', false);
        }
      } else {
        this.iniciarAndar(sala, sala.andarId, false);
      }
      return;
    }

    if (msg.tipo === 'player:estado') {
      if (!Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
      const obs = sala.andarId === 'chefe5' ? OBSTACULOS_CHEFE_5 : OBSTACULOS_SALA;
      const col = resolverColisaoCirculoArena(msg.x, msg.z, 0.48, obs);
      jogador.x = col.x;
      jogador.z = col.z;
      jogador.y = Math.max(-0.6, Math.min(2.5, Number.isFinite(msg.y) ? msg.y : 0));
      jogador.yaw = Number.isFinite(msg.yaw) ? msg.yaw : jogador.yaw;
      jogador.pitch = Number.isFinite(msg.pitch) ? Math.max(-1.4, Math.min(1.4, msg.pitch)) : jogador.pitch;
      jogador.armaId = obterConfigArma(msg.armaId as IdArma).id;
      jogador.deslizando = Boolean(msg.deslizando);
      jogador.calorPct = Math.max(0, Math.min(50, Number.isFinite(msg.calorPct) ? msg.calorPct : 0));
      return;
    }

    if (msg.tipo === 'player:tiro' && sala.fase === 'playing' && !jogador.abatido) {
      this.processarTiro(sala, jogador, msg);
    }
  }

  private processarTiro(
    sala: SalaCoopServidor,
    jogador: JogadorServidor,
    msg: Extract<MensagemClienteCoop, { tipo: 'player:tiro' }>
  ): void {
    const armaId = obterConfigArma(msg.armaId).id;
    const dano = calcularDanoPermitidoRede(armaId, jogador.calorPct);

    // Replica flash/traçador para aliados
    this.broadcastEvento(
      sala,
      {
        evento: 'tiro_aliado',
        texto: '',
        jogadorId: jogador.id,
        corHex: jogador.corHex,
        pos: { x: msg.origemX, y: msg.origemY, z: msg.origemZ },
        dir: { x: msg.dirX, y: msg.dirY, z: msg.dirZ },
      },
      jogador.id
    );

    if (typeof msg.alvoInimigoId === 'number') {
      const idx = sala.inimigos.findIndex((e) => e.id === msg.alvoInimigoId);
      if (idx !== -1) {
        const ini = sala.inimigos[idx];
        ini.vida = Math.max(0, ini.vida - dano);
        if (ini.vida <= 0) {
          sala.inimigos.splice(idx, 1);
          sala.abates++;
          jogador.abates++;
          this.broadcastEvento(sala, {
            evento: 'inimigo_morto',
            texto: `${jogador.nome} abateu ${ini.arquetipo}`,
            jogadorId: jogador.id,
            inimigoId: ini.id,
            corHex: jogador.corHex,
            pos: { x: ini.x, y: ini.y + 1, z: ini.z },
          });
          if (sala.abates >= sala.metaAbates && !obterConfigAndar(sala.andarId).ehChefe) {
            const prox = obterProximoAndar(sala.andarId);
            sala.fase = prox ? 'floor_clear' : 'victory';
          }
          this.broadcastEstado(sala);
        }
      }
      return;
    }

    if (msg.acertouChefe && sala.chefeEstado) {
      const res = aplicarDanoChefe5(sala.chefeEstado, dano, Boolean(msg.pontoFracoChefe));
      sala.chefeEstado = res.estado;
      if (res.derrotadoAgora) {
        sala.fase = 'victory';
        this.broadcastEvento(sala, {
          evento: 'aviso',
          texto: 'Sistema Central derrotado pela equipe!',
          corHex: '#ffd045',
        });
        this.broadcastEstado(sala);
      }
    }
  }

  private tick(dt: number): void {
    const agora = Date.now();
    const minIntervaloBroadcast = Math.round(1000 / TICK_BROADCAST_HZ);

    for (const [codigo, sala] of this.salas.entries()) {
      // Remove jogadores desconectados após janela de reconexão
      for (const [jid, j] of sala.jogadores.entries()) {
        if (!j.conectado && j.desconectadoEm && agora - j.desconectadoEm > GRACE_RECONEXAO_MS) {
          sala.jogadores.delete(jid);
        }
      }
      if (sala.jogadores.size === 0) {
        this.salas.delete(codigo);
        continue;
      }

      if (sala.fase === 'playing') {
        sala.tempoPartida += dt;
        this.atualizarReanimacoes(sala, dt);
        this.atualizarInimigos(sala, dt);
        this.atualizarChefe(sala, dt);
        this.verificarDerrota(sala);
      }

      if (agora - sala.ultimoBroadcastMs >= minIntervaloBroadcast) {
        this.broadcastEstado(sala);
      }
    }
  }

  private atualizarReanimacoes(sala: SalaCoopServidor, dt: number): void {
    const ativos = Array.from(sala.jogadores.values()).filter((j) => j.conectado && !j.abatido);
    for (const alvo of sala.jogadores.values()) {
      if (!alvo.abatido || !alvo.conectado) continue;
      const socorrista = ativos.find(
        (s) => s.id !== alvo.id && Math.hypot(s.x - alvo.x, s.z - alvo.z) <= RAIO_REANIMACAO
      );
      if (socorrista) {
        alvo.progressoReanimacao += dt / TEMPO_REANIMACAO_S;
        if (alvo.progressoReanimacao >= 1) {
          alvo.abatido = false;
          alvo.progressoReanimacao = 0;
          alvo.vida = VIDA_POS_REANIMACAO;
          this.broadcastEvento(sala, {
            evento: 'reanimado',
            texto: `${socorrista.nome} reanimou ${alvo.nome}!`,
            jogadorId: alvo.id,
            corHex: socorrista.corHex,
          });
        }
      } else {
        alvo.progressoReanimacao = Math.max(0, alvo.progressoReanimacao - dt * 0.45);
      }
    }
  }

  private atualizarInimigos(sala: SalaCoopServidor, dt: number): void {
    const cfg = obterConfigAndar(sala.andarId);
    if (cfg.ehChefe) return;

    const alvos = Array.from(sala.jogadores.values()).filter((j) => j.conectado && !j.abatido);
    if (alvos.length === 0) return;

    sala.spawnTimer -= dt;
    if (
      sala.spawnTimer <= 0 &&
      sala.inimigos.length < CONFIG.maxInimigosAtivos &&
      sala.spawnedTotal < sala.metaAbates
    ) {
      this.spawnarInimigoSala(sala);
      sala.spawnTimer = 1.6;
    }

    for (const ini of sala.inimigos) {
      let alvo = alvos[0];
      let menorDist = Infinity;
      for (const j of alvos) {
        const d = Math.hypot(j.x - ini.x, j.z - ini.z);
        if (d < menorDist) {
          menorDist = d;
          alvo = j;
        }
      }

      const dx = alvo.x - ini.x;
      const dz = alvo.z - ini.z;
      const dist = Math.hypot(dx, dz) || 1;
      ini.yaw = Math.atan2(dx, dz);

      if (ini.arquetipo === 'flanqueador' || ini.arquetipo === 'drone') {
        ini.timerTrocaFlanco -= dt;
        if (ini.timerTrocaFlanco <= 0) {
          ini.ladoFlanco *= -1;
          ini.timerTrocaFlanco = 2.4 + Math.random() * 1.4;
        }
      }

      const dir = calcularDirecaoArquetipo(
        ini.arquetipo,
        dx / dist,
        dz / dist,
        dist,
        ini.ladoFlanco,
        sala.tempoPartida,
      );
      const vel = VEL_BASE_INIMIGO[ini.arquetipo] ?? 3.0;
      const nx = ini.x + dir.x * vel * dt;
      const nz = ini.z + dir.z * vel * dt;
      const obs = sala.andarId === 'chefe5' ? OBSTACULOS_CHEFE_5 : OBSTACULOS_SALA;
      const col = resolverColisaoCirculoArena(nx, nz, RAIO_INIMIGO, obs);
      ini.x = col.x;
      ini.z = col.z;
      if (ini.arquetipo === 'drone') {
        ini.y = 1.85 + Math.sin(sala.tempoPartida * 3.2 + ini.id) * 0.25;
      }

      ini.timerAtaque -= dt;
      ini.atacando = ini.timerAtaque < 0.35;
      if (ini.timerAtaque <= 0 && dist < 17) {
        ini.timerAtaque = ini.arquetipo === 'flanqueador' ? 1.55 : ini.arquetipo === 'drone' ? 1.35 : 2.15;
        const dano = ini.arquetipo === 'drone' ? 10 : ini.arquetipo === 'investida' ? 20 : 12;
        this.aplicarDanoAJogador(sala, alvo, dano, { x: ini.x, y: ini.y + 1, z: ini.z });
      }
    }
  }

  private atualizarChefe(sala: SalaCoopServidor, dt: number): void {
    if (!sala.chefeEstado) return;
    sala.chefeEstado = avancarCicloChefe5(sala.chefeEstado, dt);
    const alvos = Array.from(sala.jogadores.values()).filter((j) => j.conectado && !j.abatido);
    if (alvos.length === 0) return;

    sala.chefeAtaqueTimer -= dt;
    sala.chefeAvisoAtivo = sala.chefeAtaqueTimer <= 0.7 && sala.chefeAtaqueTimer > 0;
    if (sala.chefeAtaqueTimer <= 0) {
      sala.chefeAtaqueTimer = sala.chefeEstado.abertura > 0.35 ? 1.9 : 2.7;
      sala.chefeAvisoAtivo = false;
      const alvo = alvos[Math.floor(Math.random() * alvos.length)];
      this.aplicarDanoAJogador(sala, alvo, DANO_TORRETA_CHEFE_5, {
        x: sala.chefeTorretaLado === 'esquerda' ? -3.2 : 3.2,
        y: 3.1,
        z: CENTRO_Z_CHEFE_5,
      });
      this.broadcastEvento(sala, {
        evento: 'chefe_ataque',
        texto: '',
        jogadorId: alvo.id,
        pos: {
          x: sala.chefeTorretaLado === 'esquerda' ? -3.2 : 3.2,
          y: 3.1,
          z: CENTRO_Z_CHEFE_5,
        },
      });
      sala.chefeTorretaLado = sala.chefeTorretaLado === 'esquerda' ? 'direita' : 'esquerda';
    }
  }

  private aplicarDanoAJogador(
    sala: SalaCoopServidor,
    alvo: JogadorServidor,
    dano: number,
    origem: { x: number; y: number; z: number }
  ): void {
    if (alvo.abatido) return;
    alvo.vida = aplicarDanoJogador(alvo.vida, dano);
    this.broadcastEvento(sala, {
      evento: 'dano_jogador',
      texto: '',
      jogadorId: alvo.id,
      dano,
      pos: origem,
    });
    if (alvo.vida <= 0) {
      alvo.abatido = true;
      alvo.progressoReanimacao = 0;
      const vivos = Array.from(sala.jogadores.values()).filter((j) => j.conectado && !j.abatido).length;
      if (vivos > 0) {
        this.broadcastEvento(sala, {
          evento: 'aviso',
          texto: `${alvo.nome} foi abatido! Aproxime-se para reanimar.`,
          corHex: alvo.corHex,
        });
      }
    }
  }

  private verificarDerrota(sala: SalaCoopServidor): void {
    const conectados = Array.from(sala.jogadores.values()).filter((j) => j.conectado);
    if (conectados.length === 0) return;
    if (conectados.every((j) => j.abatido)) {
      sala.fase = 'defeat';
      this.broadcastEstado(sala);
    }
  }
}
