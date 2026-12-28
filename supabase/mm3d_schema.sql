-- =============================================================================
-- Monopoly Ediția Mega România 3D — Schema Supabase izolată (mm3d_*)
-- -----------------------------------------------------------------------------
-- REGULI DE SIGURANȚĂ & IZOLARE:
-- 1. 100% non-distructiv și idempotent: nu șterge, nu modifică și nu resetează
--    nicio tabelă, funcție, politică sau publicație existentă fără prefixul mm3d_.
-- 2. Poate fi rulat în siguranță în Supabase SQL Editor chiar dacă există deja
--    alte tabele (ex. jocuri anterioare) în același proiect Supabase.
-- 3. Toate tabelele mm3d_* sunt adăugate individual și non-distructiv în
--    publicația supabase_realtime.
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Camere / Jocuri
create table if not exists public.mm3d_games (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  status text not null default 'lobby'
    check (status in ('lobby', 'active', 'finished')),
  starting_money integer not null default 2500
    check (starting_money >= 500 and starting_money <= 10000),
  free_parking_enabled boolean not null default false,
  free_parking_pot integer not null default 0
    check (free_parking_pot >= 0),
  current_turn_player_id uuid,
  turn_phase text not null default 'awaiting_roll'
    check (turn_phase in ('awaiting_roll', 'rolling', 'moving', 'action_required', 'awaiting_end_turn')),
  dice_state jsonb not null default '{}'::jsonb,
  chance_deck jsonb not null default '[]'::jsonb,
  community_deck jsonb not null default '[]'::jsonb,
  bus_tickets_deck jsonb not null default '[]'::jsonb,
  last_event jsonb,
  winner_player_id uuid,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

-- 2. Jucători
create table if not exists public.mm3d_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.mm3d_games(id) on delete cascade,
  client_token text not null,
  name text not null,
  color text not null,
  token_type text not null
    check (token_type in ('car', 'top_hat', 'scottie_dog', 'cat', 'battleship', 'boot', 'thimble', 'wheelbarrow')),
  turn_order integer not null default 0,
  balance integer not null default 2500,
  position integer not null default 0
    check (position >= 0 and position <= 51),
  in_jail boolean not null default false,
  jail_turns integer not null default 0
    check (jail_turns >= 0 and jail_turns <= 3),
  get_out_of_jail_cards integer not null default 0
    check (get_out_of_jail_cards >= 0),
  bus_tickets integer not null default 0
    check (bus_tickets >= 0),
  doubles_streak integer not null default 0
    check (doubles_streak >= 0 and doubles_streak <= 3),
  is_host boolean not null default false,
  is_bankrupt boolean not null default false,
  created_at timestamptz not null default now(),
  unique (game_id, client_token)
);

-- 3. Starea proprietăților (37 de proprietăți per meci)
create table if not exists public.mm3d_properties_state (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.mm3d_games(id) on delete cascade,
  property_key text not null,
  owner_player_id uuid references public.mm3d_players(id) on delete set null,
  houses integer not null default 0
    check (houses >= 0 and houses <= 6),
  has_depot boolean not null default false,
  is_mortgaged boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (game_id, property_key)
);

-- 4. Jurnal tranzacții (banca + jucători)
create table if not exists public.mm3d_transactions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.mm3d_games(id) on delete cascade,
  from_player_id uuid references public.mm3d_players(id) on delete set null,
  to_player_id uuid references public.mm3d_players(id) on delete set null,
  amount integer not null,
  type text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- 5. Schimburi live între jucători (pregătit pentru Faza 3–4)
