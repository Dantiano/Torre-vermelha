import {
  EventoSalaCoop,
  MensagemClienteCoop,
  MensagemServidorCoop,
  SnapshotSalaCoop,
  normalizarCodigoSala,
} from './coopProtocolo';
import type { IdAndar, IdArma } from './regras';

export type StatusConexaoCoop = 'desconectado' | 'conectando' | 'conectado' | 'reconectando';

export interface CallbacksClienteCoop {
  onStatus?: (status: StatusConexaoCoop) => void;
  onEstado?: (snapshot: SnapshotSalaCoop, meuId: string) => void;
  onEvento?: (evento: EventoSalaCoop) => void;
  onErro?: (mensagem: string) => void;
}

export class ClienteCoopTorre {
  private ws: WebSocket | null = null;
  private status: StatusConexaoCoop = 'desconectado';
  private meuId: string | null = null;
  private codigoSala: string | null = null;
  private meuNome = 'Operador';
  private snapshotAtual: SnapshotSalaCoop | null = null;
  private reconnectTimer: number | null = null;
  private fecharIntencional = false;
  private readonly eventosVistos = new Set<string>();
  private readonly eventosOrdem: string[] = [];
  private acaoPendente: MensagemClienteCoop | null = null;
  private ultimoEnvioEstadoMs = 0;

  constructor(private readonly callbacks: CallbacksClienteCoop) {}

  get conectado(): boolean {
    return this.status === 'conectado' && this.ws?.readyState === WebSocket.OPEN;
  }

  get jogadorId(): string | null {
    return this.meuId;
  }

  get snapshot(): SnapshotSalaCoop | null {
    return this.snapshotAtual;
  }

  private setStatus(novo: StatusConexaoCoop): void {
    this.status = novo;
    this.callbacks.onStatus?.(novo);
  }

  private wsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  private garantirConexao(acaoInicial: MensagemClienteCoop): void {
    this.fecharIntencional = false;
    this.acaoPendente = acaoInicial;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.enviar(acaoInicial);
      this.acaoPendente = null;
      return;
    }

    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return;
    }

    this.setStatus(this.codigoSala ? 'reconectando' : 'conectando');
    const ws = new WebSocket(this.wsUrl());
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.setStatus('conectado');
      if (this.acaoPendente) {
        this.enviar(this.acaoPendente);
        this.acaoPendente = null;
      } else if (this.codigoSala && this.meuId) {
        this.enviar({
          tipo: 'sala:entrar',
          codigo: this.codigoSala,
          nome: this.meuNome,
          jogadorId: this.meuId,
        });
      }
    };

    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      try {
        const msg = JSON.parse(String(ev.data)) as MensagemServidorCoop;
        this.processarMensagem(msg);
      } catch {
        // ignora payload inválido
      }
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.fecharIntencional) {
        this.setStatus('desconectado');
        return;
      }
      if (this.codigoSala && this.meuId) {
        this.setStatus('reconectando');
        this.agendarReconexao();
      } else {
        this.setStatus('desconectado');
      }
    };

    ws.onerror = () => {
      this.callbacks.onErro?.('Não foi possível conectar ao servidor Co-op.');
    };
  }

  private agendarReconexao(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.fecharIntencional || !this.codigoSala || !this.meuId) return;
      this.garantirConexao({
        tipo: 'sala:entrar',
        codigo: this.codigoSala,
        nome: this.meuNome,
        jogadorId: this.meuId,
      });
    }, 1600);
  }

  private processarMensagem(msg: MensagemServidorCoop): void {
    if (msg.tipo === 'sala:bem_vindo') {
      this.meuId = msg.jogadorId;
      this.codigoSala = msg.snapshot.codigo;
      this.snapshotAtual = msg.snapshot;
      this.callbacks.onEstado?.(msg.snapshot, msg.jogadorId);
      return;
    }

    if (msg.tipo === 'sala:estado') {
      this.snapshotAtual = msg.snapshot;
      if (this.meuId) {
        this.callbacks.onEstado?.(msg.snapshot, this.meuId);
      }
      return;
    }

    if (msg.tipo === 'sala:evento') {
      // Idempotência: ignora eventos duplicados em reconexões
      if (this.eventosVistos.has(msg.id)) return;
      this.eventosVistos.add(msg.id);
      this.eventosOrdem.push(msg.id);
      if (this.eventosOrdem.length > 220) {
        const antigo = this.eventosOrdem.shift()!;
        this.eventosVistos.delete(antigo);
      }
      this.callbacks.onEvento?.(msg);
      return;
    }

    if (msg.tipo === 'sala:erro') {
      this.callbacks.onErro?.(msg.mensagem);
    }
  }

  private enviar(msg: MensagemClienteCoop): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      // ignora erro transitório
    }
  }

  criarSala(nome: string, andarId: IdAndar): void {
    this.meuNome = nome.trim() || 'Host';
    this.garantirConexao({ tipo: 'sala:criar', nome: this.meuNome, andarId });
  }

  entrarSala(codigo: string, nome: string): void {
    this.meuNome = nome.trim() || 'Operador';
    const norm = normalizarCodigoSala(codigo);
    this.garantirConexao({ tipo: 'sala:entrar', codigo: norm, nome: this.meuNome });
  }

  sairSala(): void {
    this.fecharIntencional = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.enviar({ tipo: 'sala:sair' });
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.codigoSala = null;
    this.meuId = null;
    this.snapshotAtual = null;
    this.acaoPendente = null;
    this.setStatus('desconectado');
  }

  selecionarAndar(andarId: IdAndar): void {
    this.enviar({ tipo: 'sala:andar', andarId });
  }

  iniciarPartida(): void {
    this.enviar({ tipo: 'sala:iniciar' });
  }

  avancarOuReiniciar(modo: 'proximo' | 'reiniciar'): void {
    this.enviar({ tipo: 'sala:avancar', modo });
  }

  enviarEstadoJogador(estado: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    armaId: IdArma;
    deslizando: boolean;
    calorPct: number;
  }): void {
    const agora = performance.now();
    if (agora - this.ultimoEnvioEstadoMs < 62) return; // ~16 Hz
    this.ultimoEnvioEstadoMs = agora;
    this.enviar({ tipo: 'player:estado', ...estado });
  }

  enviarTiro(payload: Omit<Extract<MensagemClienteCoop, { tipo: 'player:tiro' }>, 'tipo'>): void {
    this.enviar({ tipo: 'player:tiro', ...payload });
  }
}
