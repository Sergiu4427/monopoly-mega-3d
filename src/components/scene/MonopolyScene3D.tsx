import { memo, useEffect, useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import type { DiceState, GameStatus, PlayerRecord, PropertyStateRecord, TurnPhase } from '../../types/game';
import { Board3D } from './Board3D';
import { Buildings3D } from './Buildings3D';
import { CameraRig, type CameraCommand } from './CameraRig';
import { Dice3D } from './Dice3D';
import { PlayerTokens3D } from './PlayerTokens3D';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { VictoryParticles3D } from './VictoryParticles3D';

interface MonopolyScene3DProps {
  gameStatus: GameStatus;
  players: PlayerRecord[];
  properties: PropertyStateRecord[];
  currentTurnPlayerId: string | null;
  turnPhase: TurnPhase;
  diceState: DiceState;
  selectedSpaceIndex: number | null;
  selectableSpaces: ReadonlySet<number> | null;
  highlightTone?: 'triple' | 'auction' | 'bus';
  cameraCommand: CameraCommand | null;
  autoCamEnabled: boolean;
  onSelectSpace: (index: number) => void;
  onRollComplete: (rollId: string) => void;
  onMoveComplete: (moveId: string) => void;
}

export const MonopolyScene3D = memo(function MonopolyScene3D({
  gameStatus,
  players,
  properties,
  currentTurnPlayerId,
  turnPhase,
  diceState,
  selectedSpaceIndex,
  selectableSpaces,
  highlightTone = 'triple',
  cameraCommand,
  autoCamEnabled,
  onSelectSpace,
  onRollComplete,
  onMoveComplete,
}: MonopolyScene3DProps) {
  const movingTokenPosRef = useRef<THREE.Vector3 | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const isMobile = useMemo(
    () => typeof window !== 'undefined' && window.innerWidth < 1024,
    [],
  );
  const activePlayer = players.find((p) => p.id === currentTurnPlayerId) ?? players[0] ?? null;
  const isFinished = gameStatus === 'finished';
  const isOverviewAction =
    diceState.pendingAction?.type === 'choose_triple_destination' ||
    diceState.pendingAction?.type === 'choose_auction_property' ||
    diceState.pendingAction?.type === 'choose_bus_destination';

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  return (
    <SceneErrorBoundary>
      <div className="relative h-full w-full bg-[#E8DFCE]">
        <Canvas
          shadows
          dpr={isMobile ? [1, 1.5] : [1, 2]}
          camera={{ position: [0, 17.8, 16.0], fov: 38, near: 0.2, far: 110 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            preserveDrawingBuffer: false,
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const onContextLost = (event: Event) => {
              event.preventDefault();
            };
            canvas.addEventListener('webglcontextlost', onContextLost, false);
            cleanupRef.current = () => {
              canvas.removeEventListener('webglcontextlost', onContextLost, false);
              gl.dispose();
            };
          }}
        >
          <color attach="background" args={['#E7DEC9']} />
          <fog attach="fog" args={['#E7DEC9', 30, 56]} />

          <ambientLight intensity={0.48} color="#FFF8EC" />
          <hemisphereLight args={['#FFFDF8', '#A99272', 0.55]} />
          <directionalLight
            position={[9, 17, 11]}
            intensity={1.38}
            color="#FFF4DF"
            castShadow
            shadow-mapSize={isMobile ? [512, 512] : [1024, 1024]}
            shadow-camera-left={-11.5}
            shadow-camera-right={11.5}
            shadow-camera-top={11.5}
            shadow-camera-bottom={-11.5}
            shadow-camera-near={2}
            shadow-camera-far={42}
            shadow-bias={-0.0005}
            shadow-radius={3}
          />
          <directionalLight position={[-11, 9, -9]} intensity={0.42} color="#DDEEE4" />

          <Environment resolution={128} frames={1}>
            <Lightformer
              form="rect"
              intensity={1.6}
              color="#FFF9EF"
              scale={[14, 14, 1]}
              position={[0, 10, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            />
            <Lightformer
              form="ring"
              intensity={1.1}
              color="#DCEAD9"
              scale={10}
              position={[-10, 6, 8]}
              rotation={[0, Math.PI / 3, 0]}
            />
            <Lightformer
              form="rect"
              intensity={0.9}
              color="#FFE8C8"
              scale={[10, 6, 1]}
              position={[10, 5, -6]}
              rotation={[0, -Math.PI / 2.5, 0]}
            />
          </Environment>

          <Board3D
            players={players}
            properties={properties}
            selectedSpaceIndex={selectedSpaceIndex}
            selectableSpaces={selectableSpaces}
            highlightTone={highlightTone}
            maxAnisotropy={isMobile ? 2 : 4}
            onSelectSpace={onSelectSpace}
          />
          <Buildings3D
            properties={properties}
            players={players}
            badges={diceState.badges ?? []}
          />
          <Dice3D
            diceState={diceState}
            isRollingPhase={turnPhase === 'rolling'}
            onRollComplete={onRollComplete}
          />
          <PlayerTokens3D
            players={players}
            currentTurnPlayerId={currentTurnPlayerId}
            moveTrace={diceState.moveTrace ?? null}
            badges={diceState.badges ?? []}
            movingTokenPosRef={movingTokenPosRef}
            onMoveComplete={onMoveComplete}
          />
          {isFinished && <VictoryParticles3D />}
          <CameraRig
            command={cameraCommand}
            autoCamEnabled={autoCamEnabled}
            turnPhase={turnPhase}
            activePlayerSpaceIndex={activePlayer?.position ?? 0}
            isOverviewAction={isOverviewAction}
            isFinished={isFinished}
            movingTokenPosRef={movingTokenPosRef}
          />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
});
