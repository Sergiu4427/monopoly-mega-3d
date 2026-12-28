import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { PROPERTY_BY_KEY, SPACE_BY_INDEX } from '../../data/megaRomaniaBoard';
import { getGroupOwnership } from '../../engine/megaRules';
import type { FloatingBadge, PlayerRecord, PropertyStateRecord } from '../../types/game';
import { BOARD_TOP_Y, getSpaceTransform } from './boardLayout';

interface Buildings3DProps {
  properties: PropertyStateRecord[];
  players: PlayerRecord[];
  badges?: FloatingBadge[];
}

interface SharedBuildingAssets {
  houseBaseGeo: THREE.BoxGeometry;
  houseRoofGeo: THREE.ConeGeometry;
  houseBaseMat: THREE.MeshStandardMaterial;
  houseRoofMat: THREE.MeshStandardMaterial;
  hotelBodyGeo: THREE.BoxGeometry;
  hotelTrimGeo: THREE.BoxGeometry;
  hotelCapGeo: THREE.BoxGeometry;
  hotelBodyMat: THREE.MeshStandardMaterial;
  hotelTrimMat: THREE.MeshStandardMaterial;
  hotelCapMat: THREE.MeshStandardMaterial;
  skyPodiumGeo: THREE.BoxGeometry;
  skyMidGeo: THREE.BoxGeometry;
  skyGlassGeo: THREE.BoxGeometry;
  skyTopGeo: THREE.BoxGeometry;
  skySpireGeo: THREE.CylinderGeometry;
  skyPodiumMat: THREE.MeshStandardMaterial;
  skyMidMat: THREE.MeshStandardMaterial;
  skyGlassMat: THREE.MeshStandardMaterial;
  skyTopMat: THREE.MeshStandardMaterial;
  skySpireMat: THREE.MeshStandardMaterial;
  depotBaseGeo: THREE.BoxGeometry;
  depotRoofGeo: THREE.CylinderGeometry;
  depotDoorGeo: THREE.BoxGeometry;
  depotBaseMat: THREE.MeshStandardMaterial;
  depotRoofMat: THREE.MeshStandardMaterial;
  depotDoorMat: THREE.MeshStandardMaterial;
  particleGeo: THREE.OctahedronGeometry;
  particleGoldMat: THREE.MeshBasicMaterial;
  particleGreenMat: THREE.MeshBasicMaterial;
}

function createSharedAssets(): SharedBuildingAssets {
  return {
    houseBaseGeo: new THREE.BoxGeometry(0.17, 0.17, 0.18),
    houseRoofGeo: new THREE.ConeGeometry(0.145, 0.11, 4),
    houseBaseMat: new THREE.MeshStandardMaterial({ color: '#1E8E4E', roughness: 0.45, metalness: 0.05 }),
    houseRoofMat: new THREE.MeshStandardMaterial({ color: '#166D3B', roughness: 0.48, metalness: 0.05 }),
    hotelBodyGeo: new THREE.BoxGeometry(0.42, 0.28, 0.24),
    hotelTrimGeo: new THREE.BoxGeometry(0.46, 0.05, 0.28),
    hotelCapGeo: new THREE.BoxGeometry(0.22, 0.06, 0.16),
    hotelBodyMat: new THREE.MeshStandardMaterial({ color: '#D92B2B', roughness: 0.38, metalness: 0.06 }),
    hotelTrimMat: new THREE.MeshStandardMaterial({ color: '#9E1B1B', roughness: 0.42, metalness: 0.08 }),
    hotelCapMat: new THREE.MeshStandardMaterial({ color: '#F6F5F0', roughness: 0.5 }),
    skyPodiumGeo: new THREE.BoxGeometry(0.44, 0.32, 0.28),
    skyMidGeo: new THREE.BoxGeometry(0.32, 0.52, 0.22),
    skyGlassGeo: new THREE.BoxGeometry(0.24, 0.42, 0.012),
    skyTopGeo: new THREE.BoxGeometry(0.18, 0.18, 0.14),
    skySpireGeo: new THREE.CylinderGeometry(0.016, 0.025, 0.22, 8),
    skyPodiumMat: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.32, metalness: 0.38 }),
    skyMidMat: new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.25, metalness: 0.48 }),
    skyGlassMat: new THREE.MeshStandardMaterial({ color: '#93C5FD', roughness: 0.18, metalness: 0.62 }),
    skyTopMat: new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.28, metalness: 0.55 }),
    skySpireMat: new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.2, metalness: 0.85 }),
    depotBaseGeo: new THREE.BoxGeometry(0.56, 0.2, 0.26),
    depotRoofGeo: new THREE.CylinderGeometry(0.13, 0.13, 0.56, 16, 1, false, 0, Math.PI),
    depotDoorGeo: new THREE.BoxGeometry(0.32, 0.12, 0.012),
    depotBaseMat: new THREE.MeshStandardMaterial({ color: '#476069', roughness: 0.42, metalness: 0.35 }),
    depotRoofMat: new THREE.MeshStandardMaterial({ color: '#7C969E', roughness: 0.35, metalness: 0.45 }),
    depotDoorMat: new THREE.MeshStandardMaterial({ color: '#1E2A22', roughness: 0.7 }),
    particleGeo: new THREE.OctahedronGeometry(0.048, 0),
    particleGoldMat: new THREE.MeshBasicMaterial({ color: '#F59E0B', transparent: true, opacity: 0.9, depthWrite: false }),
    particleGreenMat: new THREE.MeshBasicMaterial({ color: '#1D5B3A', transparent: true, opacity: 0.9, depthWrite: false }),
  };
}

