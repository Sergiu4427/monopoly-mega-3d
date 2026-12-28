import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { useGameAudio } from './audio/useGameAudio';
import { HomeScreen } from './components/home/HomeScreen';
import { LobbyScreen } from './components/home/LobbyScreen';
import { AuctionPanel } from './components/hud/AuctionPanel';
import { CardFlipModal } from './components/hud/CardFlipModal';
import { GameHUD, type HudDrawerKind } from './components/hud/GameHUD';
import { JournalDrawer } from './components/hud/JournalDrawer';
import { PortraitGuardOverlay } from './components/hud/PortraitGuardOverlay';
import { PropertiesDrawer } from './components/hud/PropertiesDrawer';
import { QrInviteModal } from './components/hud/QrInviteModal';
import { RulesDrawer } from './components/hud/RulesDrawer';
import { SolvencyDrawer } from './components/hud/SolvencyDrawer';
import { TitleDeedDrawer } from './components/hud/TitleDeedDrawer';
import { TradeDrawer } from './components/hud/TradeDrawer';
import { TurnActionDock } from './components/hud/TurnActionDock';
import { VictoryOverlay } from './components/hud/VictoryOverlay';
import type { CameraCommand } from './components/scene/CameraRig';
import { MonopolyScene3D } from './components/scene/MonopolyScene3D';
import { getBusTicketValidSpaces } from './data/megaCards';
import {
  BOARD_SPACES,
  OWNABLE_PROPERTIES,
  PLAYER_COLORS,
  STARTING_MONEY,
} from './data/megaRomaniaBoard';
import { hasActiveAuctionLock, type PropertyManageAction } from './engine/turnEngine';
import {
  acceptLiveTrade,
  cancelLiveTrade,
  completeMoveAnimation,
  completeRollAnimation,
  createLiveTrade,
  extendLiveAuction30s,
  finalizeLiveAuction,
  passLiveAuction,
  performAutoLiquidate,
  performBirthdayChoice,
  performBusDestination,
  performBusTicketDrawnChoice,
  performBuyProperty,
  performCancelBusDestination,
  performCardAck,
  performChooseAuctionProperty,
  performChooseTripleDestination,
  performDeclareBankruptcy,
  performDeclineAndAuction,
  performEndTurn,
  performJailPayFine,
  performJailUseCard,
  performPayOrChance,
  performPayPending,
  performPropertyManage,
  performRollDice,
  performStartUseBusTicket,
  performUtilityRentRoll,
  placeLiveBid,
  rejectLiveTrade,
} from './services/gameActions';
import {
  createRoom,
  getBackendMode,
  getRoomSnapshot,
  normalizeRoomCode,
  previewRoomByCode,
  subscribeToRoom,
} from './services/gameRepository';
import { getActiveSession, getClientToken, saveActiveSession } from './services/storage';
import type { CardRevealPayload, RoomSnapshot } from './types/game';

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
  const [activeDrawer, setActiveDrawer] = useState<HudDrawerKind>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [autoCamEnabled, setAutoCamEnabled] = useState(true);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const [solvencyState, setSolvencyState] = useState<SolvencyState | null>(null);
  const [victoryDismissed, setVictoryDismissed] = useState(false);
  const [dismissedRevealId, setDismissedRevealId] = useState<string | null>(null);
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
    return subscribeToRoom(activeGameId, (updated) => setSnapshot(updated));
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
  useGameAudio(snapshot, localPlayer?.id ?? null);

  const canActAsTurnPlayer = useMemo(() => {
    if (!snapshot || readOnly || snapshot.game.status !== 'active') return false;
    if (isDemo) return true;
    return Boolean(localPlayer && activePlayer && localPlayer.id === activePlayer.id);
  }, [snapshot, readOnly, isDemo, localPlayer, activePlayer]);

  // Safety timeouts for rolling/moving animations
  useEffect(() => {
    if (!snapshot || !canActAsTurnPlayer || hasActiveAuctionLock(snapshot)) return;
    if (snapshot.game.turn_phase === 'rolling' && snapshot.game.dice_state.rollId) {
      const rollId = snapshot.game.dice_state.rollId;
      const t = window.setTimeout(() => {
        const cur = snapshotRef.current;
        if (
          cur &&
          !hasActiveAuctionLock(cur) &&
          cur.game.turn_phase === 'rolling' &&
          cur.game.dice_state.rollId === rollId
        ) {
          void completeRollAnimation(cur, rollId).then((res) => res && setSnapshot(res));
        }
      }, 2600);
      return () => window.clearTimeout(t);
    }
    if (snapshot.game.turn_phase === 'moving' && snapshot.game.dice_state.moveTrace?.moveId) {
      const moveId = snapshot.game.dice_state.moveTrace.moveId;
      const t = window.setTimeout(() => {
        const cur = snapshotRef.current;
        if (
          cur &&
          !hasActiveAuctionLock(cur) &&
          cur.game.turn_phase === 'moving' &&
          cur.game.dice_state.moveTrace?.moveId === moveId
        ) {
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
    void soundEngine.unlock();
    setSnapshot(nextSnapshot);
    setReadOnly(nextReadOnly);
    setSelectedSpaceIndex(null);
    setActiveDrawer(null);
    setSolvencyState(null);
    setVictoryDismissed(false);
    setDismissedRevealId(null);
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

  const handlePlayAgain = useCallback(async () => {
    const cur = snapshotRef.current;
    if (!cur) return;
    void soundEngine.unlock();
    const basePlayer = localPlayer ?? cur.players[0];
    setBusy(true);
    try {
      const next = await createRoom({
        playerName: basePlayer?.name ?? 'Jucător',
        color: basePlayer?.color ?? PLAYER_COLORS[0].hex,
        tokenType: basePlayer?.token_type ?? 'car',
        startingMoney: cur.game.starting_money || STARTING_MONEY,
        freeParkingEnabled: cur.game.free_parking_enabled,
      });
      handleEnterRoom(next, false);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }, [localPlayer, handleEnterRoom, showError]);

  const handleExitHome = useCallback(() => {
    setSnapshot(null);
    setReadOnly(false);
    setSelectedSpaceIndex(null);
    setActiveDrawer(null);
    setSolvencyState(null);
    setQrOpen(false);
    setVictoryDismissed(false);
    setDismissedRevealId(null);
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

  const turnPhase = snapshot?.game.turn_phase ?? null;
  const pendingAction = snapshot?.game.dice_state.pendingAction ?? null;
  const activePos = activePlayer?.position ?? 0;
  const propsRefForHighlight = snapshot?.properties ?? null;

  const highlightConfig = useMemo<{
    spaces: ReadonlySet<number> | null;
    tone: 'triple' | 'auction' | 'bus';
  }>(() => {
    if (!canActAsTurnPlayer || turnPhase !== 'action_required' || !pendingAction) {
      return { spaces: null, tone: 'triple' };
    }
    if (pendingAction.type === 'choose_triple_destination') {
      return { spaces: new Set(BOARD_SPACES.map((s) => s.index)), tone: 'triple' };
    }
    if (pendingAction.type === 'choose_auction_property' && propsRefForHighlight) {
      const set = new Set<number>();
      for (const prop of OWNABLE_PROPERTIES) {
        const st = propsRefForHighlight.find((p) => p.property_key === prop.key);
        if (!st || st.owner_player_id === null) set.add(prop.index);
      }
      return { spaces: set, tone: 'auction' };
    }
    if (pendingAction.type === 'choose_bus_destination') {
      return { spaces: new Set(getBusTicketValidSpaces(activePos)), tone: 'bus' };
    }
    return { spaces: null, tone: 'triple' };
  }, [canActAsTurnPlayer, turnPhase, pendingAction, propsRefForHighlight, activePos]);

  const stableDiceState = useMemo(() => snapshot?.game.dice_state ?? null, [snapshot?.game.dice_state]);

  const handleSelectSpace = useCallback(
    (spaceIndex: number) => {
      const cur = snapshotRef.current;
      if (cur && canActAsTurnPlayer && cur.game.turn_phase === 'action_required') {
        const action = cur.game.dice_state.pendingAction;
        if (action?.type === 'choose_triple_destination') {
          void runAction((s) => performChooseTripleDestination(s, spaceIndex));
          return;
        }
        if (action?.type === 'choose_bus_destination') {
          void runAction((s) => performBusDestination(s, spaceIndex));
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
      setActiveDrawer(null);
      setSelectedSpaceIndex(spaceIndex);
    },
    [canActAsTurnPlayer, runAction],
  );

  const handleRollComplete = useCallback(
    (rollId: string) => {
      const cur = snapshotRef.current;
      if (!cur || hasActiveAuctionLock(cur) || cur.game.turn_phase !== 'rolling' || !canActAsTurnPlayer) {
        return;
      }
      void completeRollAnimation(cur, rollId).then((res) => res && setSnapshot(res));
    },
    [canActAsTurnPlayer],
  );

  const handleMoveComplete = useCallback(
    (moveId: string) => {
      const cur = snapshotRef.current;
      if (!cur || hasActiveAuctionLock(cur) || cur.game.turn_phase !== 'moving' || !canActAsTurnPlayer) {
        return;
      }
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

  const activeCardReveal = useMemo<CardRevealPayload | null>(() => {
    if (!snapshot) return null;
    const action = snapshot.game.dice_state.pendingAction;
    if (
      action?.type === 'card_ack' ||
      action?.type === 'card_pay_or_chance' ||
      action?.type === 'bus_ticket_drawn_choice'
    ) {
      return action.reveal;
    }
    const passive = snapshot.game.last_event?.cardReveal ?? null;
    if (passive && !passive.requiresAck && passive.revealId !== dismissedRevealId) {
      return passive;
    }
    return null;
  }, [snapshot, dismissedRevealId]);

  const pendingTradesForMe = useMemo(() => {
    if (!snapshot) return 0;
    const pending = snapshot.trades.filter((t) => t.status === 'pending');
    if (isDemo) return pending.length;
    return pending.filter((t) => t.to_player_id === localPlayer?.id).length;
  }, [snapshot, isDemo, localPlayer]);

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

  const actorForManagement = isDemo ? activePlayer?.id ?? null : localPlayer?.id ?? null;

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
            gameStatus={snapshot.game.status}
            players={snapshot.players}
            properties={snapshot.properties}
            currentTurnPlayerId={snapshot.game.current_turn_player_id}
            turnPhase={snapshot.game.turn_phase}
            diceState={stableDiceState ?? snapshot.game.dice_state}
            selectedSpaceIndex={selectedSpaceIndex}
            selectableSpaces={highlightConfig.spaces}
            highlightTone={highlightConfig.tone}
            cameraCommand={cameraCommand}
            autoCamEnabled={autoCamEnabled}
            onSelectSpace={handleSelectSpace}
            onRollComplete={handleRollComplete}
            onMoveComplete={handleMoveComplete}
          />

          <GameHUD
            snapshot={snapshot}
            localPlayerId={localPlayer?.id ?? null}
            readOnly={readOnly}
            autoCamEnabled={autoCamEnabled}
            activeDrawer={activeDrawer}
            pendingTradesForMe={pendingTradesForMe}
            onToggleDrawer={(kind) => {
              setSelectedSpaceIndex(null);
              setActiveDrawer((cur) => (cur === kind ? null : kind));
            }}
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
            onRollDice={() => {
              void soundEngine.unlock();
              void runAction(performRollDice);
            }}
            onUtilityRentRoll={() => void runAction(performUtilityRentRoll)}
            onStartUseBusTicket={() => void runAction(performStartUseBusTicket)}
            onCancelBusDestination={() => void runAction(performCancelBusDestination)}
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
              setActiveDrawer(null);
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
                setActiveDrawer(null);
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

          {!solvencyState && !activeDrawer && (
            <TitleDeedDrawer
              spaceIndex={selectedSpaceIndex}
              properties={snapshot.properties}
              players={snapshot.players}
              actorPlayerId={actorForManagement}
              busy={busy}
              onManageProperty={readOnly ? undefined : handlePropertyManage}
              onClose={() => setSelectedSpaceIndex(null)}
            />
          )}

          <TradeDrawer
            open={activeDrawer === 'trade' && !solvencyState}
            snapshot={snapshot}
            localPlayerId={localPlayer?.id ?? null}
            onCreateTrade={async (input) => {
              const updated = await createLiveTrade(snapshot.game.id, input);
              if (updated) setSnapshot(updated);
            }}
            onAcceptTrade={async (tradeId) => {
              const updated = await acceptLiveTrade(snapshot.game.id, tradeId);
              if (updated) setSnapshot(updated);
            }}
            onRejectTrade={async (tradeId) => {
              const updated = await rejectLiveTrade(snapshot.game.id, tradeId);
              if (updated) setSnapshot(updated);
            }}
            onCancelTrade={async (tradeId) => {
              const updated = await cancelLiveTrade(snapshot.game.id, tradeId);
              if (updated) setSnapshot(updated);
            }}
            onClose={() => setActiveDrawer(null)}
          />

          <PropertiesDrawer
            open={activeDrawer === 'properties' && !solvencyState}
            snapshot={snapshot}
            actorPlayerId={actorForManagement}
            busy={busy}
            onManageProperty={handlePropertyManage}
            onFocusSpace={(idx) => {
              triggerFocusSpace(idx);
              setSelectedSpaceIndex(idx);
              setActiveDrawer(null);
            }}
            onClose={() => setActiveDrawer(null)}
          />

          <JournalDrawer
            open={activeDrawer === 'journal' && !solvencyState}
            snapshot={snapshot}
            onClose={() => setActiveDrawer(null)}
          />

          <RulesDrawer
            open={activeDrawer === 'rules' && !solvencyState}
            onClose={() => setActiveDrawer(null)}
          />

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
                await runAction((s) => performPropertyManage(s, solvencyState.playerId, key, action));
              }}
              onAutoLiquidate={async () => {
                await runAction((s) =>
                  performAutoLiquidate(s, solvencyState.playerId, solvencyState.requiredAmount),
                );
              }}
              onPayNow={async () => {
                const ctx = solvencyState.context;
                setSolvencyState(null);
                if (ctx === 'payment') await runAction(performPayPending);
                else if (ctx === 'buy') await runAction(performBuyProperty);
              }}
              onDeclareBankruptcy={async () => {
                const { playerId, creditorPlayerId } = solvencyState;
                setSolvencyState(null);
                await runAction((s) => performDeclareBankruptcy(s, playerId, creditorPlayerId));
              }}
              onClose={() => setSolvencyState(null)}
            />
          )}

          <CardFlipModal
            reveal={activeCardReveal}
            pendingAction={snapshot.game.dice_state.pendingAction ?? null}
            canAct={canActAsTurnPlayer}
            busy={busy}
            onAck={() => void runAction(performCardAck)}
            onPayOrChance={(choice) => void runAction((s) => performPayOrChance(s, choice))}
            onBusTicketChoice={(choice) =>
              void runAction((s) => performBusTicketDrawnChoice(s, choice))
            }
            onDismissPassive={() => {
              if (activeCardReveal) setDismissedRevealId(activeCardReveal.revealId);
            }}
          />

          <QrInviteModal
            open={qrOpen}
            roomCode={snapshot.game.room_code}
            onClose={() => setQrOpen(false)}
          />

          <VictoryOverlay
            snapshot={snapshot}
            dismissed={victoryDismissed}
            busy={busy}
            onDismiss={() => setVictoryDismissed(true)}
            onPlayAgain={() => void handlePlayAgain()}
            onExitHome={handleExitHome}
          />

          {toastError && (
            <div className="safe-bottom safe-left pointer-events-none fixed z-50 mb-10 max-w-xs rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 shadow-hud">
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
