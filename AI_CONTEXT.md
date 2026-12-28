# AI_CONTEXT — Monopoly Ediția Mega România 3D

## 1. Scop & Direcție Produs
Joc digital web complet 3D (în stil *Monopoly Mobile* / *Rento*, fără tablă fizică), multiplayer în timp real pentru **2–6 jucători**, optimizat **landscape** pentru **iOS Safari (PWA)**, **Android Chrome** și desktop.

Direcție vizuală: **Stylized Board Game Studio** (masă caldă din lemn mat, lumină ambientală caldă cu umbre moi, tabla crem-verde `#F6F5F0` / `#DCEAD9` / `#1D5B3A`, font `Plus Jakarta Sans` + `tabular-nums`, zero neon/mov, zero emoji-uri decorative).

---

## 2. Reguli Stricte de Izolare
- **Workspace / Repo:** exclusiv `monopoly-mega-3d/` (nu atinge niciun alt proiect).
- **Supabase (același proiect, namespace separat):** toate tabelele, indecșii, politicile RLS, privilegiile `GRANT` și canalele Realtime folosesc exclusiv prefixul **`mm3d_`**. Schema din `supabase/mm3d_schema.sql` este 100% idempotentă și non-distructivă.
- **Variabile de mediu (`.env.local`, gitignored):**
  - `VITE_MM3D_SUPABASE_URL`
  - `VITE_MM3D_SUPABASE_ANON_KEY`
  *(Dacă `.env.local` lipsește/e gol sau URL-ul conține `?demo=1`, aplicația pornește automat în **Mod Demo Local** cu sincronizare multi-tab prin `BroadcastChannel`, fără a scrie nimic în Supabase.)*
- **Browser storage:** toate cheile din `localStorage` folosesc prefixul **`mm3d_v1_`**:
  - `mm3d_v1_client_token`
  - `mm3d_v1_player_name`
  - `mm3d_v1_history`
  - `mm3d_v1_demo_db`
  - `mm3d_v1_active_session`
- **Port local:** Vite configurat pe **`5180`** (`strictPort: true`).
- **Deploy țintă ulterior:** serviciu Cloud Run separat `monopoly-mega-3d`, regiunea `europe-west1` *(momentan nu există `Dockerfile` / configurare Cloud Run în repo)*.

---

## 3. Arhitectură & Structura Fișierelor
- `supabase/mm3d_schema.sql` — 6 tabele `mm3d_*` (`mm3d_games`, `mm3d_players`, `mm3d_properties_state`, `mm3d_transactions`, `mm3d_trades`, `mm3d_auctions`), indecși `idx_mm3d_*`, RLS `mm3d_*_all`, `GRANT SELECT/INSERT/UPDATE/DELETE` pentru `anon`/`authenticated` și adăugare non-distructivă în `supabase_realtime`. *(Faza 2 nu necesită migrare SQL nouă.)*
- `src/types/game.ts` — tipuri stricte de domeniu (`SpeedDieFace`, `MoveTrace`, `FloatingBadge`, `PendingTurnAction`, `AuctionMeta`, `DiceState`, `RoomSnapshot.activeAuction`).
- `src/data/megaRomaniaBoard.ts` — sursă unică de adevăr pentru cele **52 de spații** (`0..51`), **37 de proprietăți**, **8 pioni reali** și **8 culori saturate**.
- `src/data/megaCards.ts` — cărți provizorii *Șansă* și *Cufărul Comunității* pentru fluxul complet din Faza 2.
- `src/engine/`:
  - `megaRules.ts` — reguli pure: chirii (majoritate `2×`, monopol `3×`, 1–4 case, hotel, zgârie-nori, aeroporturi + depozit `2×`, utilități `4×/10×/20×`), construire/vânzare uniformă, depozite, ipotecă/răscumpărare, `getLiquidationOptions` (sortat strict crescător după preț) și `checkSolvency`.
  - `turnEngine.ts` — motor complet de ture (`awaiting_roll → rolling → moving → action_required → awaiting_end_turn`): 3 zaruri Mega (`1,2,3,mr_monopoly,mr_monopoly,bus`), duble/triple, 3 duble → Închisoare, `Mr. Monopoly`, `Autobuz`, Închisoare (3 ture + amendă obligatorie `M50`), toate cele 52 de spații, auto-lichidare, faliment și condiție de victorie.
  - `megaRules.test.ts` & `turnEngine.test.ts` — suite Vitest complete.
