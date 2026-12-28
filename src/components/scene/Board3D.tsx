import { memo, useEffect, useMemo, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { BOARD_SPACES } from '../../data/megaRomaniaBoard';
import {
  CITY_BANNER_LAYOUT,
  computeBoardOwnershipDisplay,
  type CityBannerDisplay,
} from '../../engine/boardDisplay';
import type { BoardSpace, PlayerRecord, PropertyStateRecord } from '../../types/game';
import {
  BOARD_CENTER_SIZE,
  BOARD_HEIGHT,
  BOARD_OUTER,
  BOARD_PLAYABLE,
  BOARD_TOP_Y,
  getSpaceTransform,
} from './boardLayout';
import {
  createCardDeckTopTexture,
  createCenterBoardTexture,
  createCityBannerCanvasTexture,
  createStudioWoodTexture,
  createTileCanvasTexture,
  drawCityBannerToCanvas,
  drawTileToCanvas,
} from './boardTextures';

interface Board3DProps {
  players: PlayerRecord[];
  properties: PropertyStateRecord[];
  selectedSpaceIndex: number | null;
  selectableSpaces: ReadonlySet<number> | null;
  highlightTone?: 'triple' | 'auction' | 'bus';
  maxAnisotropy?: number;
  onSelectSpace: (index: number) => void;
}

interface CardDeck3DProps {
  position: [number, number, number];
  rotationY: number;
  kind: 'chance' | 'community' | 'bus';
  edgeColor: string;
  maxAnisotropy: number;
}

const CardDeck3D = memo(function CardDeck3D({
  position,
  rotationY,
  kind,
  edgeColor,
  maxAnisotropy,
}: CardDeck3DProps) {
  const topTexture = useMemo(
    () => createCardDeckTopTexture(kind, maxAnisotropy),
    [kind, maxAnisotropy],
  );
  useEffect(() => () => topTexture.dispose(), [topTexture]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.11, 0]} receiveShadow>
        <boxGeometry args={[2.52, 0.22, 1.58]} />
        <meshStandardMaterial color={edgeColor} roughness={0.62} metalness={0.04} />
      </mesh>
      <mesh position={[0, 0.223, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.48, 1.54]} />
        <meshStandardMaterial map={topTexture} roughness={0.5} metalness={0.02} />
      </mesh>
      <mesh position={[0.02, 0.228, -0.015]} rotation={[-Math.PI / 2, 0, 0.015]} receiveShadow>
        <planeGeometry args={[2.48, 1.54]} />
        <meshStandardMaterial map={topTexture} roughness={0.48} metalness={0.02} />
      </mesh>
    </group>
  );
});

interface CityBanner3DProps {
  banner: CityBannerDisplay;
  x: number;
  z: number;
  rotY: number;
  width: number;
  height: number;
  fontVersion: number;
  maxAnisotropy: number;
}

const CityBannerPlane = memo(function CityBannerPlane({
  banner,
  x,
  z,
  rotY,
  width,
  height,
  fontVersion,
  maxAnisotropy,
}: CityBanner3DProps) {
  const { canvas, texture } = useMemo(
    () => createCityBannerCanvasTexture(maxAnisotropy),
    [maxAnisotropy],
  );

  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    drawCityBannerToCanvas(canvas, banner);
    texture.needsUpdate = true;
  }, [
    canvas,
    texture,
    banner.city,
    banner.groupHex,
    banner.monopolyOwnerName,
    banner.monopolyOwnerColor,
    fontVersion,
  ]);

  return (
    <group position={[x, BOARD_TOP_Y + 0.015, z]} rotation={[0, rotY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={texture} transparent depthWrite={false} />
      </mesh>
    </group>
  );
});

interface TileMeshProps {
  space: BoardSpace;
  ownerLabel: string | null;
  ownerColor: string | null;
  isMortgaged: boolean;
  hasGroupMonopoly: boolean;
  isSelected: boolean;
  isSelectable: boolean;
  highlightTone: 'triple' | 'auction' | 'bus';
  isHovered: boolean;
  onHover: (index: number | null) => void;
  onSelect: (index: number) => void;
  fontVersion: number;
  maxAnisotropy: number;
}

