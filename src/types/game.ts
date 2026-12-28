export type TokenType =
  | 'car'
  | 'top_hat'
  | 'scottie_dog'
  | 'cat'
  | 'battleship'
  | 'boot'
  | 'thimble'
  | 'wheelbarrow';

export type ColorGroup =
  | 'brown'
  | 'light_blue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'dark_blue';

export type SpaceKind =
  | 'start'
  | 'street'
  | 'airport'
  | 'utility'
  | 'chance'
  | 'community'
  | 'tax'
  | 'jail'
  | 'auction'
  | 'free_parking'
  | 'bus_ticket'
  | 'go_to_jail'
  | 'birthday';

export interface PlayerTokenMeta {
  type: TokenType;
  label: string;
}

export interface PlayerColorMeta {
  hex: string;
  label: string;
}

export interface ColorGroupMeta {
  id: ColorGroup;
  label: string;
  city: string;
  hex: string;
  textHex: string;
  size: number;
  buildingCost: number;
}

export interface BoardSpace {
  index: number;
  key: string;
  name: string;
  shortName: string;
  city?: string;
  kind: SpaceKind;
  colorGroup?: ColorGroup;
  utilityIcon?: 'gas' | 'electric' | 'water';
  price?: number;
  mortgageValue?: number;
  houseCost?: number;
  depotCost?: number;
  /** Streets: [gol, 1c, 2c, 3c, 4c, hotel, zgârie-nori]. Airports: [1, 2, 3, 4]. Utilities: [1, 2, 3] multipliers. */
  rents?: readonly number[];
  taxAmount?: number;
  description: string;
}

export type GameStatus = 'lobby' | 'active' | 'finished';

export type TurnPhase =
  | 'awaiting_roll'
  | 'rolling'
  | 'moving'
  | 'action_required'
  | 'awaiting_end_turn';

export type SpeedDieFace = 1 | 2 | 3 | 'mr_monopoly' | 'bus';

export type MoveSource = 'dice' | 'bus_ticket' | 'card' | 'triple' | 'mr_monopoly';

export interface MoveTrace {
  moveId: string;
  playerId: string;
  from: number;
  to: number;
  path: number[];
  directJump?: boolean;
  passedStart?: boolean;
}

export interface FloatingBadge {
  id: string;
  playerId: string;
  text: string;
  tone: 'positive' | 'negative' | 'neutral' | 'gold';
  spaceIndex?: number | null;
  createdAt: string;
}

export interface RepairsBreakdown {
  houses: number;
  hotels: number;
  skyscrapers: number;
  depots: number;
  houseRate: number;
  hotelRate: number;
  skyscraperRate: number;
  depotRate: number;
  total: number;
}

export interface CardRevealPayload {
  revealId: string;
  deck: 'chance' | 'community' | 'bus';
  cardId: string;
  title: string;
  text: string;
  subtitle?: string;
  drawnByPlayerId: string;
  drawnByName: string;
  drawnByColor: string;
  expiresOthers?: boolean;
  repairsBreakdown?: RepairsBreakdown;
  requiresAck: boolean;
}

export type PendingTurnAction =
  | { type: 'buy_or_auction'; propertyKey: string; price: number; spaceIndex: number }
  | {
      type: 'pay_rent';
      propertyKey: string;
      ownerPlayerId: string;
      amount: number;
      spaceIndex: number;
    }
  | { type: 'pay_tax'; amount: number; spaceIndex: number; toFreeParking: boolean }
  | { type: 'choose_triple_destination' }
  | { type: 'choose_auction_property' }
  | { type: 'birthday_choice' }
  | { type: 'jail_mandatory_fine'; amount: number; pendingMoveSteps: number }
  | { type: 'card_payment'; amount: number; description: string; toFreeParking: boolean }
  | { type: 'auction_active'; auctionId: string; propertyKey: string }
  | { type: 'card_ack'; reveal: CardRevealPayload }
  | { type: 'card_pay_or_chance'; reveal: CardRevealPayload; amount: number }
  | { type: 'bus_ticket_drawn_choice'; reveal: CardRevealPayload }
  | { type: 'choose_bus_destination'; fromStartOfTurn: boolean }
  | {
      type: 'utility_rent_roll';
      propertyKey: string;
      ownerPlayerId: string;
      spaceIndex: number;
    };