function disposeSharedAssets(assets: SharedBuildingAssets): void {
  Object.values(assets).forEach((item) => {
    item.dispose();
  });
}

function springScale(t: number): number {
  if (t >= 1) return 1;
  if (t < 0.42) {
    const p = t / 0.42;
    return 0.2 + p * 0.95; // 0.2 -> 1.15
  }
  if (t < 0.72) {
    const p = (t - 0.42) / 0.3;
    return 1.15 - p * 0.19; // 1.15 -> 0.96
  }
  const p = (t - 0.72) / 0.28;
  return 0.96 + p * 0.04; // 0.96 -> 1.0
}

function BuildBurstParticles({
  assets,
  startedAt,
}: {
  assets: SharedBuildingAssets;
  startedAt: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const dirs = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const angle = (i / 8) * Math.PI * 2 + 0.2;
        return {
          dx: Math.cos(angle) * 0.34,
          dz: Math.sin(angle) * 0.28,
          up: 0.65 + (i % 3) * 0.18,
          gold: i % 2 === 0,
        };
      }),
    [],
  );

  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    const t = Math.min(1, (performance.now() - startedAt) / 850);
    g.visible = t < 1;
    if (t >= 1) return;
    const inv = 1 - t;
    g.children.forEach((child, i) => {
      const d = dirs[i];
      if (!d) return;
      child.position.set(d.dx * t, 0.18 + d.up * (1 - inv * inv), -0.68 + d.dz * t);
      child.scale.setScalar(Math.max(0.01, inv * 1.15));
      child.rotation.y = t * 5;
    });
  });

  return (
    <group ref={groupRef}>
      {dirs.map((d, i) => (
        <mesh
          key={i}
          geometry={assets.particleGeo}
          material={d.gold ? assets.particleGoldMat : assets.particleGreenMat}
          dispose={null}
        />
      ))}
    </group>
  );
}

