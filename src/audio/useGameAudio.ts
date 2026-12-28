import { useEffect, useRef } from 'react';
import type { PropertyStateRecord, RoomSnapshot } from '../types/game';
import { soundEngine } from './soundEngine';

function buildPropsMap(properties: readonly PropertyStateRecord[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const p of properties) {
    map.set(p.property_key, `${p.owner_player_id ?? ''}|${p.houses}|${p.has_depot ? 1 : 0}`);
  }
  return map;
}

export function useGameAudio(snapshot: RoomSnapshot | null, localPlayerId: string | null): void {
  const initializedGameIdRef = useRef<string | null>(null);
  const lastEventIdRef = useRef<string | null>(null);
  const prevPropsRef = useRef<Map<string, string>>(new Map());
  const prevAuctionRef = useRef<{ id: string | null; bid: number }>({ id: null, bid: 0 });
  const prevStatusRef = useRef<string | null>(null);
  const prevRollIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!snapshot) {
      initializedGameIdRef.current = null;
      lastEventIdRef.current = null;
      prevPropsRef.current = new Map();
      prevAuctionRef.current = { id: null, bid: 0 };
      prevStatusRef.current = null;
      prevRollIdRef.current = null;
      return;
    }

    const { game, properties, activeAuction } = snapshot;

    // On initial load or room switch, seed refs without replaying old SFX
    if (initializedGameIdRef.current !== game.id) {
      initializedGameIdRef.current = game.id;
      lastEventIdRef.current = game.last_event?.id ?? null;
      prevPropsRef.current = buildPropsMap(properties);
      prevAuctionRef.current = {
        id: activeAuction?.id ?? null,
        bid: activeAuction?.current_bid ?? 0,
      };
      prevStatusRef.current = game.status;
      prevRollIdRef.current = game.dice_state.rollId ?? null;
      return;
    }

    let playedBuildOnEvent = false;
    let playedRollOnEvent = false;

    const currentStatus = game.status;
    if (prevStatusRef.current !== 'finished' && currentStatus === 'finished') {
      soundEngine.playSfx('victory');
    }
    prevStatusRef.current = currentStatus;

    const rollId = game.dice_state.rollId ?? null;
    if (game.turn_phase === 'rolling' && rollId && rollId !== prevRollIdRef.current) {
      prevRollIdRef.current = rollId;
      playedRollOnEvent = true;
      soundEngine.playSfx('dice_roll');
    } else if (rollId) {
      prevRollIdRef.current = rollId;
    }

    const event = game.last_event;
    if (event && event.id !== lastEventIdRef.current) {
      lastEventIdRef.current = event.id;
      const reveal = event.cardReveal ?? null;

      if (reveal) {
        soundEngine.playSfx('card_flip');
        if (reveal.deck === 'bus') {
          soundEngine.playSfx('bus_ticket', { expiredOthers: Boolean(reveal.expiresOthers) });
        }
      }

      switch (event.type) {
        case 'dice_rolled':
        case 'utility_dice_rolled':
          if (!playedRollOnEvent) soundEngine.playSfx('dice_roll');
          break;
        case 'property_bought':
          soundEngine.playSfx('buy_property');
          break;
        case 'building_built':
          playedBuildOnEvent = true;
          soundEngine.playSfx('build_upgrade');
          break;
        case 'auction_won':
          soundEngine.playSfx('auction_win');
          break;
        case 'rent_paid': {
          const isIncoming = Boolean(localPlayerId && event.playerId && event.playerId !== localPlayerId);
          soundEngine.playSfx(isIncoming ? 'cash_in' : 'cash_out');
          break;
        }
        case 'payment_done':
        case 'jail_paid':
        case 'jail_mandatory_paid':
          soundEngine.playSfx('cash_out');
          break;
        case 'birthday_cash':
        case 'free_parking_won':
        case 'card_receive':
          soundEngine.playSfx('cash_in');
          break;
        case 'bus_ticket_used':
        case 'bus_die_bonus':
        case 'birthday_ticket':
        case 'bus_ticket_drawn':
          if (!reveal) soundEngine.playSfx('bus_ticket');
          break;
        case 'bus_ticket_expired_others':
          if (!reveal) soundEngine.playSfx('bus_ticket', { expiredOthers: true });
          break;
        case 'go_to_jail':
        case 'sent_to_jail':
        case 'three_doubles_jail':
          soundEngine.playSfx('jail');
          break;
        case 'trade_created':
          soundEngine.playSfx('trade_offer');
          break;
        case 'trade_accepted':
          soundEngine.playSfx('trade_done');
          break;
        case 'game_won':
          // Victory SFX handled by status transition above
          break;
        default:
          break;
      }
    }

    // Detect building upgrades directly from property state diffs as fallback
    const prevProps = prevPropsRef.current;
    let upgradedInDiff = false;
    for (const p of properties) {
      const prev = prevProps.get(p.property_key);
      if (prev) {
        const [, prevHousesRaw, prevDepotRaw] = prev.split('|');
        const prevHouses = Number(prevHousesRaw) || 0;
        const prevDepot = prevDepotRaw === '1';
        if (p.houses > prevHouses || (p.has_depot && !prevDepot)) {
          upgradedInDiff = true;
          break;
        }
      }
    }
    prevPropsRef.current = buildPropsMap(properties);
    if (upgradedInDiff && !playedBuildOnEvent) {
      soundEngine.playSfx('build_upgrade');
    }

    // Detect new auction bids
    const curAuctionId = activeAuction?.id ?? null;
    const curBid = activeAuction?.current_bid ?? 0;
    if (
      curAuctionId &&
      curAuctionId === prevAuctionRef.current.id &&
      curBid > prevAuctionRef.current.bid
    ) {
      soundEngine.playSfx('auction_bid');
    }
    prevAuctionRef.current = { id: curAuctionId, bid: curBid };
  }, [snapshot, localPlayerId]);
}
