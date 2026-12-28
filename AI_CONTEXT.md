# AI_CONTEXT — Monopoly Ediția Mega România 3D

## 1. Scop & Direcție Produs
Joc digital web complet 3D (în stil *Monopoly Mobile* / *Rento*, fără tablă fizică), multiplayer în timp real pentru **2–6 jucători**, optimizat **landscape** pentru **iOS Safari (PWA)**, **Android Chrome** și desktop.

Direcție vizuală: **Stylized Board Game Studio** (masă caldă din lemn mat, lumină ambientală caldă cu umbre moi, tabla crem-verde `#F6F5F0` / `#FFFFFF` / `#DCEAD9` / `#1D5B3A`, font `Plus Jakarta Sans` + `tabular-nums`, zero neon/mov, zero emoji-uri decorative).

---

## 2. Reguli Stricte de Izolare
- **Workspace / Repo:** exclusiv `monopoly-mega-3d/` (nu atinge niciun alt proiect).
- **Supabase (același proiect, namespace separat):** toate tabelele, indecșii, politicile RLS, privilegiile `GRANT` și canalele Realtime folosesc exclusiv prefixul **`mm3d_`**. Schema din `supabase/mm3d_schema.sql` este 100% idempotentă și non-distructivă.
- **Variabile de mediu (`.env.local`, gitignored):**
  - `VITE_MM3D_SUPABASE_URL`
  - `VITE_MM3D_SUPABASE_ANON_KEY`
  *(Cu `?demo=1` în URL sau fără `.env.local`, aplicația rulează izolat în **Mod Demo Local** via `BroadcastChannel`.)*
- **Browser storage:** toate cheile `localStorage` folosesc prefixul **`mm3d_v1_`**.
- **Port local:** Vite configurat pe **`5180`** (`strictPort: true`).
- **Deploy țintă ulterior:** serviciu Cloud Run separat `monopoly-mega-3d`, regiunea `europe-west1` *(momentan nu există `Dockerfile` / configurare Cloud Run în repo)*.

---

## 3. Arhitectură & Structura Fișierelor
- `supabase/mm3d_schema.sql` — 6 tabele `mm3d_*`, indecși `idx_mm3d_*`, RLS `mm3d_*_all`, `GRANT` `anon`/`authenticated`, `supabase_realtime` non-distructiv. *(Fazele 2 și 3 nu au necesitat migrări SQL noi.)*
- `src/types/game.ts` — tipuri complete (`MoveSource`, `RepairsBreakdown`, `CardRevealPayload`, `PendingTurnAction`, `TradeRecord`, `RoomSnapshot.trades`).
- `src/data/megaRomaniaBoard.ts` — cele **52 de spații** (`0..51`), **37 de proprietăți**, **8 pioni**, **8 culori**.
- `src/data/megaCards.ts` — toate cele **48 de cartonașe fizice oficiale 1:1** cuvânt cu cuvânt: **16 Șansă** (`chance_01..16`), **16 Cufărul Comunității** (`comm_01..16`), **16 Bilete de Autobuz** (`bus_01..03` cu `expiresOthers: true`, `bus_04..16` normale), Fisher-Yates shuffle, calcul reparații, spații valide pe latură (`getBusTicketValidSpaces`).
- `src/engine/`:
  - `megaRules.ts` — chirii, construire/vânzare uniformă, depozite, ipotecă/răscumpărare, Solvency Guard crescător după preț și `isPropertyTradable`.
  - `turnEngine.ts` — flux complet de ture, 3 zaruri Mega, duble/triple, 3 duble → Închisoare, `Mr. Monopoly`, `Autobuz`, Închisoare (3 ture), mișcare înapoi (`comm_16`, `chance_04`), flip card înainte de aplicare, `comm_11` (Amendă `M10` vs. `Șansă`), `comm_14` (chetă `M10` cu Solvency Guard), bilete de expirare, aruncare zaruri la Utilități prin Bilet Autobuz/Cărți, faliment & victorie.
  - Teste Vitest: `megaRules.test.ts`, `turnEngine.test.ts`, `megaCards.test.ts`.
- `src/services/`: `storage.ts`, `supabaseClient.ts`, `gameRepository.ts` (decks amestecate, `mm3d_trades` CRUD + acceptare atomică + subscripție Realtime, `mm3d_auctions`, `persistTurnMutation`), `gameActions.ts`.
- `src/components/scene/`: `boardLayout.ts`, `boardTextures.ts`, `Board3D.tsx` (highlight `bus` verde-auriu distinct + `triple`/`auction`), `Dice3D.tsx`, `PlayerTokens3D.tsx`, `Buildings3D.tsx`, `CameraRig.tsx`, `MonopolyScene3D.tsx`, `SceneErrorBoundary.tsx`.
- `src/components/hud/`:
  - `GameHUD.tsx` (`Auto-Cam: ON/OFF`, banner zaruri, bară compactă stânga-jos cu `Schimburi` + badge pulsatil, `Proprietăți`, `Jurnal`, `Regulament`).
  - `CardFlipModal.tsx` (animație flip 3D `rotateY(180deg)`, calcul reparații, expirare bilete, opțiuni `comm_11` și `Folosește acum` / `Păstrează`).
  - `TradeDrawer.tsx`, `PropertiesDrawer.tsx`, `JournalDrawer.tsx` (format 2 linii), `RulesDrawer.tsx` (`Mega | Clasic | FAQ`).
  - `TurnActionDock.tsx` (`Folosește Bilet Autobuz`, `utility_rent_roll`), `AuctionPanel.tsx`, `SolvencyDrawer.tsx`, `TitleDeedDrawer.tsx`, `VictoryOverlay.tsx`, `QrInviteModal.tsx`, `PortraitGuardOverlay.tsx`.

---

## 4. Plan pe Faze
- **Faza 1 (Completă):** fundație izolată, PWA landscape, schema SQL `mm3d_*`, date 1:1 Mega România, Home & Lobby live, scenă 3D completă, HUD, Title Deed, QR, Portrait Guard.
- **Faza 2 (Completă):** zaruri 3D Mega sincronizate, animație hop-by-hop + badge-uri plutitoare, `CameraRig` cu `Auto-Cam`, `turnEngine.ts` complet, Licitație Live 10s (`+30s`), Solvency Guard, administrare din tablă 3D, faliment & `VictoryOverlay`.
- **Faza 3 (Completă):** toate cele 48 de cartonașe oficiale 1:1, animație 3D flip (`CardFlipModal`), mecanica completă Bilete de Autobuz (expirare, alegere `Folosește acum / Păstrează`, highlight 3D pe latură, aruncare zaruri la Utilități), `TradeDrawer` (`mm3d_trades`), `PropertiesDrawer`, `JournalDrawer` (2 linii), `RulesDrawer` (3 tab-uri).
- **Faza 4:** efecte audio opționale, polish mobil final, `Dockerfile` și deploy Cloud Run separat (`monopoly-mega-3d`, `europe-west1`).