create table if not exists public.mm3d_trades (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.mm3d_games(id) on delete cascade,
  from_player_id uuid not null references public.mm3d_players(id) on delete cascade,
  to_player_id uuid not null references public.mm3d_players(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'cancelled', 'expired')),
  offer_cash integer not null default 0 check (offer_cash >= 0),
  request_cash integer not null default 0 check (request_cash >= 0),
  offer_properties jsonb not null default '[]'::jsonb,
  request_properties jsonb not null default '[]'::jsonb,
  offer_jail_cards integer not null default 0 check (offer_jail_cards >= 0),
  request_jail_cards integer not null default 0 check (request_jail_cards >= 0),
  offer_bus_tickets integer not null default 0 check (offer_bus_tickets >= 0),
  request_bus_tickets integer not null default 0 check (request_bus_tickets >= 0),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- 6. Licitații live în 10 secunde (pregătit pentru Faza 3–4)
create table if not exists public.mm3d_auctions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.mm3d_games(id) on delete cascade,
  property_key text not null,
  status text not null default 'active'
    check (status in ('active', 'completed', 'cancelled')),
  current_bid integer not null default 0 check (current_bid >= 0),
  highest_bidder_player_id uuid references public.mm3d_players(id) on delete set null,
  passed_player_ids jsonb not null default '[]'::jsonb,
  ends_at timestamptz not null default (now() + interval '10 seconds'),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Indecși izolați mm3d_*
create index if not exists idx_mm3d_games_room_code on public.mm3d_games(room_code);
create index if not exists idx_mm3d_players_game_id on public.mm3d_players(game_id);
create index if not exists idx_mm3d_properties_state_game_prop on public.mm3d_properties_state(game_id, property_key);
create index if not exists idx_mm3d_transactions_game_created on public.mm3d_transactions(game_id, created_at desc);
create index if not exists idx_mm3d_trades_game_status on public.mm3d_trades(game_id, status);
create index if not exists idx_mm3d_auctions_game_status on public.mm3d_auctions(game_id, status);

-- Row Level Security (politici izolate mm3d_*_all)
alter table public.mm3d_games enable row level security;
alter table public.mm3d_players enable row level security;
alter table public.mm3d_properties_state enable row level security;
alter table public.mm3d_transactions enable row level security;
alter table public.mm3d_trades enable row level security;
alter table public.mm3d_auctions enable row level security;

do $$
declare
  spec record;
begin
  for spec in
    select * from (values
      ('mm3d_games', 'mm3d_games_all'),
      ('mm3d_players', 'mm3d_players_all'),
      ('mm3d_properties_state', 'mm3d_properties_state_all'),
      ('mm3d_transactions', 'mm3d_transactions_all'),
      ('mm3d_trades', 'mm3d_trades_all'),
      ('mm3d_auctions', 'mm3d_auctions_all')
    ) as t(tbl, pol)
  loop
    if not exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and tablename = spec.tbl
        and policyname = spec.pol
    ) then
      execute format(
        'create policy %I on public.%I for all to anon, authenticated using (true) with check (true)',
        spec.pol,
        spec.tbl
      );
    end if;
  end loop;
end $$;

-- Publicație Realtime — adăugare STRICT non-distructivă pentru tabelele mm3d_*
do $$
declare
  tbl text;
  tables text[] := array[
    'mm3d_games',
    'mm3d_players',
    'mm3d_properties_state',
    'mm3d_transactions',
    'mm3d_trades',
    'mm3d_auctions'
  ];
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array tables loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = tbl
      ) then
        execute format('alter publication supabase_realtime add table public.%I', tbl);
      end if;
    end loop;
  end if;
end $$;

-- Privilegii de tabel pentru rolurile anon & authenticated (necesare împreună cu RLS)
grant select, insert, update, delete on public.mm3d_games to anon, authenticated;
grant select, insert, update, delete on public.mm3d_players to anon, authenticated;
grant select, insert, update, delete on public.mm3d_properties_state to anon, authenticated;
grant select, insert, update, delete on public.mm3d_transactions to anon, authenticated;
grant select, insert, update, delete on public.mm3d_trades to anon, authenticated;
grant select, insert, update, delete on public.mm3d_auctions to anon, authenticated;

