import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { soundEngine } from '../../audio/soundEngine';
import type { FloatingBadge, MoveTrace, PlayerRecord, TokenType } from '../../types/game';
import { BOARD_TOP_Y, getSpaceTransform, getTokenSlotOffsets, localToWorld } from './boardLayout';

const SILVER_MATERIAL_PROPS = {
  color: '#DCE1E7',
  metalness: 0.78,
  roughness: 0.24,
} as const;

function SilverTokenGeometry({ type }: { type: TokenType }) {
  switch (type) {
    case 'car':
      return (
        <group position={[0, 0.08, 0]}>
          <mesh position={[0, 0.1, 0]} castShadow>
            <boxGeometry args={[0.28, 0.12, 0.16]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[-0.02, 0.2, 0]} castShadow>
            <boxGeometry args={[0.16, 0.1, 0.14]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          {[
            [-0.085, 0.05, 0.085],
            [0.085, 0.05, 0.085],
            [-0.085, 0.05, -0.085],
            [0.085, 0.05, -0.085],
          ].map((pos, i) => (
            <mesh key={i} position={pos as [number, number, number]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.045, 0.045, 0.03, 12]} />
              <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
            </mesh>
          ))}
        </group>
      );
    case 'top_hat':
      return (
        <group position={[0, 0.08, 0]}>
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.035, 18]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0, 0.17, 0]} castShadow>
            <cylinderGeometry args={[0.105, 0.095, 0.26, 18]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0, 0.085, 0]}>
            <cylinderGeometry args={[0.102, 0.102, 0.04, 18]} />
            <meshStandardMaterial color="#8A94A0" metalness={0.85} roughness={0.28} />
          </mesh>
        </group>
      );
    case 'scottie_dog':
      return (
        <group position={[0, 0.08, 0]}>
          <mesh position={[0, 0.11, 0]} castShadow>
            <boxGeometry args={[0.24, 0.12, 0.11]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0.11, 0.21, 0]} castShadow>
            <boxGeometry args={[0.11, 0.11, 0.1]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0.17, 0.2, 0]} castShadow>
            <boxGeometry args={[0.06, 0.055, 0.07]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0.09, 0.29, 0.03]} castShadow>
            <coneGeometry args={[0.025, 0.06, 6]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0.09, 0.29, -0.03]} castShadow>
            <coneGeometry args={[0.025, 0.06, 6]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[-0.12, 0.2, 0]} rotation={[0, 0, 0.35]} castShadow>
            <boxGeometry args={[0.04, 0.1, 0.04]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
        </group>
      );
    case 'cat':
      return (
        <group position={[0, 0.08, 0]}>
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.11, 0.22, 12]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0.01, 0.26, 0]} castShadow>
            <sphereGeometry args={[0.08, 12, 12]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[-0.01, 0.34, 0.045]} castShadow>
            <coneGeometry args={[0.028, 0.065, 4]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[-0.01, 0.34, -0.045]} castShadow>
            <coneGeometry args={[0.028, 0.065, 4]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[-0.11, 0.16, 0]} rotation={[0, 0, -0.5]} castShadow>
            <cylinderGeometry args={[0.018, 0.022, 0.18, 8]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
        </group>
      );
    case 'battleship':
      return (
        <group position={[0, 0.08, 0]}>
          <mesh position={[0, 0.07, 0]} castShadow>
            <boxGeometry args={[0.3, 0.09, 0.11]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0.17, 0.075, 0]} rotation={[0, 0, -0.35]} castShadow>
            <coneGeometry args={[0.06, 0.11, 4]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0, 0.15, 0]} castShadow>
            <boxGeometry args={[0.14, 0.09, 0.08]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[-0.04, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.024, 0.028, 0.11, 10]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0.04, 0.23, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.026, 0.09, 10]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
        </group>
      );
    case 'boot':
      return (
        <group position={[0, 0.08, 0]}>
          <mesh position={[-0.04, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.08, 0.24, 12]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0.04, 0.06, 0]} castShadow>
            <boxGeometry args={[0.21, 0.09, 0.115]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0.14, 0.055, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.046, 0.046, 0.04, 10]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
        </group>
      );
    case 'thimble':
      return (
        <group position={[0, 0.08, 0]}>
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[0.135, 0.14, 0.04, 18]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.095, 0.125, 0.24, 18]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0, 0.28, 0]} castShadow>
            <sphereGeometry args={[0.095, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
        </group>
      );
    case 'wheelbarrow':
    default:
      return (
        <group position={[0, 0.08, 0]}>
          <mesh position={[0.14, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.035, 14]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[0.02, 0.15, 0]} rotation={[0, 0, -0.18]} castShadow>
            <boxGeometry args={[0.2, 0.11, 0.14]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[-0.12, 0.13, 0.05]} rotation={[0, 0, 0.2]} castShadow>
            <boxGeometry args={[0.16, 0.025, 0.025]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
          <mesh position={[-0.12, 0.13, -0.05]} rotation={[0, 0, 0.2]} castShadow>
            <boxGeometry args={[0.16, 0.025, 0.025]} />
            <meshStandardMaterial {...SILVER_MATERIAL_PROPS} />
          </mesh>
        </group>
      );
  }
}