- `src/services/`:
  - `storage.ts` — wrapper `localStorage` izolat (`mm3d_v1_*`).
  - `supabaseClient.ts` — client Supabase izolat (`VITE_MM3D_*`).
  - `gameRepository.ts` — strat unificat Live Supabase / Demo Local (`?demo=1`), `persistTurnMutation` cu gardă `turn_phase`, licitații live `mm3d_auctions` (start, bid, pass, `+30s` per jucător, finalizare idempotentă) și subscripție Realtime pe toate tabelele `mm3d_*`.
  - `gameActions.ts` — orchestrator curat pentru toate acțiunile din UI.
- `src/components/scene/`:
  - `boardLayout.ts`, `boardTextures.ts`, `Board3D.tsx` (inclusiv highlight `selectableSpaces` pentru Triplă și spațiul Licitație).
  - `Dice3D.tsx` — 2 zaruri standard + 1 Zar de viteză Mega cu texturi `CanvasTexture` și animație parabolică sincronizată (~1.2s) pe toate dispozitivele prin `dice_state.rollId`.
  - `PlayerTokens3D.tsx` — 8 pioni 3D argintii, săritură parabolică hop-by-hop, poziționare reală celulă vs. „În vizită” la Închisoare, badge-uri plutitoare animate (`+M200 START`, `-M350`, `Închisoare!`).
  - `Buildings3D.tsx`, `CameraRig.tsx` (`Auto-Cam: ON/OFF`, urmărire zaruri/pion cu cedare imediată la drag-ul utilizatorului), `MonopolyScene3D.tsx`, `SceneErrorBoundary.tsx`.
- `src/components/home/` — `HomeScreen.tsx` & `LobbyScreen.tsx`.
- `src/components/hud/`:
  - `GameHUD.tsx` (toggle `Auto-Cam: ON/OFF`, banner rezultat zaruri, indicatori Închisoare/Autobuz/Faliment).
  - `TurnActionDock.tsx` (aruncare zaruri, opțiuni Închisoare, cumpărare/licitație, plăți/solvabilitate, cadou, selectare Triplă/Licitație, `Încheie tura`).
  - `AuctionPanel.tsx` (timer 10s sincronizat, `+M10/+M50/+M100`, manual, Fold, Bani Automat & Manual `+30s`).
  - `SolvencyDrawer.tsx` (listă crescătoare după preț, lichidare automată, `Plătește acum`, `Declară Faliment`).
  - `TitleDeedDrawer.tsx` (administrare directă din tabla 3D: construire/vânzare case/hotel/zgârie-nori/depozit, ipotecare/răscumpărare).
  - `VictoryOverlay.tsx`, `QrInviteModal.tsx`, `PortraitGuardOverlay.tsx`.

---

## 4. Plan pe Faze
- **Faza 1 (Completă):** fundație izolată, PWA landscape, schema SQL `mm3d_*` + `GRANT`, date 1:1 Mega România, Home & Lobby live, scenă 3D completă, HUD compact, Title Deed, QR, Portrait Guard.
- **Faza 2 (Completă):** zaruri 3D Mega sincronizate real-time, animație hop-by-hop + badge-uri plutitoare, `CameraRig` cu `Auto-Cam: ON/OFF`, `turnEngine.ts` complet (duble/triple/3 duble, Mr. Monopoly, Autobuz, Închisoare 3 ture, toate cele 52 de spații), Licitație Live 10s (`+30s`), Solvency Guard („Fă rost de bani”), construire/ipotecare direct din tablă 3D, faliment & `VictoryOverlay`.
- **Faza 3:** pachetele complete & animații 3D pentru *Șansă*, *Cufărul Comunității* și *Bilete de Autobuz*, plus schimburi live (`mm3d_trades`).
- **Faza 4:** efecte audio opționale, polish mobil final, `Dockerfile` și deploy Cloud Run separat (`monopoly-mega-3d`, `europe-west1`).
