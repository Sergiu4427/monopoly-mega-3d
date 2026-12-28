import {
  applyAutoLiquidate,
  applyBankruptcy,
  applyBirthdayChoice,
  applyBusDestination,
  applyBusTicketDrawnChoice,
  applyBuyProperty,
  applyCancelBusDestination,
  applyCardAck,
  applyEndTurn,
  applyPayJailFine,
  applyPaymentAction,
  applyPayOrChanceChoice,
  applyPostRollMovement,
  applyPropertyAction,
  applyStartUseBusTicket,
  applyTripleDestination,
  applyUseJailCard,
  hasActiveAuctionLock,
  resolveCurrentSpace,
  rollMegaDice,
  startRollPhase,
  startUtilityRentRoll,
  type PropertyManageAction,
} from '../engine/turnEngine';
import type { RoomSnapshot } from '../types/game';
import {
  acceptLiveTrade,
  cancelLiveTrade,
  createLiveTrade,
  extendLiveAuction30s,
  finalizeLiveAuction,
  passLiveAuction,
  persistTurnMutation,
  placeLiveBid,
  rejectLiveTrade,
  startLiveAuction,
} from './gameRepository';

export async function performRollDice(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  const active = snapshot.players.find((p) => p.id === snapshot.game.current_turn_player_id);
  if (!active || snapshot.game.turn_phase !== 'awaiting_roll') return snapshot;
  const roll = rollMegaDice(active.in_jail);
  return persistTurnMutation(snapshot.game.id, startRollPhase(snapshot, roll), 'awaiting_roll');
}

export async function performUtilityRentRoll(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  const roll = rollMegaDice(false);
  return persistTurnMutation(
    snapshot.game.id,
    startUtilityRentRoll(snapshot, roll),
    'action_required',
  );
}

export async function completeRollAnimation(
  snapshot: RoomSnapshot,
  rollId: string,
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  if (snapshot.game.turn_phase !== 'rolling' || snapshot.game.dice_state.rollId !== rollId) {
    return snapshot;
  }
  return persistTurnMutation(snapshot.game.id, applyPostRollMovement(snapshot), 'rolling');
}

export async function completeMoveAnimation(
  snapshot: RoomSnapshot,
  moveId: string,
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  if (
    snapshot.game.turn_phase !== 'moving' ||
    snapshot.game.dice_state.moveTrace?.moveId !== moveId
  ) {
    return snapshot;
  }
  return persistTurnMutation(snapshot.game.id, resolveCurrentSpace(snapshot), 'moving');
}

export async function performCardAck(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(snapshot.game.id, applyCardAck(snapshot), 'action_required');
}

export async function performPayOrChance(
  snapshot: RoomSnapshot,
  choice: 'pay' | 'chance',
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(
    snapshot.game.id,
    applyPayOrChanceChoice(snapshot, choice),
    'action_required',
  );
}

export async function performBusTicketDrawnChoice(
  snapshot: RoomSnapshot,
  choice: 'use_now' | 'keep',
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(
    snapshot.game.id,
    applyBusTicketDrawnChoice(snapshot, choice),
    'action_required',
  );
}

export async function performStartUseBusTicket(
  snapshot: RoomSnapshot,
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(snapshot.game.id, applyStartUseBusTicket(snapshot), 'awaiting_roll');
}

export async function performCancelBusDestination(
  snapshot: RoomSnapshot,
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(
    snapshot.game.id,
    applyCancelBusDestination(snapshot),
    'action_required',
  );
}

export async function performBusDestination(
  snapshot: RoomSnapshot,
  targetSpaceIndex: number,
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(
    snapshot.game.id,
    applyBusDestination(snapshot, targetSpaceIndex),
    'action_required',
  );
}

export async function performBuyProperty(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(snapshot.game.id, applyBuyProperty(snapshot), 'action_required');
}

export async function performDeclineAndAuction(
  snapshot: RoomSnapshot,
  propertyKey: string,
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return startLiveAuction(snapshot.game.id, propertyKey);
}

export async function performChooseAuctionProperty(
  snapshot: RoomSnapshot,
  propertyKey: string,
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return startLiveAuction(snapshot.game.id, propertyKey);
}

export async function performPayPending(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(snapshot.game.id, applyPaymentAction(snapshot), 'action_required');
}

export async function performBirthdayChoice(
  snapshot: RoomSnapshot,
  choice: 'cash' | 'bus_ticket',
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(
    snapshot.game.id,
    applyBirthdayChoice(snapshot, choice),
    'action_required',
  );
}

export async function performChooseTripleDestination(
  snapshot: RoomSnapshot,
  targetSpaceIndex: number,
): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(
    snapshot.game.id,
    applyTripleDestination(snapshot, targetSpaceIndex),
    'action_required',
  );
}

export async function performJailPayFine(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(snapshot.game.id, applyPayJailFine(snapshot), 'awaiting_roll');
}

export async function performJailUseCard(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(snapshot.game.id, applyUseJailCard(snapshot), 'awaiting_roll');
}

export async function performEndTurn(snapshot: RoomSnapshot): Promise<RoomSnapshot | null> {
  if (hasActiveAuctionLock(snapshot)) return snapshot;
  return persistTurnMutation(snapshot.game.id, applyEndTurn(snapshot), 'awaiting_end_turn');
}

export async function performPropertyManage(
  snapshot: RoomSnapshot,
  playerId: string,
  propertyKey: string,
  action: PropertyManageAction,
): Promise<RoomSnapshot | null> {
  return persistTurnMutation(
    snapshot.game.id,
    applyPropertyAction(snapshot, playerId, propertyKey, action),
  );
}

export async function performAutoLiquidate(
  snapshot: RoomSnapshot,
  playerId: string,
  targetCash: number,
): Promise<RoomSnapshot | null> {
  return persistTurnMutation(snapshot.game.id, applyAutoLiquidate(snapshot, playerId, targetCash));
}

export async function performDeclareBankruptcy(
  snapshot: RoomSnapshot,
  playerId: string,
  creditorPlayerId: string | null,
): Promise<RoomSnapshot | null> {
  return persistTurnMutation(
    snapshot.game.id,
    applyBankruptcy(snapshot, playerId, creditorPlayerId),
  );
}

export {
  acceptLiveTrade,
  cancelLiveTrade,
  createLiveTrade,
  extendLiveAuction30s,
  finalizeLiveAuction,
  passLiveAuction,
  placeLiveBid,
  rejectLiveTrade,
};
