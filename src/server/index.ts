import { WebSocket, WebSocketServer } from 'ws';
import { FRAME_MS } from '../shared/constants';
import type { ClientMessage, ServerMessage } from '../shared/netProtocol';
import {
  createEmptyInput,
  createInitialGameState,
  stepGame,
} from '../shared/simulation';
import { CHARACTER_PRESETS, type CharacterPresetId } from '../shared/skills';
import type { GameState, InputFrame, PlayerId } from '../shared/types';

const PORT = Number(process.env.PORT ?? 8787);

interface ClientSession {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  playerId: PlayerId | null;
  characterId: CharacterPresetId;
}

interface Room {
  code: string;
  players: [ClientSession | null, ClientSession | null];
  inputs: [InputFrame, InputFrame];
  state: GameState | null;
  timer: ReturnType<typeof setInterval> | null;
  rematchVotes: Set<PlayerId>;
}

const rooms = new Map<string, Room>();
const matchQueue: ClientSession[] = [];
let nextClientSeq = 1;

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-6);
}

function removeFromQueue(client: ClientSession): void {
  const idx = matchQueue.indexOf(client);
  if (idx !== -1) matchQueue.splice(idx, 1);
}

function stopRoomLoop(room: Room): void {
  if (room.timer) {
    clearInterval(room.timer);
    room.timer = null;
  }
}

function startRoomMatch(room: Room): void {
  const [p0, p1] = room.players;
  if (!p0 || !p1) return;

  stopRoomLoop(room);
  room.rematchVotes.clear();
  room.inputs = [createEmptyInput(), createEmptyInput()];

  const c0 = CHARACTER_PRESETS[p0.characterId] ?? CHARACTER_PRESETS.beisheng;
  const c1 = CHARACTER_PRESETS[p1.characterId] ?? CHARACTER_PRESETS.rin;
  room.state = createInitialGameState(c0, c1);

  send(p0.ws, {
    type: 'match_start',
    roomCode: room.code,
    playerId: 0,
    state: room.state,
  });
  send(p1.ws, {
    type: 'match_start',
    roomCode: room.code,
    playerId: 1,
    state: room.state,
  });

  // 服务端 60Hz 权威仿真循环
  room.timer = setInterval(() => {
    if (!room.state) return;
    stepGame(room.state, room.inputs[0], room.inputs[1]);

    const payload = JSON.stringify({
      type: 'state',
      state: room.state,
    } satisfies ServerMessage);

    if (p0.ws.readyState === WebSocket.OPEN) p0.ws.send(payload);
    if (p1.ws.readyState === WebSocket.OPEN) p1.ws.send(payload);
  }, FRAME_MS);
}

function leaveCurrentRoom(client: ClientSession): void {
  removeFromQueue(client);
  if (!client.roomCode) return;

  const room = rooms.get(client.roomCode);
  const oldPid = client.playerId;
  client.roomCode = null;
  client.playerId = null;

  if (!room) return;
  stopRoomLoop(room);

  if (oldPid !== null) {
    room.players[oldPid] = null;
  }

  const other = room.players[0] ?? room.players[1];
  if (other) {
    other.roomCode = null;
    other.playerId = null;
    send(other.ws, {
      type: 'opponent_left',
      message: '对手已离开房间或断开连接。',
    });
  }

  rooms.delete(room.code);
}

const wss = new WebSocketServer({ port: PORT });

wss.on('listening', () => {
  console.log(`[AfterSchoolArena] WebSocket 权威联机服务端已启动: ws://0.0.0.0:${PORT}`);
});

wss.on('connection', (ws) => {
  const client: ClientSession = {
    id: `P${nextClientSeq++}`,
    ws,
    roomCode: null,
    playerId: null,
    characterId: 'beisheng',
  };

  send(ws, { type: 'connected', clientId: client.id });

  ws.on('message', (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(String(raw)) as ClientMessage;
    } catch {
      return;
    }

    switch (msg.type) {
      case 'create_room': {
        leaveCurrentRoom(client);
        client.characterId = msg.characterId in CHARACTER_PRESETS ? msg.characterId : 'beisheng';
        const code = generateRoomCode();
        const room: Room = {
          code,
          players: [client, null],
          inputs: [createEmptyInput(), createEmptyInput()],
          state: null,
          timer: null,
          rematchVotes: new Set(),
        };
        rooms.set(code, room);
        client.roomCode = code;
        client.playerId = 0;
        send(ws, { type: 'room_created', roomCode: code, playerId: 0 });
        break;
      }

      case 'join_room': {
        leaveCurrentRoom(client);
        const code = msg.roomCode.trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'error', message: `房间 ${code} 不存在，请检查房间码。` });
          return;
        }
        if (room.players[1] !== null) {
          send(ws, { type: 'error', message: `房间 ${code} 已满员。` });
          return;
        }
        client.characterId = msg.characterId in CHARACTER_PRESETS ? msg.characterId : 'rin';
        room.players[1] = client;
        client.roomCode = code;
        client.playerId = 1;
        startRoomMatch(room);
        break;
      }

      case 'quick_match': {
        leaveCurrentRoom(client);
        client.characterId = msg.characterId in CHARACTER_PRESETS ? msg.characterId : 'beisheng';

        // 清理已断开的排队者
        while (matchQueue.length > 0 && matchQueue[0].ws.readyState !== WebSocket.OPEN) {
          matchQueue.shift();
        }

        if (matchQueue.length > 0) {
          const opponent = matchQueue.shift()!;
          const code = generateRoomCode();
          const room: Room = {
            code,
            players: [opponent, client],
            inputs: [createEmptyInput(), createEmptyInput()],
            state: null,
            timer: null,
            rematchVotes: new Set(),
          };
          rooms.set(code, room);
          opponent.roomCode = code;
          opponent.playerId = 0;
          client.roomCode = code;
          client.playerId = 1;
          startRoomMatch(room);
        } else {
          matchQueue.push(client);
          send(ws, {
            type: 'waiting_match',
            message: '正在匹配在线对手...（可以再开一个浏览器标签页点击「开始匹配」立刻开打）',
          });
        }
        break;
      }

      case 'input': {
        if (!client.roomCode || client.playerId === null) return;
        const room = rooms.get(client.roomCode);
        if (!room) return;
        room.inputs[client.playerId] = msg.input;
        break;
      }

      case 'rematch': {
        if (!client.roomCode || client.playerId === null) return;
        const room = rooms.get(client.roomCode);
        if (!room || !room.players[0] || !room.players[1]) return;
        // 任一方点击再来一局直接重开（演示更顺畅）
        startRoomMatch(room);
        break;
      }

      case 'leave_room': {
        leaveCurrentRoom(client);
        break;
      }
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(client);
  });
});