function OwnerPulseEffect({
  width,
  depth,
  color,
  startedAt,
}: {
  width: number;
  depth: number;
  color: string;
  startedAt: number;
}) {
  const planeMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const minDim = Math.min(width, depth);

  useFrame(() => {
    const t = Math.min(1, (performance.now() - startedAt) / 1200);
    const fade = 1 - t;
    if (planeMatRef.current) {
      planeMatRef.current.opacity = Math.max(0, fade * 0.36);
    }
    if (ringRef.current && ringMatRef.current) {
      const scale = 0.72 + t * 0.92;
      ringRef.current.scale.set(scale, scale, 1);
      ringMatRef.current.opacity = Math.max(0, fade * 0.85);
    }
  });

  return (
    <group>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width - 0.06, depth - 0.06]} />
        <meshBasicMaterial
          ref={planeMatRef}
          color={color}
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[minDim * 0.34, minDim * 0.44, 24]} />
        <meshBasicMaterial
          ref={ringMatRef}
          color={color}
          transparent
          opacity={0.85}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function HouseMesh({ x, assets }: { x: number; assets: SharedBuildingAssets }) {
  return (
    <group position={[x, 0, -0.71]}>
      <mesh
        position={[0, 0.085, 0]}
        castShadow
        receiveShadow
        geometry={assets.houseBaseGeo}
        material={assets.houseBaseMat}
        dispose={null}
      />
      <mesh
        position={[0, 0.215, 0]}
        rotation={[0, Math.PI / 4, 0]}
        castShadow
        geometry={assets.houseRoofGeo}
        material={assets.houseRoofMat}
        dispose={null}
      />
    </group>
  );
}

function HotelMesh({ assets }: { assets: SharedBuildingAssets }) {
  return (
    <group position={[0, 0, -0.7]}>
      <mesh
        position={[0, 0.14, 0]}
        castShadow
        receiveShadow
        geometry={assets.hotelBodyGeo}
        material={assets.hotelBodyMat}
        dispose={null}
      />
      <mesh
        position={[0, 0.305, 0]}
        castShadow
        geometry={assets.hotelTrimGeo}
        material={assets.hotelTrimMat}
        dispose={null}
      />
      <mesh
        position={[0, 0.355, 0]}
        castShadow
        geometry={assets.hotelCapGeo}
        material={assets.hotelCapMat}
        dispose={null}
      />
    </group>
  );
}

function SkyscraperMesh({ assets }: { assets: SharedBuildingAssets }) {
  return (
    <group position={[0, 0, -0.68]}>
      <mesh
        position={[0, 0.16, 0]}
        castShadow
        receiveShadow
        geometry={assets.skyPodiumGeo}
        material={assets.skyPodiumMat}
        dispose={null}
      />
      <mesh
        position={[0, 0.56, 0]}
        castShadow
        geometry={assets.skyMidGeo}
        material={assets.skyMidMat}
        dispose={null}
      />
      <mesh position={[0, 0.56, 0.115]} geometry={assets.skyGlassGeo} material={assets.skyGlassMat} dispose={null} />
      <mesh position={[0, 0.56, -0.115]} geometry={assets.skyGlassGeo} material={assets.skyGlassMat} dispose={null} />
      <mesh position={[0, 0.9, 0]} castShadow geometry={assets.skyTopGeo} material={assets.skyTopMat} dispose={null} />
      <mesh position={[0, 1.09, 0]} castShadow geometry={assets.skySpireGeo} material={assets.skySpireMat} dispose={null} />
    </group>
  );
}

