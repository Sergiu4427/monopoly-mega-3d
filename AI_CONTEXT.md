# AI_CONTEXT — Monopoly Ediția Mega România 3D

## 1. Scop & Direcție Produs
Joc digital web complet 3D (în stil *Monopoly Mobile* / *Rento*, fără tablă fizică), multiplayer în timp real pentru **2–6 jucători**, optimizat **landscape** pentru **iOS Safari (PWA)**, **Android Chrome** și desktop. Versiune curentă: **`v1.0.0`** (Fazele 1–4 complete).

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
  - `soundEngine.ts` — engine Web Audio API 100% self-contained (deblocare iOS Safari, muzică ambientală lounge `Fmaj7 → Dm9 → Gm9 → C13`, pauză la `visibilitychange`, 16 SFX sintetizate, persistență `mm3d_v1_audio_prefs`).
  - `useGameAudio.ts` — mapare reactivă a evenimentelor live (`last_event`, `cardReveal`, diff proprietăți/licitații, victorie) către SFX fără spam la montare.
  - `soundEngine.test.ts` — teste unitare (valori implicite, persistență, clamping, mute, siguranță fără `AudioContext`).
- `src/types/game.ts` — tipuri complete (`FloatingBadge` cu `tone: 'gold'` și `spaceIndex`, `CardRevealPayload`, `PendingTurnAction`, `TradeRecord`, `RoomSnapshot`).
- `src/data/megaRomaniaBoard.ts` — cele **52 de spații** (`0..51`), **37 de proprietăți**, **8 pioni**, **8 culori**.
- `src/data/megaCards.ts` — toate cele **48 de cartonașe fizice oficiale 1:1** (16 Șansă, 16 Cufărul Comunității, 16 Bilete de Autobuz din care 3 de expirare).
- `src/engine/`:
  - `megaRules.ts` — chirii, construire/vânzare uniformă, depozite, ipotecă/răscumpărare, Solvency Guard, `isPropertyTradable` și `calculatePlayerNetWorth`.
  - `turnEngine.ts` — flux complet de ture, 3 zaruri Mega, duble/triple, `Mr. Monopoly`, `Autobuz`, Închisoare, cărți 1:1, badge-uri aurii (`MONOPOL!`, `+1 CASĂ`, `HOTEL!`, `ZGÂRIE-NORI!`, `DEPOZIT 2×!`) și evenimentul `building_built`.
  - Teste Vitest: `megaRules.test.ts`, `turnEngine.test.ts`, `megaCards.test.ts`, `soundEngine.test.ts`.
- `src/services/`: `storage.ts`, `supabaseClient.ts`, `gameRepository.ts` (decks amestecate, `mm3d_trades` CRUD + badge `MONOPOL!`, `mm3d_auctions` + badge `MONOPOL!`, `persistTurnMutation`), `gameActions.ts`.
- `src/components/scene/`: `boardLayout.ts`, `boardTextures.ts`, `Board3D.tsx`, `Dice3D.tsx`, `PlayerTokens3D.tsx` (inel activ dublu pulsatil + `pawn_hop`), `Buildings3D.tsx` (geometrii/materiale partajate cu `dispose`, spring pop-in, particule construcție, pulse proprietate cumpărată, badge-uri aurii), `VictoryParticles3D.tsx` (`InstancedMesh` confetti 1 draw call), `CameraRig.tsx` (`Auto-Cam` + orbit panoramic la victorie), `MonopolyScene3D.tsx` (`webglcontextlost` + `gl.dispose`), `SceneErrorBoundary.tsx`.
- `src/components/hud/`:
  - `AudioControlPopover.tsx` (toggle + slider Muzică, SFX, Mute All).
  - `GameHUD.tsx` (pill iOS `Activează sunetul`, badge `Tura ta` / `Tura lui [Nume]`, `safe-top-offset`, `Auto-Cam`, bară compactă stânga-jos).
  - `VictoryOverlay.tsx` (layout 2 coloane Landscape cu clasament final avere netă, `Joacă din nou`, `Înapoi la Lobby`, `Scena 3D`).
  - `AuctionPanel.tsx` (`auction_tick` în ultimele 3s), `CardFlipModal.tsx`, `TradeDrawer.tsx`, `PropertiesDrawer.tsx`, `JournalDrawer.tsx`, `RulesDrawer.tsx`, `TurnActionDock.tsx`, `SolvencyDrawer.tsx`, `TitleDeedDrawer.tsx`, `QrInviteModal.tsx`, `PortraitGuardOverlay.tsx`.
- Packaging: `Dockerfile`, `nginx.conf`, `server.mjs`, `Procfile`, `.gcloudignore`, `README.md`.

---

## 4. Stare Lansare
- **Faza 1 (Completă):** fundație izolată, PWA landscape, schema SQL `mm3d_*`, date 1:1, Home & Lobby live, scenă 3D completă.
- **Faza 2 (Completă):** zaruri 3D Mega, animație hop-by-hop, `CameraRig`, `turnEngine.ts`, licitație live 10s, Solvency Guard, administrare din tablă 3D.
- **Faza 3 (Completă):** 48 cartonașe fizice 1:1, flip 3D, mecanica completă Bilete de Autobuz, `TradeDrawer`, `PropertiesDrawer`, `JournalDrawer`, `RulesDrawer`.
- **Faza 4 / `v1.0.0` (Completă):** motor audio Web Audio API + muzică ambientală lounge + 16 SFX, polish 3D („juice”), `VictoryParticles3D`, cameră panoramică de final, clasament avere netă, safe-area PWA, Docker/Nginx + `server.mjs`, deploy Cloud Run `monopoly-mega-3d` și GitHub Release `v1.0.0`.