function getSpaceCenterWorld(spaceIndex: number, inJail: boolean): THREE.Vector3 {
  const transform = getSpaceTransform(spaceIndex);
  if (spaceIndex === 13) {
    // Cell vs Just Visiting corridor
    const [wx, wz] = inJail
      ? localToWorld(transform, 0.25, -0.25)
      : localToWorld(transform, -0.58, 0.56);
    return new THREE.Vector3(wx, BOARD_TOP_Y + 0.008, wz);
  }
  const [wx, wz] = localToWorld(transform, 0, transform.isCorner ? 0.05 : 0.16);
  return new THREE.Vector3(wx, BOARD_TOP_Y + 0.008, wz);
}

interface SingleTokenProps {
  player: PlayerRecord;
  targetPosition: [number, number, number];
  isActiveTurn: boolean;
  activeTrace: MoveTrace | null;
  movingTokenPosRef: React.MutableRefObject<THREE.Vector3 | null>;
  onMoveComplete: (moveId: string) => void;
  visibleBadges: FloatingBadge[];
}

const SingleToken = memo(function SingleToken({
  player,
  targetPosition,
  isActiveTurn,
  activeTrace,
  movingTokenPosRef,
  onMoveComplete,
  visibleBadges,
}: SingleTokenProps) {
  const groupRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const pulseMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const posRef = useRef(new THREE.Vector3(...targetPosition));
  const scratchTargetRef = useRef(new THREE.Vector3());

  const hopState = useRef<{
    moveId: string | null;
    waypoints: THREE.Vector3[];
    stepIndex: number;
    stepElapsed: number;
    stepDuration: number;
    directJump: boolean;
    isLongGlide: boolean;
    completed: boolean;
  }>({
    moveId: null,
    waypoints: [],
    stepIndex: 0,
    stepElapsed: 0,
    stepDuration: 0.14,
    directJump: false,
    isLongGlide: false,
    completed: true,
  });

  useEffect(() => {
    if (!activeTrace || activeTrace.playerId !== player.id) return;
    if (hopState.current.moveId === activeTrace.moveId) return;

    const startPoint = getSpaceCenterWorld(activeTrace.from, false);
    const isLongGlide = Boolean(activeTrace.directJump || activeTrace.path.length > 15);
    const points: THREE.Vector3[] = [startPoint];

    if (isLongGlide) {
      points.push(
        activeTrace.directJump
          ? getSpaceCenterWorld(activeTrace.to, player.in_jail)
          : new THREE.Vector3(...targetPosition),
      );
    } else {
      activeTrace.path.forEach((idx, i) => {
        const isLast = i === activeTrace.path.length - 1;
        points.push(isLast ? new THREE.Vector3(...targetPosition) : getSpaceCenterWorld(idx, false));
      });
    }

    const totalHops = Math.max(1, points.length - 1);
    const stepDuration = isLongGlide
      ? activeTrace.directJump
        ? 0.72
        : 1.18
      : Math.min(0.16, Math.max(0.06, 1.35 / totalHops));

    hopState.current = {
      moveId: activeTrace.moveId,
      waypoints: points,
      stepIndex: 0,
      stepElapsed: 0,
      stepDuration,
      directJump: Boolean(activeTrace.directJump),
      isLongGlide,
      completed: false,
    };
    posRef.current.copy(startPoint);
    if (!movingTokenPosRef.current) {
      movingTokenPosRef.current = startPoint.clone();
    } else {
      movingTokenPosRef.current.copy(startPoint);
    }
    if (isLongGlide) {
      soundEngine.playSfx('pawn_swoosh');
    } else {
      soundEngine.playSfx('pawn_hop', { stepIndex: 0 });
    }
  }, [activeTrace, player.id, player.in_jail, targetPosition, movingTokenPosRef]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    const hop = hopState.current;
    const dt = Math.min(delta, 0.08);

    if (group) {
      if (!hop.completed && hop.waypoints.length >= 2) {
        hop.stepElapsed += dt;
        const from = hop.waypoints[hop.stepIndex];
        const to = hop.waypoints[hop.stepIndex + 1];
        const t = Math.min(1, hop.stepElapsed / hop.stepDuration);
        const eased = hop.isLongGlide ? t * t * (3 - 2 * t) : t;

        posRef.current.lerpVectors(from, to, eased);
        const arcHeight = hop.isLongGlide ? 2.5 : 0.44;
        posRef.current.y = BOARD_TOP_Y + 0.008 + Math.sin(t * Math.PI) * arcHeight;
        group.position.copy(posRef.current);
        if (!movingTokenPosRef.current) {
          movingTokenPosRef.current = posRef.current.clone();
        } else {
          movingTokenPosRef.current.copy(posRef.current);
        }

        if (t >= 1) {
          hop.stepIndex += 1;
          hop.stepElapsed = 0;
          if (hop.stepIndex >= hop.waypoints.length - 1) {
            hop.completed = true;
            movingTokenPosRef.current = null;
            if (hop.isLongGlide) {
              soundEngine.playSfx('pawn_hop', { stepIndex: 0 });
            }
            if (hop.moveId) {
              onMoveComplete(hop.moveId);
            }
          } else if (!hop.isLongGlide) {
            soundEngine.playSfx('pawn_hop', { stepIndex: hop.stepIndex });
          }
        }
      } else {
        scratchTargetRef.current.set(targetPosition[0], targetPosition[1], targetPosition[2]);
        const alpha = 1 - Math.exp(-dt * 10);
        posRef.current.lerp(scratchTargetRef.current, alpha);
        group.position.copy(posRef.current);
      }
    }

    const pulse = pulseRef.current;
    if (pulse && isActiveTurn) {
      const wave = (Math.sin(state.clock.elapsedTime * 3.8) + 1) / 2;
      const s = 1.0 + wave * 0.24;
      pulse.scale.set(s, s, 1);
      if (pulseMatRef.current) {
        pulseMatRef.current.opacity = 0.72 - wave * 0.36;
      }
    }
  });

  return (
    <group ref={groupRef} position={targetPosition}>
      {/* Player-colored base disc */}
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.19, 0.205, 0.08, 20]} />
        <meshStandardMaterial color={player.color} roughness={0.38} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.082, 0]}>
        <cylinderGeometry args={[0.16, 0.165, 0.012, 20]} />
        <meshStandardMaterial color="#E5E7EB" metalness={0.7} roughness={0.25} />
      </mesh>

      {isActiveTurn && (
        <>
          <mesh position={[0, 0.013, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.205, 0.245, 28]} />
            <meshBasicMaterial color={player.color} transparent opacity={0.9} depthWrite={false} />
          </mesh>
          <mesh ref={pulseRef} position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.245, 0.305, 28]} />
            <meshBasicMaterial
              ref={pulseMatRef}
              color={player.color}
              transparent
              opacity={0.62}
              depthWrite={false}
            />
          </mesh>
        </>
      )}

      <SilverTokenGeometry type={player.token_type} />

      {visibleBadges.map((badge, idx) => (
        <Html
          key={badge.id}
          position={[0, 0.72 + idx * 0.28, 0]}
          center
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`floating-badge whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-extrabold shadow-hud ${
              badge.tone === 'gold'
                ? 'bg-gradient-to-r from-[#D97706] to-[#B45309] text-white'
                : badge.tone === 'positive'
                  ? 'bg-[#1D5B3A] text-white'
                  : badge.tone === 'negative'
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-[#1E2A22] text-white'
            }`}
          >
            {badge.text}
          </div>
        </Html>
      ))}
    </group>
  );
});

