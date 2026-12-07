import type { CharacterPresetId } from './skills';
import type { GameState, InputFrame, PlayerId } from './types';

export type ClientMessage =
  | { type: 'quick_match'; characterId: CharacterPresetId }
  | { type: 'create_room'; characterId: CharacterPresetId }
  | { type: 'join_room'; roomCode: string; characterId: CharacterPresetId }
  | { type: 'leave_room' }
  | { type: 'input'; input: InputFrame }
  | { type: 'rematch' };

export type ServerMessage =
  | { type: 'connected'; clientId: string }
  | { type: 'room_created'; roomCode: string; playerId: PlayerId }
  | { type: 'waiting_match'; message: string }
  | { type: 'match_start'; roomCode: string; playerId: PlayerId; state: GameState }
  | { type: 'state'; state: GameState }
  | { type: 'opponent_left'; message: string }
  | { type: 'error'; message: string };
