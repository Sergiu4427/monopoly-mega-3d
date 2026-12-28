# AI_CONTEXT — Monopoly Ediția Mega România 3D

## 1. Scop & Direcție Produs
Joc digital web complet 3D (în stil *Monopoly Mobile* / *Rento*, fără tablă fizică), multiplayer în timp real pentru **2–6 jucători**, optimizat **landscape** pentru **iOS Safari (PWA)**, **Android Chrome** și desktop. Versiune curentă: **`v1.1.0`** (Fazele 1–4 + update-ul `v1.1.0` de stabilitate, performanță 60fps, audio redesign și polish vizual).

Direcție vizuală: **Stylized Board Game Studio** (masă caldă din lemn mat, lumină ambientală caldă cu umbre moi, tabla crem-verde `#F6F5F0` / `#FFFFFF` / `#DCEAD9` / `#1D5B3A`, font `Plus Jakarta Sans` + `tabular-nums`, zero neon/mov, zero emoji-uri decorative).

---

## 2. Reguli Stricte de Izolare
- **Workspace / Repo:** exclusiv `monopoly-mega-3d/` (nu atinge niciun alt proiect, nici `monopoly-mega-ro`).
- **Supabase (același proiect, namespace separat):** toate tabelele, indecșii, politicile RLS, privilegiile `GRANT` și canalele Realtime folosesc exclusiv prefixul **`mm3d_`**. Schema din `supabase/mm3d_schema.sql` este 100% idempotentă și non-distructivă.
- **Variabile de mediu (`.env.local`, gitignored):**
  - `VITE_MM3D_SUPABASE_URL`
  - `VITE_MM3D_SUPABASE_ANON_KEY`
  *(Cu `?demo=1` în URL sau fără `.env.local`, aplicația rulează izolat în **Mod Demo Local** via `BroadcastChannel`.)*
- **Browser storage:** toate cheile `localStorage` folosesc prefixul **`mm3d_v1_`** (inclusiv `mm3d_v1_audio_prefs`).
- **Port local:** Vite configurat pe **`5180`** (`strictPort: true`).
- **Deploy Cloud Run:** serviciu separat **`monopoly-mega-3d`**, regiunea **`europe-west1`** (proiect `forward-truck-z3zd3`, fără a atinge `monopoly-mega-ro`). Include atât `Dockerfile` + `nginx.conf` (multi-stage port `8080`), cât și `server.mjs` + `Procfile` + `.gcloudignore` pentru runtime Cloud Run Starter Tier (`--no-build --base-image=nodejs22 --run-upload`).

---

## 3. Arhitectură & Structura Fișierelor
- `supabase/mm3d_schema.sql` — 6 tabele `mm3d_*`, indecși `idx_mm3d_*`, RLS `mm3d_*_all`, `GRANT` `anon`/`authenticated`, `supabase_realtime` non-distructiv.
- `src/audio/`:
  - `soundEngine.ts` — engine Web Audio API 100% self-contained cu **4 piese muzicale ritmate pe 8 măsuri** (`bossa` implicit, `jazz`, `lofi`, `classic`), `setMusicTrack` / `nextMusicTrack`, deblocare iOS Safari, pauză la `visibilitychange`, **17 SFX** filtrate natural (`pawn_hop` woodblock cu throttle `90ms`, `pawn_swoosh` pentru salturi lungi, `dice_roll` lemnos, acorduri calde), persistență `mm3d_v1_audio_prefs`.
  - `useGameAudio.ts` — mapare reactivă a evenimentelor live (`last_event`, `cardReveal`, diff proprietăți/licitații, victorie) către SFX fără spam la montare.
  - `soundEngine.test.ts` — teste unitare (valori implicite, 4 piese, `nextMusicTrack`, persistență, clamping, mute, throttle `pawn_hop`, siguranță fără `AudioContext`).
- `src/types/game.ts` — tipuri complete (`DiceState.pending_speed_die_action`, `FloatingBadge` cu `tone: 'gold'` și `spaceIndex`, `CardRevealPayload`, `PendingTurnAction`, `TradeRecord`, `RoomSnapshot`).
- `src/data/megaRomaniaBoard.ts` — cele **52 de spații** (`0..51`), **37 de proprietăți**, **8 pioni**, **8 culori**.
- `src/data/megaCards.ts` — toate cele **48 de cartonașe fizice oficiale 1:1** (16 Șansă, 16 Cufărul Comunității, 16 Bilete de Autobuz din care 3 de expirare).
- `src/engine/`:
  - `megaRules.ts` — chirii, construire/vânzare uniformă, depozite, ipotecă/răscumpărare, Solvency Guard, `isPropertyTradable` și `calculatePlayerNetWorth`.
  - `boardDisplay.ts` — `computeBoardOwnershipDisplay` + `CITY_BANNER_LAYOUT`: nume complet pe căsuță când nu există monopol complet, mutat sus în bannerul orașului (`ORAȘ · NUME COMPLET`) la monopol complet.
  - `turnEngine.ts` — flux complet de ture, 3 zaruri Mega, duble/triple, `Mr. Monopoly`, `Autobuz`, Închisoare, cărți 1:1, **lock strict (`hasActiveAuctionLock`)** care oprește orice tranziție automată / `pending_speed_die_action` cât timp există o licitație activă.
  - Teste Vitest: `megaRules.test.ts`, `turnEngine.test.ts`, `megaCards.test.ts`, `boardDisplay.test.ts`, `soundEngine.test.ts`.