interface PlayerTokens3DProps {
  players: PlayerRecord[];
  currentTurnPlayerId: string | null;
  moveTrace: MoveTrace | null;
  badges: FloatingBadge[];
  movingTokenPosRef: React.MutableRefObject<THREE.Vector3 | null>;
  onMoveComplete: (moveId: string) => void;
}

export const PlayerTokens3D = memo(function PlayerTokens3D({
  players,
  currentTurnPlayerId,
  moveTrace,
  badges,
  movingTokenPosRef,
  onMoveComplete,
}: PlayerTokens3DProps) {
  const seenBadgeIds = useRef<Set<string>>(new Set());
  const [activeBadges, setActiveBadges] = useState<FloatingBadge[]>([]);

  useEffect(() => {
    const fresh = badges.filter(
      (b) => (b.spaceIndex === undefined || b.spaceIndex === null) && !seenBadgeIds.current.has(b.id),
    );
    if (fresh.length === 0) return;
    fresh.forEach((b) => seenBadgeIds.current.add(b.id));
    setActiveBadges((prev) => [...prev, ...fresh]);

    const timers = fresh.map((b) =>
      window.setTimeout(() => {
        setActiveBadges((prev) => prev.filter((item) => item.id !== b.id));
      }, 1850),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [badges]);

  const placed = useMemo(() => {
    const byBucket = new Map<string, { spaceIndex: number; inJail: boolean; list: PlayerRecord[] }>();
    for (const player of players) {
      if (player.is_bankrupt) continue;
      const inJailBucket = player.position === 13 && player.in_jail;
      const key = `${player.position}_${inJailBucket ? 'jail' : 'normal'}`;
      const bucket = byBucket.get(key) ?? {
        spaceIndex: player.position,
        inJail: inJailBucket,
        list: [],
      };
      bucket.list.push(player);
      byBucket.set(key, bucket);
    }

    const result: Array<{ player: PlayerRecord; target: [number, number, number] }> = [];
    for (const bucket of byBucket.values()) {
      const transform = getSpaceTransform(bucket.spaceIndex);
      if (bucket.spaceIndex === 13) {
        bucket.list.forEach((player, i) => {
          const base = bucket.inJail
            ? [0.16 + (i % 2) * 0.24, -0.34 + Math.floor(i / 2) * 0.26]
            : [-0.62 + Math.floor(i / 3) * 0.22, -0.38 + (i % 3) * 0.42];
          const [wx, wz] = localToWorld(transform, base[0], base[1]);
          result.push({ player, target: [wx, BOARD_TOP_Y + 0.008, wz] });
        });
        continue;
      }

      const offsets = getTokenSlotOffsets(bucket.list.length, transform.isCorner);
      bucket.list.forEach((player, i) => {
        const [lx, lz] = offsets[i] ?? [0, 0];
        const [wx, wz] = localToWorld(transform, lx, lz);
        result.push({
          player,
          target: [wx, BOARD_TOP_Y + 0.008, wz],
        });
      });
    }
    return result;
  }, [players]);

  return (
    <group>
      {placed.map(({ player, target }) => (
        <SingleToken
          key={player.id}
          player={player}
          targetPosition={target}
          isActiveTurn={player.id === currentTurnPlayerId}
          activeTrace={moveTrace}
          movingTokenPosRef={movingTokenPosRef}
          onMoveComplete={onMoveComplete}
          visibleBadges={activeBadges.filter((b) => b.playerId === player.id)}
        />
      ))}
    </group>
  );
});