function DepotMesh({ assets }: { assets: SharedBuildingAssets }) {
  return (
    <group position={[0, 0, -0.7]}>
      <mesh
        position={[0, 0.1, 0]}
        castShadow
        receiveShadow
        geometry={assets.depotBaseGeo}
        material={assets.depotBaseMat}
        dispose={null}
      />
      <mesh
        position={[0, 0.2, 0]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
        geometry={assets.depotRoofGeo}
        material={assets.depotRoofMat}
        dispose={null}
      />
      <mesh position={[0, 0.07, 0.135]} geometry={assets.depotDoorGeo} material={assets.depotDoorMat} dispose={null} />
    </group>
  );
}

interface PropertyPlotProps {
  propState: PropertyStateRecord;
  ownerColor: string;
  hasGroupMonopoly: boolean;
  assets: SharedBuildingAssets;
  buildPopAt: number | null;
  ownerPulseAt: number | null;
}

const PropertyPlot = memo(function PropertyPlot({
  propState,
  ownerColor,
  hasGroupMonopoly,
  assets,
  buildPopAt,
  ownerPulseAt,
}: PropertyPlotProps) {
  const space = PROPERTY_BY_KEY.get(propState.property_key);
  const popGroupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const g = popGroupRef.current;
    if (!g) return;
    if (!buildPopAt) {
      g.scale.set(1, 1, 1);
      g.position.y = 0;
      return;
    }
    const t = Math.min(1, (performance.now() - buildPopAt) / 550);
    const s = springScale(t);
    g.scale.set(s, s, s);
    g.position.y = t < 1 ? (1 - t) * (1 - t) * 0.42 : 0;
  });

  if (!space) return null;
  const transform = getSpaceTransform(space.index);

  return (
    <group
      position={[transform.x, BOARD_TOP_Y + 0.008, transform.z]}
      rotation={[0, transform.rotY, 0]}
    >
      {/* Owner colored strip along outer edge (no castShadow; slimmer on full monopoly) */}
      <mesh position={[0, 0.012, hasGroupMonopoly ? 0.916 : 0.905]} receiveShadow>
        <boxGeometry args={[transform.width - 0.08, 0.024, hasGroupMonopoly ? 0.052 : 0.075]} />
        <meshStandardMaterial
          color={propState.is_mortgaged ? '#94A3B8' : ownerColor}
          roughness={propState.is_mortgaged ? 0.85 : 0.42}
          metalness={0.12}
        />
      </mesh>

      {ownerPulseAt && (
        <OwnerPulseEffect
          width={transform.width}
          depth={transform.depth}
          color={ownerColor}
          startedAt={ownerPulseAt}
        />
      )}

      <group ref={popGroupRef}>
        {/* Houses (1..4), Hotel (5), Skyscraper (6) */}
        {!propState.is_mortgaged && propState.houses >= 1 && propState.houses <= 4 && (
          <group>
            {Array.from({ length: propState.houses }, (_, idx) => {
              const spacing = 0.215;
              const startX = -((propState.houses - 1) * spacing) / 2;
              return <HouseMesh key={idx} x={startX + idx * spacing} assets={assets} />;
            })}
          </group>
        )}

        {!propState.is_mortgaged && propState.houses === 5 && <HotelMesh assets={assets} />}
        {!propState.is_mortgaged && propState.houses >= 6 && <SkyscraperMesh assets={assets} />}

        {/* Airport depot */}
        {!propState.is_mortgaged && space.kind === 'airport' && propState.has_depot && (
          <DepotMesh assets={assets} />
        )}
      </group>

      {buildPopAt && <BuildBurstParticles assets={assets} startedAt={buildPopAt} />}
    </group>
  );
});

