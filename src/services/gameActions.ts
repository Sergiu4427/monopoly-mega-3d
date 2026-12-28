import {
  applyAutoLiquidate,
  applyBankruptcy,
  applyBirthdayChoice,
  applyBuyProperty,
  applyEndTurn,
  applyPayJailFine,
  applyPaymentAction,
  applyPostRollMovement,
  applyPropertyAction,
  applyTripleDestination,
  applyUseJailCard,
  resolveCurrentSpace,
  rollMegaDice,
  startRollPhase,
  type PropertyManageAction,
} from '../engine/turnEngine';
import type { RoomSnapshot } from '../types/game';
import {
  extendLiveAuction30s,
  finalizeLiveAuction,
  passLiveAuction,
  persistTurnMutation,
  placeLiveBid,
  startLiveAuction,
} from './gameRepository';

export async function performRollDice(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  const active = snapshot.players.find((p) => p.id === snapshot.game.current_turn_player_id);
  if (!active || snapshot.game.turn_phase !== 'awaiting_roll') return snapshot;
  const roll = rollMegaDice(active.in_jail);
  const mutation = startRollPhase(snapshot, roll);
  return persistTurnMutation(snapshot.game.id, mutation, 'awaiting_roll');
}

export async function completeRollAnimation(
  snapshot: RoomSnapshot,
  rollId: string,
): Promise<RoomSnapshot | null> {
  if (
    snapshot.game.turn_phase !== 'rolling' ||
    snapshot.game.dice_state.rollId !== rollId
  ) {
    return snapshot;
  }
  const mutation = applyPostRollMovement(snapshot);
  return persistTurnMutation(snapshot.game.id, mutation, 'rolling');
}

export async function completeMoveAnimation(
  snapshot: RoomSnapshot,
  moveId: string,
): Promise<RoomSnapshot | null> {
  if (
    snapshot.game.turn_phase !== 'moving' ||
    snapshot.game.dice_state.moveTrace?.moveId !== moveId
  ) {
    return snapshot;
  }
  const mutation = resolveCurrentSpace(snapshot);
  return persistTurnMutation(snapshot.game.id, mutation, 'moving');
}

export async function performBuyProperty(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  const mutation = applyBuyProperty(snapshot);
  return persistTurnMutation(snapshot.game.id, mutation, 'action_required');
}

export async function performDeclineAndAuction(
  snapshot: RoomSnapshot,
  propertyKey: string,
): Promise<RoomSnapshot | null> {
  return startLiveAuction(snapshot.game.id, propertyKey);
}

export async function performChooseAuctionProperty(
  snapshot: RoomSnapshot,
  propertyKey: string,
): Promise<RoomSnapshot | null> {
  return startLiveAuction(snapshot.game.id, propertyKey);
}

export async function performPayPending(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  const mutation = applyPaymentAction(snapshot);
  return persistTurnMutation(snapshot.game.id, mutation, 'action_required');
}

export async function performBirthdayChoice(
  snapshot: RoomSnapshot,
  choice: 'cash' | 'bus_ticket',
): Promise<RoomSnapshot | null> {
  const mutation = applyBirthdayChoice(snapshot, choice);
  return persistTurnMutation(snapshot.game.id, mutation, 'action_required');
}

export async function performChooseTripleDestination(
  snapshot: RoomSnapshot,
  targetSpaceIndex: number,
): Promise<RoomSnapshot | null> {
  const mutation = applyTripleDestination(snapshot, targetSpaceIndex);
  return persistTurnMutation(snapshot.game.id, mutation, 'action_required');
}

export async function performJailPayFine(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  const mutation = applyPayJailFine(snapshot);
  return persistTurnMutation(snapshot.game.id, mutation, 'awaiting_roll');
}

export async function performJailUseCard(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  const mutation = applyUseJailCard(snapshot);
  return persistTurnMutation(snapshot.game.id, mutation, 'awaiting_roll');
}

export async function performEndTurn(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  const mutation = applyEndTurn(snapshot);
  return persistTurnMutation(snapshot.game.id, mutation, 'awaiting_end_turn');
}

export async function performPropertyManage(
  snapshot: RoomSnapshot,
  playerId: string,
  propertyKey: string,
  action: PropertyManageAction,
): Promise<RoomSnapshot | null> {
  const mutation = applyPropertyAction(snapshot, playerId, propertyKey, action);
  return persistTurnMutation(snapshot.game.id, mutation);
}

export async function performAutoLiquidate(
  snapshot: RoomSnapshot,
  playerId: string,
  targetCash: number,
): Promise<RoomSnapshot | null> {
  const mutation = applyAutoLiquidate(snapshot, playerId, targetCash);
  return persistTurnMutation(snapshot.game.id, mutation);
}

export async function performDeclareBankruptcy(
  snapshot: RoomSnapshot,
  playerId: string,
  creditorPlayerId: string | null,
): Promise<RoomSnapshot | null> {
  const mutation = applyBankruptcy(snapshot, playerId, creditorPlayerId);
  return persistTurnMutation(snapshot.game.id, mutation);
}

export {
  extendLiveAuction30s,
  finalizeLiveAuction,
  passLiveAuction,
  placeLiveBid,
};
