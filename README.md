# Monopoly Ediția Mega România 3D (`v1.1.0`)

Joc digital web complet 3D (WebGL, 60fps pe telefon și desktop), multiplayer în timp real pentru **2–6 jucători**, optimizat **landscape** pentru **iOS Safari (PWA)**, **Android Chrome** și desktop.

## Noutăți în `v1.1.0`
- **Fix critic Licitații Live:** lock strict (`hasActiveAuctionLock`) care blochează orice tranziție automată (`Mr. Monopoly`, `Autobuz`, `end_turn`) până la finalizarea licitației active, calibrare ceas UTC, sumă manuală pre-populată (`current_bid + 10`), deschidere *Fă rost de bani* fără a închide licitația, listă compactă de participanți (`Lider` / `Activ` / `Fold`).
- **Performanță 60fps pe mobil:** texturi `CanvasTexture` memorate și redesenate in-place, `React.memo` pe toată scena 3D, zero alocări `Vector3` per cadru, `dpr [1, 1.5]` și `shadow-mapSize [512, 512]` pe telefon, arc fluid de zbor (`~1.2s`) pentru salturi lungi (`> 15` spații).
- **Redesign Audio (4 piese muzicale + SFX naturale):** *Cafe Bossa Nova* (implicit), *Monopoly Lounge Jazz*, *Chill Lo-Fi* și *Board Game Clasic* pe progresii de 8 măsuri, selector și buton **Următoarea** în popover-ul Audio, efecte lemnoase filtrate + `pawn_hop` woodblock (throttle `90ms`) + `pawn_swoosh`.
- **Polish vizual pe tablă și HUD:** iconița QR ascunsă în joc activ, banner centrat mutat sub bara de controale de sus, **bannere de oraș pe interiorul tablei** + **nume întreg al jucătorului** (mutat sus în bannerul orașului la monopol complet), redesign curat pentru **Ipotecă** (`IPOTECAT` lizibil cu bordură punctată teracotă) și colț **Închisoare** clar.

## Funcționalități principale

- **Tabla 3D Monopoly Mega România (52 de spații, 37 proprietăți):** texturi procedurale `CanvasTexture`, clădiri 3D în relief (case, hoteluri, zgârie-nori, depozite pe aeroporturi) cu animație elastică *pop-in*, particule aurii/verzi și puls la achiziție.
- **8 pioni reali argintii + 8 culori:** Mașină, Joben, Cățel, Pisică, Vapor, Gheată, Degetar, Roabă, cu inel dublu pulsatil pe jucătorul activ și sărituri parabolice / arc fluid.
- **3 zaruri 3D sincronizate real-time + Zar de viteză Mega:** fețe oficiale (`1`, `2`, `3`, `Mr. Monopoly`, `Autobuz`), duble/triple, 3 duble → Închisoare, și cameră dinamică (`Auto-Cam: ON/OFF`) care cedează imediat controlul utilizatorului.
- **Toate cele 48 de cartonașe fizice 1:1:** 16 *Șansă*, 16 *Cufărul Comunității* și 16 *Bilete de Autobuz* (inclusiv cele 3 bilete speciale de expirare), animație flip 3D sincronizată și highlight verde-auriu pe latură.
- **Economie completă:** Licitație live 10s (cu extindere `+30s`), **Solvency Guard** (sortare crescătoare după preț + faliment & clasament după avere netă), **Schimburi Live** (bani, proprietăți, cartonașe *Ieșire Gratis*), **Proprietăți**, **Jurnal** și **Regulament**.
- **Audio & Muzică Web Audio API (fără dependențe externe):** 4 piese muzicale originale, 17 efecte sonore dedicate, deblocare nativă iOS Safari, pauză automată în fundal și preferințe salvate în `mm3d_v1_audio_prefs`.
- **Mod Demo Local automat:** cu `?demo=1` sau fără `.env.local`, aplicația funcționează izolat în browser (`BroadcastChannel` + `localStorage`).

## Instalare & Dezvoltare Locală

```bash
npm install
npm run dev      # http://localhost:5180 (strictPort: true)
npm test         # Vitest unit tests
npm run build    # tsc --noEmit && vite build
```

### Configurare Supabase (izolat exclusiv pe prefixul `mm3d_*`)

Creează `.env.local` (nu se urcă în Git):

```env
VITE_MM3D_SUPABASE_URL=https://<PROIECT>.supabase.co
VITE_MM3D_SUPABASE_ANON_KEY=<ANON_OR_PUBLISHABLE_KEY>
```

Rulează `supabase/mm3d_schema.sql` în Supabase SQL Editor. Scriptul este non-distructiv și atinge doar tabelele `mm3d_*`.

## Instalare ca aplicație PWA (Fullscreen Landscape)

### iPhone / iPad (iOS Safari)
1. Deschide URL-ul aplicației în **Safari**.
2. Apasă butonul **Share** (pătratul cu săgeată în sus).
3. Alege **Add to Home Screen** (*Adaugă pe ecranul principal*) și confirmă **Add**.
4. Pornește aplicația din iconița **Mega 3D** și rotește telefonul pe orizontală.

### Android (Chrome)
1. Deschide URL-ul aplicației în **Chrome**.
2. Apasă meniul `⋮` (sau bannerul automat de instalare).
3. Alege **Install app** / **Add to Home screen** (*Instalează aplicația*).
4. Deschide **Mega 3D** pentru modul fullscreen landscape (sau apasă butonul **Fullscreen** din bara de sus).

## Deploy Docker / Cloud Run

Repository-ul include:
- **`Dockerfile` + `nginx.conf`** — build multi-stage (`node:22-alpine` → `nginx:1.27-alpine`, port `8080`, compresie gzip, cache `immutable` pentru `/assets/`, SPA fallback, `/healthz`).
- **`server.mjs` + `Procfile` + `.gcloudignore`** — server HTTP static Node.js fără dependențe externe, folosit pentru deploy rapid pe Google Cloud Run (`monopoly-mega-3d`, regiunea `europe-west1`).

Exemplu build Docker cu variabilele build-time:

```bash
docker build \
  --build-arg VITE_MM3D_SUPABASE_URL="https://<PROIECT>.supabase.co" \
  --build-arg VITE_MM3D_SUPABASE_ANON_KEY="<KEY>" \
  -t monopoly-mega-3d:1.1.0 .
docker run -p 8080:8080 monopoly-mega-3d:1.1.0
```