export const Buildings3D = memo(function Buildings3D({
  properties,
  players,
  badges = [],
}: Buildings3DProps) {
  const assets = useMemo(() => createSharedAssets(), []);
  useEffect(() => () => disposeSharedAssets(assets), [assets]);

  const playerColorById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of players) {
      map.set(p.id, p.color);
    }
    return map;
  }, [players]);

  // Track changes to trigger pop-in build effects & ownership acquisition pulses (no false trigger on mount)
  const seededRef = useRef(false);
  const prevStateRef = useRef<Map<string, { houses: number; hasDepot: boolean; ownerId: string | null }>>(
    new Map(),
  );
  const [buildPopMap, setBuildPopMap] = useState<Record<string, number>>({});
  const [ownerPulseMap, setOwnerPulseMap] = useState<Record<string, number>>({});

  useEffect(() => {
    const now = performance.now();
    if (!seededRef.current) {
      seededRef.current = true;
      const map = new Map<string, { houses: number; hasDepot: boolean; ownerId: string | null }>();
      for (const p of properties) {
        map.set(p.property_key, {
          houses: p.houses,
          hasDepot: p.has_depot,
          ownerId: p.owner_player_id,
        });
      }
      prevStateRef.current = map;
      return;
    }

    const newBuildPops: Record<string, number> = {};
    const newOwnerPulses: Record<string, number> = {};
    const timers: number[] = [];

    for (const p of properties) {
      const prev = prevStateRef.current.get(p.property_key);
      if (prev) {
        if (p.houses > prev.houses || (p.has_depot && !prev.hasDepot)) {
          newBuildPops[p.property_key] = now;
        }
        if (p.owner_player_id && p.owner_player_id !== prev.ownerId) {
          newOwnerPulses[p.property_key] = now;
        }
      }
      prevStateRef.current.set(p.property_key, {
        houses: p.houses,
        hasDepot: p.has_depot,
        ownerId: p.owner_player_id,
      });
    }

    const buildKeys = Object.keys(newBuildPops);
    if (buildKeys.length > 0) {
      setBuildPopMap((cur) => ({ ...cur, ...newBuildPops }));
      timers.push(
        window.setTimeout(() => {
          setBuildPopMap((cur) => {
            const next = { ...cur };
            for (const k of buildKeys) {
              if (next[k] === newBuildPops[k]) delete next[k];
            }
            return next;
          });
        }, 900),
      );
    }

    const ownerKeys = Object.keys(newOwnerPulses);
    if (ownerKeys.length > 0) {
      setOwnerPulseMap((cur) => ({ ...cur, ...newOwnerPulses }));
      timers.push(
        window.setTimeout(() => {
          setOwnerPulseMap((cur) => {
            const next = { ...cur };
            for (const k of ownerKeys) {
              if (next[k] === newOwnerPulses[k]) delete next[k];
            }
            return next;
          });
        }, 1250),
      );
    }

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [properties]);

  // Space-indexed floating badges (MONOPOL!, HOTEL!, ZGÂRIE-NORI!, DEPOZIT 2×!)
  const seenBadgeIds = useRef<Set<string>>(new Set());
  const [spaceBadges, setSpaceBadges] = useState<FloatingBadge[]>([]);

  useEffect(() => {
    const fresh = badges.filter(
      (b) => b.spaceIndex !== undefined && b.spaceIndex !== null && !seenBadgeIds.current.has(b.id),
    );
    if (fresh.length === 0) return;
    fresh.forEach((b) => seenBadgeIds.current.add(b.id));
    setSpaceBadges((prev) => [...prev, ...fresh]);

    const timers = fresh.map((b) =>
      window.setTimeout(() => {
        setSpaceBadges((prev) => prev.filter((item) => item.id !== b.id));
      }, 1900),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [badges]);

  const owned = useMemo(
    () => properties.filter((p) => p.owner_player_id !== null),
    [properties],
  );

  const monopolyKeys = useMemo(() => {
    const keys = new Set<string>();
    const checked = new Set<string>();
    for (const p of owned) {
      const space = PROPERTY_BY_KEY.get(p.property_key);
      if (!space?.colorGroup || !p.owner_player_id) continue;
      const cacheKey = `${space.colorGroup}:${p.owner_player_id}`;
      if (checked.has(cacheKey)) {
        if (keys.has(cacheKey)) keys.add(p.property_key);
        continue;
      }
      checked.add(cacheKey);
      if (getGroupOwnership(space.colorGroup, p.owner_player_id, properties).hasFullMonopoly) {
        keys.add(cacheKey);
        keys.add(p.property_key);
      }
    }
    return keys;
  }, [owned, properties]);

  return (
    <group>
      {owned.map((propState) => (
        <PropertyPlot
          key={propState.property_key}
          propState={propState}
          ownerColor={playerColorById.get(propState.owner_player_id!) ?? '#64748B'}
          hasGroupMonopoly={monopolyKeys.has(propState.property_key)}
          assets={assets}
          buildPopAt={buildPopMap[propState.property_key] ?? null}
          ownerPulseAt={ownerPulseMap[propState.property_key] ?? null}
        />
      ))}

      {spaceBadges.map((badge) => {
        const sp = badge.spaceIndex !== undefined && badge.spaceIndex !== null
          ? SPACE_BY_INDEX.get(badge.spaceIndex)
          : undefined;
        if (!sp) return null;
        const transform = getSpaceTransform(sp.index);
        return (
          <Html
            key={badge.id}
            position={[transform.x, BOARD_TOP_Y + 1.05, transform.z]}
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
        );
      })}
    </group>
  );
});
