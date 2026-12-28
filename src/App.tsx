import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HomeScreen } from './components/home/HomeScreen';
import { LobbyScreen } from './components/home/LobbyScreen';
import { AuctionPanel } from './components/hud/AuctionPanel';
import { GameHUD } from './components/hud/GameHUD';
import { PortraitGuardOverlay } from './components/hud/PortraitGuardOverlay';
import { QrInviteModal } from './components/hud/QrInviteModal';
import { SolvencyDrawer } from './components/hud/SolvencyDrawer';
import { TitleDeedDrawer } from './components/hud/TitleDeedDrawer';
import { TurnActionDock } from './components/hud/TurnActionDock';
import { VictoryOverlay } from './components/hud/VictoryOverlay';
import type { CameraCommand } from './components/scene/CameraRig';
import { MonopolyScene3D } from './components/scene/MonopolyScene3D';
import { BOARD_SPACES, OWNABLE_PROPERTIES } from './data/megaRomaniaBoard';
import type { PropertyManageAction } from './engine/turnEngine';
import {
  completeMoveAnimation,
  completeRollAnimation,
  extendLiveAuction30s,
  finalizeLiveAuction,
  passLiveAuction,
  performAutoLiquidate,
  performBirthdayChoice,
  performBuyProperty,
  performChooseAuctionProperty,
  performChooseTripleDestination,
  performDeclareBankruptcy,
  performDeclineAndAuction,
  performEndTurn,
  performJailPayFine,
  performJailUseCard,
  performPayPending,
  performPropertyManage,
  performRollDice,
  placeLiveBid,
} from './services/gameActions';
import {
  getBackendMode,
  getRoomSnapshot,
  normalizeRoomCode,
  previewRoomByCode,
  subscribeToRoom,
} from './services/gameRepository';
import { getActiveSession, getClientToken, saveActiveSession } from './services/storage';
import type { RoomSnapshot } from './types/game';

interface SolvencyState {
  playerId: string;
  requiredAmount: number;
  creditorPlayerId: string | null;
  context: 'payment' | 'buy' | 'auction';
}

