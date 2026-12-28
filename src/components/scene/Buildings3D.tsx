import { useMemo } from 'react';
import { PROPERTY_BY_KEY } from '../../data/megaRomaniaBoard';
import type { PlayerRecord, PropertyStateRecord } from '../../types/game';
import { BOARD_TOP_Y, getSpaceTransform } from './boardLayout';

interface Buildings3DProps {
  properties: PropertyStateRecord[];
  players: PlayerRecord[];
}

function HouseMesh({ x }: { x: number }) {
  return (
    <group position={[x, 0, -0.71]}>
      <mesh position={[0, 0.085, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.17, 0.17, 0.18]} />
        <meshStandardMaterial color="#1E8E4E" roughness={0.45} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.215, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.145, 0.11, 4]} />
        <meshStandardMaterial color="#166D3B" roughness={0.48} metalness={0.05} />
      </mesh>
    </group>
  );
}

function HotelMesh() {
  return (
    <group position={[0, 0, -0.7]}>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.28, 0.24]} />
        <meshStandardMaterial color="#D92B2B" roughness={0.38} metalness={0.06} />
      </mesh>
      <mesh position={[0, 0.305, 0]} castShadow>
        <boxGeometry args={[0.46, 0.05, 0.28]} />
        <meshStandardMaterial color="#9E1B1B" roughness={0.42} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.355, 0]} castShadow>
        <boxGeometry args={[0.22, 0.06, 0.16]} />
        <meshStandardMaterial color="#F6F5F0" roughness={0.5} />
      </mesh>
    </group>
  );
}

function SkyscraperMesh() {
  return (
    <group position={[0, 0, -0.68]}>
      {/* Base podium */}
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.44, 0.32, 0.28]} />
        <meshStandardMaterial color="#334155" roughness={0.32} metalness={0.38} />
      </mesh>
      {/* Mid tower */}
      <mesh position={[0, 0.56, 0]} castShadow>
        <boxGeometry args={[0.32, 0.52, 0.22]} />
        <meshStandardMaterial color="#475569" roughness={0.25} metalness={0.48} />
      </mesh>
      {/* Glass window strips */}
      <mesh position={[0, 0.56, 0.115]}>
        <boxGeometry args={[0.24, 0.42, 0.012]} />
        <meshStandardMaterial color="#93C5FD" roughness={0.18} metalness={0.62} />
      </mesh>
      <mesh position={[0, 0.56, -0.115]}>
        <boxGeometry args={[0.24, 0.42, 0.012]} />
        <meshStandardMaterial color="#93C5FD" roughness={0.18} metalness={0.62} />
      </mesh>
      {/* Upper setback + spire */}
      <mesh position={[0, 0.9, 0]} castShadow>
        <boxGeometry args={[0.18, 0.18, 0.14]} />
        <meshStandardMaterial color="#1E293B" roughness={0.28} metalness={0.55} />
      </mesh>
      <mesh position={[0, 1.09, 0]} castShadow>
        <cylinderGeometry args={[0.016, 0.025, 0.22, 8]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.2} metalness={0.85} />
      </mesh>
    </group>
  );
}

function DepotMesh() {
  return (
    <group position={[0, 0, -0.7]}>
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.56, 0.2, 0.26]} />
        <meshStandardMaterial color="#476069" roughness={0.42} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.2, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 0.56, 16, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#7C969E" roughness={0.35} metalness={0.45} />
      </mesh>
      <mesh position={[0, 0.07, 0.135]}>
        <boxGeometry args={[0.32, 0.12, 0.012]} />
        <meshStandardMaterial color="#1E2A22" roughness={0.7} />
      </mesh>
    </group>
  );
}

export function Buildings3D({ properties, players }: Buildings3DProps) {
  const playerColorById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of players) {
      map.set(p.id, p.color);
    }
    return map;
  }, [players]);

  const owned = useMemo(
    () => properties.filter((p) => p.owner_player_id !== null),
    [properties],
  );

  return (
    <group>
      {owned.map((propState) => {
        const space = PROPERTY_BY_KEY.get(propState.property_key);
        if (!space) return null;
        const transform = getSpaceTransform(space.index);
        const ownerColor =
          playerColorById.get(propState.owner_player_id!) ?? '#64748B';

        return (
          <group
            key={propState.property_key}
            position={[transform.x, BOARD_TOP_Y + 0.008, transform.z]}
            rotation={[0, transform.rotY, 0]}
          >
            {/* Owner colored strip along outer edge */}
            <mesh position={[0, 0.012, 0.905]} castShadow receiveShadow>
              <boxGeometry args={[transform.width - 0.08, 0.024, 0.075]} />
              <meshStandardMaterial
                color={propState.is_mortgaged ? '#94A3B8' : ownerColor}
                roughness={propState.is_mortgaged ? 0.85 : 0.42}
                metalness={0.12}
              />
            </mesh>

            {/* Mortgage marker strip */}
            {propState.is_mortgaged && (
              <mesh position={[0, 0.014, 0.0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[transform.width - 0.14, transform.depth - 0.52]} />
                <meshBasicMaterial color="#1E293B" transparent opacity={0.22} depthWrite={false} />
              </mesh>
            )}

            {/* Houses (1..4), Hotel (5), Skyscraper (6) */}
            {!propState.is_mortgaged && propState.houses >= 1 && propState.houses <= 4 && (
              <group>
                {Array.from({ length: propState.houses }, (_, idx) => {
                  const spacing = 0.215;
                  const startX = -((propState.houses - 1) * spacing) / 2;
                  return <HouseMesh key={idx} x={startX + idx * spacing} />;
                })}
              </group>
            )}

            {!propState.is_mortgaged && propState.houses === 5 && <HotelMesh />}
            {!propState.is_mortgaged && propState.houses >= 6 && <SkyscraperMesh />}

            {/* Airport depot */}
            {!propState.is_mortgaged && space.kind === 'airport' && propState.has_depot && (
              <DepotMesh />
            )}
          </group>
        );
      })}
    </group>
  );
}