export interface AuctionMeta {
  auctionId: string;
  extendedByPlayerIds: string[];
}

export interface DiceState {
  rollId?: string;
  die1?: number;
  die2?: number;
  speedDie?: SpeedDieFace | null;
  inJailRoll?: boolean;
  isDouble?: boolean;
  isTriple?: boolean;
  numericSum?: number;
  extraRollGranted?: boolean;
  pendingFollowUp?: 'mr_monopoly' | 'bus' | null;
  pending_speed_die_action?: 'mr_monopoly' | 'bus' | null;
  pendingAction?: PendingTurnAction | null;
  moveTrace?: MoveTrace | null;
  moveSource?: MoveSource;
  rollPurpose?: 'turn' | 'utility_rent';
  badges?: FloatingBadge[];
  auctionMeta?: AuctionMeta | null;
  rolledAt?: string;
}

export interface GameEvent {
  id: string;
  type: string;
  message: string;
  playerId?: string | null;
  spaceIndex?: number | null;
  cardReveal?: CardRevealPayload | null;
  createdAt: string;
}

export interface GameRecord {
  id: string;
  room_code: string;
  status: GameStatus;
  starting_money: number;
  free_parking_enabled: boolean;
  free_parking_pot: number;
  current_turn_player_id: string | null;
  turn_phase: TurnPhase;
  dice_state: DiceState;
  chance_deck: string[];
  community_deck: string[];
  bus_tickets_deck: string[];
  last_event: GameEvent | null;
  winner_player_id: string | null;
  created_at: string;
  finished_at: string | null;
}

export interface PlayerRecord {
  id: string;
  game_id: string;
  client_token: string;
  name: string;
  color: string;
  token_type: TokenType;
  turn_order: number;
  balance: number;
  position: number;
  in_jail: boolean;
  jail_turns: number;
  get_out_of_jail_cards: number;
  bus_tickets: number;
  doubles_streak: number;
  is_host: boolean;
  is_bankrupt: boolean;
  created_at: string;
}

export interface PropertyStateRecord {
  id: string;
  game_id: string;
  property_key: string;
  owner_player_id: string | null;
  /** 0 = gol, 1..4 = case, 5 = hotel, 6 = zgârie-nori */
  houses: number;
  has_depot: boolean;
  is_mortgaged: boolean;
  updated_at: string;
}

export interface TransactionRecord {
  id: string;
  game_id: string;
  from_player_id: string | null;
  to_player_id: string | null;
  amount: number;
  type: string;
  description: string;
  created_at: string;
}

export interface TradeRecord {
  id: string;
  game_id: string;
  from_player_id: string;
  to_player_id: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
  offer_cash: number;
  request_cash: number;
  offer_properties: string[];
  request_properties: string[];
  offer_jail_cards: number;
  request_jail_cards: number;
  offer_bus_tickets: number;
  request_bus_tickets: number;
  created_at: string;
  resolved_at: string | null;
}

export interface AuctionRecord {
  id: string;
  game_id: string;
  property_key: string;
  status: 'active' | 'completed' | 'cancelled';
  current_bid: number;
  highest_bidder_player_id: string | null;
  passed_player_ids: string[];
  ends_at: string;
  created_at: string;
  completed_at: string | null;
}

export interface RoomSnapshot {
  game: GameRecord;
  players: PlayerRecord[];
  properties: PropertyStateRecord[];
  transactions: TransactionRecord[];
  trades: TradeRecord[];
  activeAuction: AuctionRecord | null;
}

export interface MatchHistoryEntry {
  gameId: string;
  roomCode: string;
  status: GameStatus;
  playerCount: number;
  playerName: string;
  backend: 'supabase' | 'demo';
  updatedAt: string;
}

export interface ActiveSession {
  gameId: string;
  roomCode: string;
  readOnly: boolean;
}
