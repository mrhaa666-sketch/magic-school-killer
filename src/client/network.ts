import type { ClientMessage, ServerMessage } from '../shared/netProtocol';
import type { CharacterPresetId } from '../shared/skills';
import type { GameState, InputFrame, PlayerId } from '../shared/types';

export interface NetworkCallbacks {
  onStatusChange: (connected: boolean, text: string) => void;
  onRoomCreated: (roomCode: string) => void;
  onWaitingMatch: (message: string) => void;
  onMatchStart: (roomCode: string, playerId: PlayerId, state: GameState) => void;
  onStateUpdate: (state: GameState) => void;
  onOpponentLeft: (message: string) => void;
  onError: (message: string) => void;
}

export class NetworkClient {
  private ws: WebSocket | null = null;
  private connected = false;
  private lastInputHash = '';

  constructor(private readonly cb: NetworkCallbacks) {}

  public isConnected(): boolean {
    return this.connected && this.ws?.readyState === WebSocket.OPEN;
  }

  public getServerUrl(): string {
    const host = window.location.hostname || 'localhost';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${host}:8787`;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const url = this.getServerUrl();
    this.cb.onStatusChange(false, `正在连接联机服务端 (${url})...`);

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        this.cb.onStatusChange(true, `已连接联机服务端 (${url}) · 可实时匹配或建房开战`);
      };

      ws.onmessage = (ev) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(ev.data)) as ServerMessage;
        } catch {
          return;
        }
        switch (msg.type) {
          case 'connected':
            break;
          case 'room_created':
            this.cb.onRoomCreated(msg.roomCode);
            break;
          case 'waiting_match':
            this.cb.onWaitingMatch(msg.message);
            break;
          case 'match_start':
            this.lastInputHash = '';
            this.cb.onMatchStart(msg.roomCode, msg.playerId, msg.state);
            break;
          case 'state':
            this.cb.onStateUpdate(msg.state);
            break;
          case 'opponent_left':
            this.cb.onOpponentLeft(msg.message);
            break;
          case 'error':
            this.cb.onError(msg.message);
            break;
        }
      };

      ws.onerror = () => {
        this.connected = false;
        this.cb.onStatusChange(
          false,
          `未检测到联机服务端 (${url})，请运行 npm run server 启动`,
        );
      };

      ws.onclose = () => {
        this.connected = false;
        this.cb.onStatusChange(
          false,
          `联机服务连接已断开 (${url})，重新打开大厅可自动重连`,
        );
      };
    } catch {
      this.connected = false;
      this.cb.onStatusChange(false, '无法创建 WebSocket 连接');
    }
  }

  private send(msg: ClientMessage): boolean {
    if (!this.isConnected() || !this.ws) {
      this.cb.onError('尚未连接到联机服务端，请先确保已运行 npm run server。');
      return false;
    }
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  public quickMatch(characterId: CharacterPresetId): void {
    this.send({ type: 'quick_match', characterId });
  }

  public createRoom(characterId: CharacterPresetId): void {
    this.send({ type: 'create_room', characterId });
  }

  public joinRoom(roomCode: string, characterId: CharacterPresetId): void {
    this.send({ type: 'join_room', roomCode, characterId });
  }

  public leaveRoom(): void {
    if (this.isConnected() && this.ws) {
      this.ws.send(JSON.stringify({ type: 'leave_room' } satisfies ClientMessage));
    }
  }

  public requestRematch(): void {
    this.send({ type: 'rematch' });
  }

  public sendInput(input: InputFrame): void {
    if (!this.isConnected() || !this.ws) return;
    const hash = `${input.moveX},${input.moveY},${+input.attack},${+input.skill1},${+input.skill2},${+input.skill3},${+input.guard},${+input.dash}`;
    if (hash === this.lastInputHash) return;
    this.lastInputHash = hash;
    this.ws.send(JSON.stringify({ type: 'input', input } satisfies ClientMessage));
  }
}