const TileMesh = memo(function TileMesh({
  space,
  ownerLabel,
  ownerColor,
  isMortgaged,
  hasGroupMonopoly,
  isSelected,
  isSelectable,
  highlightTone,
  isHovered,
  onHover,
  onSelect,
  fontVersion,
  maxAnisotropy,
}: TileMeshProps) {
  const transform = useMemo(() => getSpaceTransform(space.index), [space.index]);
  // Allocate canvas & texture ONCE per tile; redraw in-place on visual change.
  const { canvas, texture } = useMemo(
    () => createTileCanvasTexture(space, maxAnisotropy),
    [space.key, maxAnisotropy],
  );

  useEffect(() => () => texture.dispose(), [texture]);

  useEffect(() => {
    drawTileToCanvas(canvas, space, {
      ownerLabel,
      ownerColor,
      isMortgaged,
      hasGroupMonopoly,
    });
    texture.needsUpdate = true;
  }, [canvas, texture, space, ownerLabel, ownerColor, isMortgaged, hasGroupMonopoly, fontVersion]);

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta > 6) return;
    onSelect(space.index);
  };

  const highlightColor = highlightTone === 'bus' ? '#1D5B3A' : '#D97706';

  return (
    <group position={[transform.x, BOARD_TOP_Y + 0.005, transform.z]} rotation={[0, transform.rotY, 0]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(space.index);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = 'auto';
        }}
      >
        <planeGeometry args={[transform.width, transform.depth]} />
        <meshStandardMaterial map={texture} roughness={0.78} metalness={0.0} />
      </mesh>

      {isSelectable && (
        <group>
          <mesh position={[0, 0.007, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[transform.width - 0.04, transform.depth - 0.04]} />
            <meshBasicMaterial
              color={highlightColor}
              transparent
              opacity={isHovered ? 0.36 : highlightTone === 'bus' ? 0.2 : 0.16}
              depthWrite={false}
            />
          </mesh>
          {highlightTone === 'bus' && (
            <mesh position={[0, 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry
                args={[
                  Math.min(transform.width, transform.depth) * 0.36,
                  Math.min(transform.width, transform.depth) * 0.44,
                  20,
                ]}
              />
              <meshBasicMaterial color="#D97706" transparent opacity={0.85} depthWrite={false} />
            </mesh>
          )}
        </group>
      )}

      {(isSelected || (isHovered && !isSelectable)) && (
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[transform.width - 0.02, transform.depth - 0.02]} />
          <meshBasicMaterial
            color={isSelected ? '#1D5B3A' : '#B45309'}
            transparent
            opacity={isSelected ? 0.16 : 0.1}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
});

export const Board3D = memo(function Board3D({
  players,
  properties,
  selectedSpaceIndex,
  selectableSpaces,
  highlightTone = 'triple',
  maxAnisotropy = 4,
  onSelectSpace,
}: Board3DProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [fontVersion, setFontVersion] = useState(0);

  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => {
        if (active) setFontVersion((v) => v + 1);
      });
    }
    return () => {
      active = false;
      document.body.style.cursor = 'auto';
    };
  }, []);

  const display = useMemo(
    () => computeBoardOwnershipDisplay(players, properties),
    [players, properties],
  );

  const woodTexture = useMemo(() => createStudioWoodTexture(), []);
  const centerTexture = useMemo(
    () => createCenterBoardTexture(maxAnisotropy),
    [fontVersion, maxAnisotropy],
  );

  useEffect(() => () => woodTexture.dispose(), [woodTexture]);
  useEffect(() => () => centerTexture.dispose(), [centerTexture]);

  return (
    <group>
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[56, 56]} />
        <meshStandardMaterial map={woodTexture} roughness={0.86} metalness={0.02} />
      </mesh>

      <mesh position={[0, 0.002, 0]} receiveShadow>
        <boxGeometry args={[17.8, 0.02, 17.8]} />
        <meshStandardMaterial color="#E6E1D5" roughness={0.95} metalness={0.0} />
      </mesh>

      <mesh position={[0, BOARD_HEIGHT / 2, 0]} receiveShadow>
        <boxGeometry args={[BOARD_OUTER, BOARD_HEIGHT, BOARD_OUTER]} />
        <meshStandardMaterial color="#1D5B3A" roughness={0.55} metalness={0.08} />
      </mesh>

      <mesh position={[0, BOARD_TOP_Y + 0.002, 0]} receiveShadow>
        <boxGeometry args={[BOARD_PLAYABLE + 0.04, 0.004, BOARD_PLAYABLE + 0.04]} />
        <meshStandardMaterial color="#F6F5F0" roughness={0.8} metalness={0.0} />
      </mesh>

      <mesh position={[0, BOARD_TOP_Y + 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[BOARD_CENTER_SIZE + 0.02, BOARD_CENTER_SIZE + 0.02]} />
        <meshStandardMaterial map={centerTexture} roughness={0.78} metalness={0.0} />
      </mesh>

      <CardDeck3D
        position={[-2.68, BOARD_TOP_Y + 0.008, -2.78]}
        rotationY={Math.PI / 4}
        kind="community"
        edgeColor="#EAECE6"
        maxAnisotropy={maxAnisotropy}
      />
      <CardDeck3D
        position={[2.68, BOARD_TOP_Y + 0.008, 2.78]}
        rotationY={Math.PI / 4}
        kind="chance"
        edgeColor="#F1E6D6"
        maxAnisotropy={maxAnisotropy}
      />
      <CardDeck3D
        position={[2.68, BOARD_TOP_Y + 0.008, -2.78]}
        rotationY={-Math.PI / 4}
        kind="bus"
        edgeColor="#E4EDE6"
        maxAnisotropy={maxAnisotropy}
      />

      {CITY_BANNER_LAYOUT.map((placement) => {
        const banner = display.cityBanners.find((b) => b.group === placement.group);
        if (!banner) return null;
        return (
          <CityBannerPlane
            key={placement.group}
            banner={banner}
            x={placement.x}
            z={placement.z}
            rotY={placement.rotY}
            width={placement.width}
            height={placement.height}
            fontVersion={fontVersion}
            maxAnisotropy={maxAnisotropy}
          />
        );
      })}

      {BOARD_SPACES.map((space) => {
        const tileVisual = display.tilesByKey[space.key];
        return (
          <TileMesh
            key={space.key}
            space={space}
            ownerLabel={tileVisual?.tileOwnerLabel ?? null}
            ownerColor={tileVisual?.ownerColor ?? null}
            isMortgaged={Boolean(tileVisual?.isMortgaged)}
            hasGroupMonopoly={Boolean(tileVisual?.hasGroupMonopoly)}
            isSelected={selectedSpaceIndex === space.index}
            isSelectable={Boolean(selectableSpaces?.has(space.index))}
            highlightTone={highlightTone}
            isHovered={hoveredIndex === space.index}
            onHover={setHoveredIndex}
            onSelect={onSelectSpace}
            fontVersion={fontVersion}
            maxAnisotropy={maxAnisotropy}
          />
        );
      })}
    </group>
  );
});
