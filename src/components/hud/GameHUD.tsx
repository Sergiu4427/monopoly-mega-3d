import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Building2,
  Bus,
  Compass,
  Crosshair,
  Lock,
  Maximize2,
  Minimize2,
  QrCode,
  ScrollText,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { formatMoney } from '../../engine/megaRules';
import { formatDiceSummary } from '../../engine/turnEngine';
import { getBackendMode } from '../../services/gameRepository';
import type { RoomSnapshot } from '../../types/game';
import { TokenIcon } from '../icons/TokenIcons';
import { AudioControlPopover } from './AudioControlPopover';

export type HudDrawerKind = 'trade' | 'properties' | 'journal' | 'rules' | null;

interface GameHUDProps {
  snapshot: RoomSnapshot;
  localPlayerId: string | null;
  readOnly: boolean;
  autoCamEnabled: boolean;
  activeDrawer: HudDrawerKind;
  pendingTradesForMe: number;
  onToggleDrawer: (drawer: Exclude<HudDrawerKind, null>) => void;
  onToggleAutoCam: () => void;
  onExitHome: () => void;
  onOverviewCamera: () => void;
  onFocusPlayerSpace: (spaceIndex: number) => void;
  onOpenQr: () => void;
}

function isIosSafariLike(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIOS && !isStandalone;
}

