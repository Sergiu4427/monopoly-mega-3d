export const BOARD_OUTER = 16.0;
export const BOARD_PLAYABLE = 15.3;
export const CORNER_SIZE = 1.95;
export const TILE_WIDTH = 0.95;
export const BOARD_CENTER_SIZE = BOARD_PLAYABLE - CORNER_SIZE * 2; // 11.40
export const BOARD_HEIGHT = 0.36;
export const BOARD_TOP_Y = BOARD_HEIGHT;
export const CORNER_CENTER = BOARD_PLAYABLE / 2 - CORNER_SIZE / 2; // 6.675
export const FIRST_TILE_CENTER = CORNER_CENTER - CORNER_SIZE / 2 - TILE_WIDTH / 2; // 5.225

export interface SpaceTransform {
  x: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
  isCorner: boolean;
  side: 0 | 1 | 2 | 3;
}

export function getSpaceTransform(index: number): SpaceTransform {
  if (index === 0) {
    return {
      x: CORNER_CENTER,
      z: CORNER_CENTER,
      rotY: 0,
      width: CORNER_SIZE,
      depth: CORNER_SIZE,
      isCorner: true,
      side: 0,
    };
  }
  if (index >= 1 && index <= 12) {
    return {
      x: FIRST_TILE_CENTER - (index - 1) * TILE_WIDTH,
      z: CORNER_CENTER,
      rotY: 0,
      width: TILE_WIDTH,
      depth: CORNER_SIZE,
      isCorner: false,
      side: 0,
    };
  }
  if (index === 13) {
    return {
      x: -CORNER_CENTER,
      z: CORNER_CENTER,
      rotY: -Math.PI / 2,
      width: CORNER_SIZE,
      depth: CORNER_SIZE,
      isCorner: true,
      side: 1,
    };
  }
  if (index >= 14 && index <= 25) {
    return {
      x: -CORNER_CENTER,
      z: FIRST_TILE_CENTER - (index - 14) * TILE_WIDTH,
      rotY: -Math.PI / 2,
      width: TILE_WIDTH,
      depth: CORNER_SIZE,
      isCorner: false,
      side: 1,
    };
  }
  if (index === 26) {
    return {
      x: -CORNER_CENTER,
      z: -CORNER_CENTER,
      rotY: Math.PI,
      width: CORNER_SIZE,
      depth: CORNER_SIZE,
      isCorner: true,
      side: 2,
    };
  }
  if (index >= 27 && index <= 38) {
    return {
      x: -FIRST_TILE_CENTER + (index - 27) * TILE_WIDTH,
      z: -CORNER_CENTER,
      rotY: Math.PI,
      width: TILE_WIDTH,
      depth: CORNER_SIZE,
      isCorner: false,
      side: 2,
    };
  }
  if (index === 39) {
    return {
      x: CORNER_CENTER,
      z: -CORNER_CENTER,
      rotY: Math.PI / 2,
      width: CORNER_SIZE,
      depth: CORNER_SIZE,
      isCorner: true,
      side: 3,
    };
  }
  return {
    x: CORNER_CENTER,
    z: -FIRST_TILE_CENTER + (index - 40) * TILE_WIDTH,
    rotY: Math.PI / 2,
    width: TILE_WIDTH,
    depth: CORNER_SIZE,
    isCorner: false,
    side: 3,
  };
}

/**
 * Converts a point in tile-local coordinates (where -Z faces board center and +Z faces outward)
 * into world XZ coordinates matching Three.js Y-axis rotation.
 */
export function localToWorld(
  transform: SpaceTransform,
  localX: number,
  localZ: number,
): [number, number] {
  const cos = Math.cos(transform.rotY);
  const sin = Math.sin(transform.rotY);
  return [
    transform.x + localX * cos + localZ * sin,
    transform.z - localX * sin + localZ * cos,
  ];
}

export function getTokenSlotOffsets(count: number, isCorner: boolean): Array<[number, number]> {
  if (count <= 1) {
    return [[0, isCorner ? 0.05 : 0.16]];
  }
  if (isCorner) {
    const slots: Array<[number, number]> = [
      [-0.42, -0.32],
      [0.42, -0.32],
      [-0.42, 0.34],
      [0.42, 0.34],
      [0, -0.42],
      [0, 0.42],
    ];
    return slots.slice(0, count);
  }
  if (count === 2) {
    return [
      [-0.22, 0.18],
      [0.22, 0.18],
    ];
  }
  if (count === 3) {
    return [
      [-0.24, -0.02],
      [0.24, -0.02],
      [0, 0.44],
    ];
  }
  if (count === 4) {
    return [
      [-0.22, -0.04],
      [0.22, -0.04],
      [-0.22, 0.44],
      [0.22, 0.44],
    ];
  }
  const slots: Array<[number, number]> = [
    [-0.24, -0.14],
    [0.24, -0.14],
    [-0.24, 0.24],
    [0.24, 0.24],
    [-0.22, 0.6],
    [0.22, 0.6],
  ];
  return slots.slice(0, count);
}