- `src/services/`: `storage.ts`, `supabaseClient.ts`, `gameRepository.ts` (calibrare ceas UTC server `syncServerClock` / `getServerNowMs`, licitație idempotentă + anti-închidere prematură, `mm3d_trades`, `persistTurnMutation`), `gameActions.ts` (guard `hasActiveAuctionLock` pe toate acțiunile de tură).
- `src/components/scene/`: `boardLayout.ts`, `boardTextures.ts` (caching canvas in-place, `drawFittedText` fără trunchiere la 3 litere, ipotecă curată cu hașură fină + bordură punctată teracotă + ștampilă `IPOTECAT`, colț Închisoare curățat, bannere orașe interioare), `Board3D.tsx` (`React.memo` + `TileMesh` + `CityBannerPlane`, texturi memorate cu `dispose()` doar la unmount), `Dice3D.tsx` (`React.memo`), `PlayerTokens3D.tsx` (`React.memo`, zero alocări `Vector3` în `useFrame`, arc fluid `~1.2s` + `pawn_swoosh` pentru mutări `> 15` spații), `Buildings3D.tsx` (`React.memo`, fără plan gri pe ipotecă, bandă proprietar mai fină la monopol), `VictoryParticles3D.tsx`, `CameraRig.tsx` (`React.memo` + vectori scratch), `MonopolyScene3D.tsx` (`React.memo`, `dpr [1, 1.5]` și `shadow-mapSize [512, 512]` pe mobil), `SceneErrorBoundary.tsx`.
- `src/components/hud/`:
  - `AudioControlPopover.tsx` (toggle + slider Muzică, selector 4 piese + buton `Următoarea`, SFX, Mute All).
  - `GameHUD.tsx` (iconița QR ascunsă în joc activ/finalizat, banner centrat `.safe-top-banner` sub bara de controale fără suprapuneri, pill iOS `Activează sunetul`, badge `Tura ta` / `Tura lui [Nume]`, `Auto-Cam`).
  - `AuctionPanel.tsx` (listă participanți `Lider` / `Activ` / `Fold`, sumă manuală pre-populată `max(10, current_bid + 10)`, `bid > balance` deschide *Fă rost de bani* fără a închide licitația, timer bazat pe ceas sincronizat UTC + guard 1000ms).
  - `VictoryOverlay.tsx`, `CardFlipModal.tsx`, `TradeDrawer.tsx`, `PropertiesDrawer.tsx`, `JournalDrawer.tsx`, `RulesDrawer.tsx`, `TurnActionDock.tsx`, `SolvencyDrawer.tsx`, `TitleDeedDrawer.tsx`, `QrInviteModal.tsx`, `PortraitGuardOverlay.tsx`.
- Packaging: `Dockerfile`, `nginx.conf`, `server.mjs`, `Procfile`, `.gcloudignore`, `README.md`.

---

## 4. Stare Lansare
- **Faza 1 (Completă):** fundație izolată, PWA landscape, schema SQL `mm3d_*`, date 1:1, Home & Lobby live, scenă 3D completă.
- **Faza 2 (Completă):** zaruri 3D Mega, animație hop-by-hop, `CameraRig`, `turnEngine.ts`, licitație live 10s, Solvency Guard, administrare din tablă 3D.
- **Faza 3 (Completă):** 48 cartonașe fizice 1:1, flip 3D, mecanica completă Bilete de Autobuz, `TradeDrawer`, `PropertiesDrawer`, `JournalDrawer`, `RulesDrawer`.
- **Faza 4 / `v1.0.0` (Completă):** motor audio Web Audio API, polish 3D („juice”), `VictoryParticles3D`, cameră panoramică de final, clasament avere netă, safe-area PWA, Cloud Run `monopoly-mega-3d`, GitHub Release `v1.0.0`.
- **Update `v1.1.0` (Complet):**
  - Fix critic licitații live (`hasActiveAuctionLock`, `pending_speed_die_action`, sincronizare ceas UTC, pre-populare `current_bid + 10`, listă participanți, finalizare idempotentă).
  - Optimizare 60fps pe mobil (texturi cached in-place, `React.memo` pe scena 3D și componente, zero alocări `Vector3` în `useFrame`, `dpr [1, 1.5]` și `shadow-mapSize [512, 512]` mobil, zbor lin pentru mutări `> 15` spații).
  - Redesign audio (4 piese muzicale pe 8 măsuri: `Cafe Bossa Nova`, `Monopoly Lounge Jazz`, `Chill Lo-Fi`, `Board Game Clasic` + SFX rafinate woodblock/lemn + `pawn_swoosh`).
  - Visual polish pe tablă și HUD (QR ascuns în joc activ, banner mutat sub bara de sus, etichete orașe interioare + regulă monopol cu nume întreg, ipotecă curată cu ștampilă `IPOTECAT`, colț Închisoare clar).