export function GameHUD({
  snapshot,
  localPlayerId,
  readOnly,
  autoCamEnabled,
  activeDrawer,
  pendingTradesForMe,
  onToggleDrawer,
  onToggleAutoCam,
  onExitHome,
  onOverviewCamera,
  onFocusPlayerSpace,
  onOpenQr,
}: GameHUDProps) {
  const { game, players } = snapshot;
  const backendMode = getBackendMode();
  const isDemo = backendMode === 'demo';
  const activePlayer =
    players.find((p) => p.id === game.current_turn_player_id) ?? players[0] ?? null;
  const diceSummary =
    game.turn_phase !== 'rolling' ? formatDiceSummary(game.dice_state) : '';

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showIosTip, setShowIosTip] = useState(false);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(() => soundEngine.needsUnlock());

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    return soundEngine.subscribe(() => setNeedsAudioUnlock(soundEngine.needsUnlock()));
  }, []);

  const handleToggleFullscreen = async () => {
    soundEngine.playSfx('ui_tap');
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    const el = document.documentElement;
    if (typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        // Fall through
      }
    }
    if (isIosSafariLike()) {
      setShowIosTip(true);
      window.setTimeout(() => setShowIosTip(false), 6000);
    } else {
      setShowIosTip((prev) => !prev);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Top-left compact room pill */}
      <div className="safe-top safe-left pointer-events-auto fixed flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            soundEngine.playSfx('ui_tap');
            onExitHome();
          }}
          className="hud-panel inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold text-studio-ink transition hover:bg-white"
          title="Înapoi la pagina principală"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Home</span>
        </button>

        <div className="hud-panel inline-flex h-8 items-center gap-2 rounded-xl px-2.5 text-[11px]">
          <span className="font-extrabold tracking-[0.16em] text-studio-emerald tabular-nums">
            {game.room_code}
          </span>
          <span className="h-3 w-px bg-studio-border" />
          <span className="font-semibold text-studio-muted">
            {readOnly ? 'Vizionare' : backendMode === 'supabase' ? 'Live' : 'Demo'}
          </span>
        </div>

        {needsAudioUnlock && (
          <button
            type="button"
            id="btn-unlock-audio"
            onClick={() => void soundEngine.unlock()}
            className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-xl border border-studio-emerald/30 bg-studio-emerald px-2.5 text-[10px] font-bold text-white shadow-hud transition hover:bg-studio-emeraldDark"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Activează sunetul
          </button>
        )}
      </div>

      {/* Top-center mini dice summary & last event ticker positioned below top controls */}
      {(diceSummary || (game.last_event?.message && !activeDrawer)) && (
        <div className="safe-top-banner pointer-events-none fixed left-1/2 flex max-w-[min(360px,calc(100vw-20rem))] -translate-x-1/2 flex-col items-center gap-1">
          {diceSummary && !activeDrawer && (
            <div
              id="dice-result-banner"
              className="hud-panel max-w-full truncate whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-extrabold text-studio-ink tabular-nums"
            >
              {diceSummary}
            </div>
          )}
          {game.last_event?.message && !diceSummary && !activeDrawer && (
            <div className="hud-panel hidden max-w-full truncate rounded-full px-3 py-1 text-[10px] font-semibold text-studio-muted sm:block">
              {game.last_event.message}
            </div>
          )}
        </div>
      )}

      {/* Top-right compact controls */}
      <div className="safe-top safe-right pointer-events-auto fixed flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1">
          <AudioControlPopover />

          <button
            type="button"
            id="btn-toggle-autocam"
            onClick={() => {
              soundEngine.playSfx('ui_tap');
              onToggleAutoCam();
            }}
            className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2 text-[10px] font-bold shadow-hud backdrop-blur-md transition ${
              autoCamEnabled
                ? 'border-studio-emerald/30 bg-studio-sage/95 text-studio-emerald'
                : 'hud-panel text-studio-muted hover:bg-white'
            }`}
            title="Urmărire automată a camerei"
          >
            {autoCamEnabled ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
            <span className="hidden lg:inline">Auto-Cam: {autoCamEnabled ? 'ON' : 'OFF'}</span>
            <span className="lg:hidden">{autoCamEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            id="btn-cam-overview"
            onClick={() => {
              soundEngine.playSfx('ui_tap');
              onOverviewCamera();
            }}
            className="hud-panel inline-flex h-8 items-center gap-1 rounded-xl px-2 text-[11px] font-bold text-studio-ink transition hover:bg-white"
            title="Vedere Generală"
          >
            <Compass className="h-3.5 w-3.5 text-studio-emerald" />
            <span className="hidden md:inline">Generală</span>
          </button>

          {activePlayer && (
            <button
              type="button"
              id="btn-cam-center"
              onClick={() => {
                soundEngine.playSfx('ui_tap');
                onFocusPlayerSpace(activePlayer.position);
              }}
              className="hud-panel inline-flex h-8 w-8 items-center justify-center rounded-xl text-studio-ink transition hover:bg-white"
              title="Centrare pe jucătorul la rând"
              aria-label="Centrare"
            >
              <Crosshair className="h-3.5 w-3.5 text-studio-emerald" />
            </button>
          )}

          {game.status === 'lobby' && (
            <button
              type="button"
              id="btn-open-qr"
              onClick={() => {
                soundEngine.playSfx('ui_tap');
                onOpenQr();
              }}
              className="hud-panel inline-flex h-8 w-8 items-center justify-center rounded-xl text-studio-ink transition hover:bg-white"
              title="Cod QR invitație"
              aria-label="Cod QR invitație"
            >
              <QrCode className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            id="btn-toggle-fullscreen"
            onClick={handleToggleFullscreen}
            className="hud-panel inline-flex h-8 w-8 items-center justify-center rounded-xl text-studio-ink transition hover:bg-white"
            title="Ecran complet"
            aria-label="Ecran complet"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {showIosTip && (
          <div className="hud-panel rounded-xl px-2.5 py-1 text-[10px] font-semibold text-studio-ink">
            iOS Safari: apasă Share → Add to Home Screen pentru fullscreen
          </div>
        )}
      </div>

      {/* Left vertical compact player pills (trimmed above bottom-left bar) */}
      <div className="safe-top-offset safe-left pointer-events-auto fixed flex max-h-[calc(100dvh-6.2rem)] flex-col gap-1.5 overflow-y-auto pr-0.5">
        {players.map((player) => {
          const isTurn = player.id === activePlayer?.id && !player.is_bankrupt && game.status === 'active';
          const isMyTurn = isTurn && (isDemo || (localPlayerId !== null && player.id === localPlayerId));
          return (
            <button
              key={player.id}
              type="button"
              onClick={() => {
                soundEngine.playSfx('ui_tap');
                onFocusPlayerSpace(player.position);
              }}
              className={`hud-panel flex w-[136px] flex-col gap-0.5 rounded-xl px-2 py-1.5 text-left transition hover:bg-white sm:w-[152px] ${
                isTurn ? 'ring-2 ring-studio-emerald/75 bg-white/95' : ''
              } ${player.is_bankrupt ? 'opacity-45 grayscale' : ''}`}
            >
              <div className="flex w-full items-center gap-2">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white shadow-sm"
                  style={{ backgroundColor: player.color }}
                >
                  <TokenIcon type={player.token_type} className="h-3 w-3" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-bold text-studio-ink">
                      {player.name}
                    </span>
                    {player.in_jail && <Lock className="h-2.5 w-2.5 shrink-0 text-amber-700" />}
                    {isTurn && !player.in_jail && (
                      <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-studio-emerald" />
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-extrabold text-studio-emerald tabular-nums">
                      {player.is_bankrupt ? 'Faliment' : formatMoney(player.balance)}
                    </span>
                    {player.bus_tickets > 0 && !player.is_bankrupt && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-studio-muted tabular-nums">
                        <Bus className="h-2.5 w-2.5" />
                        {player.bus_tickets}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {isTurn && (
                <div className="truncate rounded-md bg-studio-sage/75 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-studio-emerald">
                  {isMyTurn ? 'Tura ta' : `Tura lui ${player.name}`}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom-left compact 1-tap drawer bar (Schimburi, Proprietăți, Jurnal, Regulament) */}
      <div className="safe-bottom safe-left pointer-events-auto fixed flex items-center gap-1">
        {(
          [
            { id: 'trade', label: 'Schimburi', icon: ArrowLeftRight, badge: pendingTradesForMe },
            { id: 'properties', label: 'Proprietăți', icon: Building2, badge: 0 },
            { id: 'journal', label: 'Jurnal', icon: ScrollText, badge: 0 },
            { id: 'rules', label: 'Regulament', icon: BookOpen, badge: 0 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeDrawer === item.id;
          return (
            <button
              key={item.id}
              type="button"
              id={`btn-drawer-${item.id}`}
              onClick={() => {
                soundEngine.playSfx('ui_tap');
                onToggleDrawer(item.id);
              }}
              className={`relative inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[10px] font-bold shadow-hud transition ${
                active
                  ? 'border-studio-emerald bg-studio-emerald text-white'
                  : 'hud-panel text-studio-ink hover:bg-white'
              }`}
              title={item.label}
              aria-label={item.label}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{item.label}</span>
              {item.badge > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] animate-pulse items-center justify-center rounded-full bg-[#CE2424] px-1 text-[9px] font-extrabold text-white">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