export function App() {
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [readOnly, setReadOnly] = useState(false);
  const [initialRoomCode, setInitialRoomCode] = useState('');
  const [booting, setBooting] = useState(true);

  const [selectedSpaceIndex, setSelectedSpaceIndex] = useState<number | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [autoCamEnabled, setAutoCamEnabled] = useState(true);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const [solvencyState, setSolvencyState] = useState<SolvencyState | null>(null);
  const [victoryDismissed, setVictoryDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);

  const cmdCounter = useRef(1);
  const snapshotRef = useRef<RoomSnapshot | null>(null);
  snapshotRef.current = snapshot;

  const showError = useCallback((err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Acțiunea nu a putut fi finalizată.';
    setToastError(msg);
    window.setTimeout(() => setToastError((cur) => (cur === msg ? null : cur)), 3800);
  }, []);

  // Boot: inspect ?room=XXXX first, then fallback to saved active session
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const roomParam = normalizeRoomCode(params.get('room') ?? '');

    const boot = async () => {
      try {
        if (roomParam.length === 4) {
          setInitialRoomCode(roomParam);
          const preview = await previewRoomByCode(roomParam);
          if (!active) return;
          if (preview && preview.game.status === 'active') {
            const saved = getActiveSession();
            if (saved?.gameId === preview.game.id) {
              setSnapshot(preview);
              setReadOnly(saved.readOnly);
            }
          }
          return;
        }

        const saved = getActiveSession();
        if (saved) {
          const loaded = await getRoomSnapshot(saved.gameId);
          if (!active) return;
          if (loaded) {
            setSnapshot(loaded);
            setReadOnly(saved.readOnly);
          } else {
            saveActiveSession(null);
          }
        }
      } finally {
        if (active) setBooting(false);
      }
    };

    void boot();
    return () => {
      active = false;
    };
  }, []);

  const activeGameId = snapshot?.game.id ?? null;
  useEffect(() => {
    if (!activeGameId) return;
    return subscribeToRoom(activeGameId, (updated) => {
      setSnapshot(updated);
    });
  }, [activeGameId]);

  const activePlayer = useMemo(() => {
    if (!snapshot) return null;
    return (
      snapshot.players.find((p) => p.id === snapshot.game.current_turn_player_id) ??
      snapshot.players[0] ??
      null
    );
  }, [snapshot]);

  const localPlayer = useMemo(() => {
    if (!snapshot) return null;
    const tok = getClientToken();
    return snapshot.players.find((p) => p.client_token === tok) ?? null;
  }, [snapshot]);

  const isDemo = getBackendMode() === 'demo';
  const canActAsTurnPlayer = useMemo(() => {
    if (!snapshot || readOnly || snapshot.game.status !== 'active') return false;
    if (isDemo) return true;
    return Boolean(localPlayer && activePlayer && localPlayer.id === activePlayer.id);
  }, [snapshot, readOnly, isDemo, localPlayer, activePlayer]);

  // Safety timeout fallback in case tab is backgrounded during roll/move animation
  useEffect(() => {
    if (!snapshot || !canActAsTurnPlayer) return;
    if (snapshot.game.turn_phase === 'rolling' && snapshot.game.dice_state.rollId) {
      const rollId = snapshot.game.dice_state.rollId;
      const t = window.setTimeout(() => {
        const cur = snapshotRef.current;
        if (cur?.game.turn_phase === 'rolling' && cur.game.dice_state.rollId === rollId) {
          void completeRollAnimation(cur, rollId).then((res) => res && setSnapshot(res));
        }
      }, 2600);
      return () => window.clearTimeout(t);
    }
    if (snapshot.game.turn_phase === 'moving' && snapshot.game.dice_state.moveTrace?.moveId) {
      const moveId = snapshot.game.dice_state.moveTrace.moveId;
      const t = window.setTimeout(() => {
        const cur = snapshotRef.current;
        if (cur?.game.turn_phase === 'moving' && cur.game.dice_state.moveTrace?.moveId === moveId) {
          void completeMoveAnimation(cur, moveId).then((res) => res && setSnapshot(res));
        }
      }, 3200);
      return () => window.clearTimeout(t);
    }
  }, [snapshot, canActAsTurnPlayer]);

  const runAction = useCallback(
    async (fn: (cur: RoomSnapshot) => Promise<RoomSnapshot | null>) => {
      const cur = snapshotRef.current;
      if (!cur) return;
      setBusy(true);
      try {
        const next = await fn(cur);
        if (next) setSnapshot(next);
      } catch (err) {
        showError(err);
      } finally {
        setBusy(false);
      }
    },
    [showError],
  );

  const handleEnterRoom = useCallback((nextSnapshot: RoomSnapshot, nextReadOnly = false) => {
    setSnapshot(nextSnapshot);
    setReadOnly(nextReadOnly);
    setSelectedSpaceIndex(null);
    setSolvencyState(null);
    setVictoryDismissed(false);
    saveActiveSession({
      gameId: nextSnapshot.game.id,
      roomCode: nextSnapshot.game.room_code,
      readOnly: nextReadOnly,
    });
  }, []);

  const handleOpenHistoryRoom = useCallback(
    async (gameId: string, _roomCode: string, nextReadOnly: boolean) => {
      const loaded = await getRoomSnapshot(gameId);
      if (!loaded) return;
      handleEnterRoom(loaded, nextReadOnly);
    },
    [handleEnterRoom],
  );

  const handleExitHome = useCallback(() => {
    setSnapshot(null);
    setReadOnly(false);
    setSelectedSpaceIndex(null);
    setSolvencyState(null);
    setQrOpen(false);
    setVictoryDismissed(false);
    saveActiveSession(null);
    if (window.location.search.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const triggerOverview = useCallback(() => {
    cmdCounter.current += 1;
    setCameraCommand({ id: cmdCounter.current, mode: 'overview' });
  }, []);

  const triggerFocusSpace = useCallback((spaceIndex: number) => {
    cmdCounter.current += 1;
    setCameraCommand({ id: cmdCounter.current, mode: 'focus_space', spaceIndex });
  }, []);

  const selectableSpaces = useMemo<ReadonlySet<number> | null>(() => {
    if (!snapshot || !canActAsTurnPlayer || snapshot.game.turn_phase !== 'action_required') {
      return null;
    }
    const action = snapshot.game.dice_state.pendingAction;
    if (action?.type === 'choose_triple_destination') {
      return new Set(BOARD_SPACES.map((s) => s.index));
    }
    if (action?.type === 'choose_auction_property') {
      const set = new Set<number>();
      for (const prop of OWNABLE_PROPERTIES) {
        const st = snapshot.properties.find((p) => p.property_key === prop.key);
        if (!st || st.owner_player_id === null) set.add(prop.index);
      }
      return set;
    }
    return null;
  }, [snapshot, canActAsTurnPlayer]);

  const handleSelectSpace = useCallback(
    (spaceIndex: number) => {
      const cur = snapshotRef.current;
      if (cur && canActAsTurnPlayer && cur.game.turn_phase === 'action_required') {
        const action = cur.game.dice_state.pendingAction;
        if (action?.type === 'choose_triple_destination') {
          void runAction((s) => performChooseTripleDestination(s, spaceIndex));
          return;
        }
        if (action?.type === 'choose_auction_property') {
          const prop = OWNABLE_PROPERTIES.find((p) => p.index === spaceIndex);
          if (prop) {
            const st = cur.properties.find((p) => p.property_key === prop.key);
            if (!st || st.owner_player_id === null) {
              void runAction((s) => performChooseAuctionProperty(s, prop.key));
              return;
            }
          }
        }
      }
      setSelectedSpaceIndex(spaceIndex);
    },
    [canActAsTurnPlayer, runAction],
  );

  const handleRollComplete = useCallback(
    (rollId: string) => {
      const cur = snapshotRef.current;
      if (!cur || cur.game.turn_phase !== 'rolling') return;
      // Only active player (or Demo mode) writes the state transition
      if (!canActAsTurnPlayer) return;
      void completeRollAnimation(cur, rollId).then((res) => res && setSnapshot(res));
    },
    [canActAsTurnPlayer],
  );

  const handleMoveComplete = useCallback(
    (moveId: string) => {
      const cur = snapshotRef.current;
      if (!cur || cur.game.turn_phase !== 'moving') return;
      if (!canActAsTurnPlayer) return;
      void completeMoveAnimation(cur, moveId).then((res) => res && setSnapshot(res));
    },
    [canActAsTurnPlayer],
  );

  const handlePropertyManage = useCallback(
    (playerId: string, propertyKey: string, action: PropertyManageAction) => {
      void runAction((s) => performPropertyManage(s, playerId, propertyKey, action));
    },
    [runAction],
  );

  if (booting) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-studio-cream text-studio-ink">
        <div className="text-center">
          <div className="inline-block rounded-lg bg-[#CE2424] px-2.5 py-1 text-xs font-extrabold tracking-[0.2em] text-white">
            MONOPOLY
          </div>
          <p className="mt-2 text-xs font-semibold text-studio-muted">Se încarcă masa 3D...</p>
        </div>
      </div>
    );
  }

  return (
    <main className="relative h-full w-full overflow-hidden">
      {!snapshot && (
        <HomeScreen
          initialRoomCode={initialRoomCode}
          onEnterRoom={handleEnterRoom}
          onOpenHistoryRoom={handleOpenHistoryRoom}
        />
      )}

      {snapshot && snapshot.game.status === 'lobby' && !readOnly && (
        <LobbyScreen snapshot={snapshot} onUpdated={setSnapshot} onLeave={handleExitHome} />
      )}

      {snapshot && (snapshot.game.status !== 'lobby' || readOnly) && (
        <div className="relative h-full w-full">
          <MonopolyScene3D
            players={snapshot.players}
            properties={snapshot.properties}
            currentTurnPlayerId={snapshot.game.current_turn_player_id}
            turnPhase={snapshot.game.turn_phase}
            diceState={snapshot.game.dice_state}
            selectedSpaceIndex={selectedSpaceIndex}
            selectableSpaces={selectableSpaces}
            cameraCommand={cameraCommand}
            autoCamEnabled={autoCamEnabled}
            onSelectSpace={handleSelectSpace}
            onRollComplete={handleRollComplete}
            onMoveComplete={handleMoveComplete}
          />

          <GameHUD
            snapshot={snapshot}
            readOnly={readOnly}
            autoCamEnabled={autoCamEnabled}
            onToggleAutoCam={() => setAutoCamEnabled((v) => !v)}
            onExitHome={handleExitHome}
            onOverviewCamera={triggerOverview}
            onFocusPlayerSpace={triggerFocusSpace}
            onOpenQr={() => setQrOpen(true)}
          />

          <TurnActionDock
            snapshot={snapshot}
            activePlayer={activePlayer}
            canAct={canActAsTurnPlayer}
            busy={busy}
            onRollDice={() => void runAction(performRollDice)}
            onJailPayFine={() => void runAction(performJailPayFine)}
            onJailUseCard={() => void runAction(performJailUseCard)}
            onBuyProperty={() => void runAction(performBuyProperty)}
            onDeclineAuction={(key) => void runAction((s) => performDeclineAndAuction(s, key))}
            onChooseAuctionProperty={(key) =>
              void runAction((s) => performChooseAuctionProperty(s, key))
            }
            onPayPending={() => void runAction(performPayPending)}
            onOpenSolvency={(amount, creditorId, ctx) => {
              if (!activePlayer) return;
              setSelectedSpaceIndex(null);
              setSolvencyState({
                playerId: activePlayer.id,
                requiredAmount: amount,
                creditorPlayerId: creditorId,
                context: ctx,
              });
            }}
            onBirthdayChoice={(choice) => void runAction((s) => performBirthdayChoice(s, choice))}
            onEndTurn={() => {
              setSolvencyState(null);
              void runAction(performEndTurn);
            }}
          />

          {snapshot.activeAuction && !readOnly && (
            <AuctionPanel
              snapshot={snapshot}
              auction={snapshot.activeAuction}
              localPlayerId={localPlayer?.id ?? null}
              onBid={async (pid, amount) => {
                const updated = await placeLiveBid(snapshot.game.id, snapshot.activeAuction!.id, pid, amount);
                if (updated) setSnapshot(updated);
              }}
              onPass={async (pid) => {
                const updated = await passLiveAuction(snapshot.game.id, snapshot.activeAuction!.id, pid);
                if (updated) setSnapshot(updated);
              }}
              onExtend30s={async (pid) => {
                const updated = await extendLiveAuction30s(snapshot.game.id, snapshot.activeAuction!.id, pid);
                if (updated) setSnapshot(updated);
              }}
              onAutoLiquidate={async (pid, target) => {
                const updated = await performAutoLiquidate(snapshot, pid, target);
                if (updated) setSnapshot(updated);
              }}
              onOpenManualSolvency={(pid, target) => {
                setSelectedSpaceIndex(null);
                setSolvencyState({
                  playerId: pid,
                  requiredAmount: target,
                  creditorPlayerId: null,
                  context: 'auction',
                });
              }}
              onFinalize={async () => {
                const updated = await finalizeLiveAuction(snapshot.game.id, snapshot.activeAuction!.id);
                if (updated) setSnapshot(updated);
              }}
            />
          )}

          {!solvencyState && (
            <TitleDeedDrawer
              spaceIndex={selectedSpaceIndex}
              properties={snapshot.properties}
              players={snapshot.players}
              actorPlayerId={
                isDemo ? activePlayer?.id ?? null : localPlayer?.id ?? null
              }
              busy={busy}
              onManageProperty={readOnly ? undefined : handlePropertyManage}
              onClose={() => setSelectedSpaceIndex(null)}
            />
          )}

          {solvencyState && (
            <SolvencyDrawer
              open
              snapshot={snapshot}
              playerId={solvencyState.playerId}
              requiredAmount={solvencyState.requiredAmount}
              creditorPlayerId={solvencyState.creditorPlayerId}
              context={solvencyState.context}
              busy={busy}
              onManageProperty={async (key, action) => {
                await runAction((s) =>
                  performPropertyManage(s, solvencyState.playerId, key, action),
                );
              }}
              onAutoLiquidate={async () => {
                await runAction((s) =>
                  performAutoLiquidate(s, solvencyState.playerId, solvencyState.requiredAmount),
                );
              }}
              onPayNow={async () => {
                const ctx = solvencyState.context;
                setSolvencyState(null);
                if (ctx === 'payment') {
                  await runAction(performPayPending);
                } else if (ctx === 'buy') {
                  await runAction(performBuyProperty);
                }
              }}
              onDeclareBankruptcy={async () => {
                const { playerId, creditorPlayerId } = solvencyState;
                setSolvencyState(null);
                await runAction((s) => performDeclareBankruptcy(s, playerId, creditorPlayerId));
              }}
              onClose={() => setSolvencyState(null)}
            />
          )}

          <QrInviteModal
            open={qrOpen}
            roomCode={snapshot.game.room_code}
            onClose={() => setQrOpen(false)}
          />

          <VictoryOverlay
            snapshot={snapshot}
            dismissed={victoryDismissed}
            onDismiss={() => setVictoryDismissed(true)}
            onExitHome={handleExitHome}
          />

          {toastError && (
            <div className="safe-bottom safe-left pointer-events-none fixed z-50 max-w-xs rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 shadow-hud">
              {toastError}
            </div>
          )}

          <PortraitGuardOverlay />
        </div>
      )}
    </main>
  );
}

export default App;
