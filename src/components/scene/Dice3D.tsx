import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { DiceState, SpeedDieFace } from '../../types/game';
import { BOARD_TOP_Y } from './boardLayout';

const FONT_FAMILY = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
const ROLL_DURATION = 1.18;
const DIE_SIZE = 0.72;
const REST_Y = BOARD_TOP_Y + 0.01 + DIE_SIZE / 2;

const STANDARD_FACE_MAP: Record<number, [number, number, number]> = {
  1: [0, 0, 0], // +Y
  6: [Math.PI, 0, 0], // -Y
  2: [-Math.PI / 2, 0, 0], // +Z
  5: [Math.PI / 2, 0, 0], // -Z
  3: [0, 0, Math.PI / 2], // +X
  4: [0, 0, -Math.PI / 2], // -X
};

function getSpeedDieEuler(face: SpeedDieFace, rollId: string): [number, number, number] {
  if (face === 1) return [0, 0, 0]; // +Y
  if (face === 2) return [-Math.PI / 2, 0, 0]; // +Z
  if (face === 3) return [0, 0, Math.PI / 2]; // +X
  if (face === 'bus') return [Math.PI / 2, 0, 0]; // -Z
  // Two Mr. Monopoly faces (-Y and -X)
  return rollId.length % 2 === 0 ? [Math.PI, 0, 0] : [0, 0, -Math.PI / 2];
}

function drawPips(ctx: CanvasRenderingContext2D, value: number, size: number): void {
  const c = size / 2;
  const o = size * 0.23;
  const r = value === 1 ? size * 0.115 : size * 0.088;
  const dot = (x: number, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  if (value === 1) {
    dot(c, c, '#C62828');
    return;
  }
  const color = '#1E2A22';
  if (value === 2) {
    dot(c - o, c - o, color);
    dot(c + o, c + o, color);
  } else if (value === 3) {
    dot(c - o, c - o, color);
    dot(c, c, color);
    dot(c + o, c + o, color);
  } else if (value === 4) {
    dot(c - o, c - o, color);
    dot(c + o, c - o, color);
    dot(c - o, c + o, color);
    dot(c + o, c + o, color);
  } else if (value === 5) {
    dot(c - o, c - o, color);
    dot(c + o, c - o, color);
    dot(c, c, color);
    dot(c - o, c + o, color);
    dot(c + o, c + o, color);
  } else {
    dot(c - o, c - o, color);
    dot(c + o, c - o, color);
    dot(c - o, c, color);
    dot(c + o, c, color);
    dot(c - o, c + o, color);
    dot(c + o, c + o, color);
  }
}

function createStandardFaceTexture(value: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#DDD8CA';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);
  drawPips(ctx, value, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSpeedFaceTexture(face: SpeedDieFace): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F5E3B8';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#9E1B1B';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  if (typeof face === 'number') {
    ctx.fillStyle = '#9E1B1B';
    ctx.font = `800 132px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(face), size / 2, size / 2 + 4);
  } else if (face === 'mr_monopoly') {
    // Classic top hat + mustache silhouette
    ctx.fillStyle = '#1E2A22';
    ctx.fillRect(size * 0.3, size * 0.18, size * 0.4, size * 0.28);
    ctx.fillRect(size * 0.22, size * 0.44, size * 0.56, size * 0.065);
    ctx.fillStyle = '#9E1B1B';
    ctx.fillRect(size * 0.3, size * 0.36, size * 0.4, size * 0.08);

    // Mustache
    ctx.fillStyle = '#1E2A22';
    ctx.beginPath();
    ctx.ellipse(size * 0.41, size * 0.62, 26, 11, -0.25, 0, Math.PI * 2);
    ctx.ellipse(size * 0.59, size * 0.62, 26, 11, 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#9E1B1B';
    ctx.font = `800 24px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText('MR. MONOPOLY', size / 2, size * 0.84);
  } else {
    // Stylized emerald bus
    ctx.fillStyle = '#1D5B3A';
    ctx.beginPath();
    ctx.roundRect(42, 74, 172, 82, 16);
    ctx.fill();
    ctx.fillStyle = '#DCEAD9';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(58 + i * 48, 92, 36, 30);
    }
    ctx.fillStyle = '#1E2A22';
    ctx.beginPath();
    ctx.arc(82, 160, 17, 0, Math.PI * 2);
    ctx.arc(174, 160, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1D5B3A';
    ctx.font = `800 30px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText('AUTOBUZ', size / 2, size * 0.86);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface SingleDieProps {
  textures: THREE.CanvasTexture[];
  targetEuler: [number, number, number];
  restPos: [number, number, number];
  launchOffset: [number, number, number];
  spinSeeds: [number, number, number];
  rollId: string | null;
  progressRef: React.MutableRefObject<number>;
}

const SingleDieMesh = memo(function SingleDieMesh({
  textures,
  targetEuler,
  restPos,
  launchOffset,
  spinSeeds,
  rollId,
  progressRef,
}: SingleDieProps) {
  const ref = useRef<THREE.Mesh>(null);
  const materials = useMemo(
    () =>
      textures.map(
        (tex) =>
          new THREE.MeshStandardMaterial({
            map: tex,
            roughness: 0.34,
            metalness: 0.05,
          }),
      ),
    [textures],
  );

  useEffect(() => {
    return () => {
      materials.forEach((m) => m.dispose());
    };
  }, [materials]);

  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const p = rollId ? progressRef.current : 1;
    const ease = 1 - Math.pow(1 - p, 3);

    const x = THREE.MathUtils.lerp(restPos[0] + launchOffset[0], restPos[0], ease);
    const z = THREE.MathUtils.lerp(restPos[2] + launchOffset[2], restPos[2], ease);
    // Parabolic drop with 2 damped bounces
    let y = REST_Y;
    if (p < 1) {
      if (p < 0.56) {
        const t = p / 0.56;
        y = REST_Y + (1 - t * t) * 2.5 + Math.sin(t * Math.PI) * 1.1;
      } else if (p < 0.82) {
        const t = (p - 0.56) / 0.26;
        y = REST_Y + Math.sin(t * Math.PI) * 0.65;
      } else {
        const t = (p - 0.82) / 0.18;
        y = REST_Y + Math.sin(t * Math.PI) * 0.2;
      }
    }
    mesh.position.set(x, y, z);

    const remainingSpin = Math.pow(1 - p, 2);
    mesh.rotation.set(
      targetEuler[0] + spinSeeds[0] * Math.PI * 2 * remainingSpin,
      targetEuler[1] + spinSeeds[1] * Math.PI * 2 * remainingSpin,
      targetEuler[2] + spinSeeds[2] * Math.PI * 2 * remainingSpin,
    );
  });

  return (
    <mesh ref={ref} castShadow receiveShadow material={materials} position={restPos}>
      <boxGeometry args={[DIE_SIZE, DIE_SIZE, DIE_SIZE]} />
    </mesh>
  );
});

interface Dice3DProps {
  diceState: DiceState;
  isRollingPhase: boolean;
  onRollComplete: (rollId: string) => void;
}

export const Dice3D = memo(function Dice3D({
  diceState,
  isRollingPhase,
  onRollComplete,
}: Dice3DProps) {
  const stdTextures = useMemo(
    () => [3, 4, 1, 6, 2, 5].map((v) => createStandardFaceTexture(v)),
    [],
  );
  const speedTextures = useMemo(
    () =>
      ([3, 'mr_monopoly', 1, 'mr_monopoly', 2, 'bus'] as SpeedDieFace[]).map((f) =>
        createSpeedFaceTexture(f),
      ),
    [],
  );

  useEffect(() => {
    return () => {
      stdTextures.forEach((t) => t.dispose());
      speedTextures.forEach((t) => t.dispose());
    };
  }, [stdTextures, speedTextures]);

  const progressRef = useRef(1);
  const elapsedRef = useRef(0);
  const activeRollIdRef = useRef<string | null>(null);
  const completedRollIdRef = useRef<string | null>(null);

  const rollId = diceState.rollId ?? null;

  useEffect(() => {
    if (!rollId) return;
    if (isRollingPhase && activeRollIdRef.current !== rollId) {
      activeRollIdRef.current = rollId;
      completedRollIdRef.current = null;
      elapsedRef.current = 0;
      progressRef.current = 0;
    } else if (!isRollingPhase) {
      progressRef.current = 1;
    }
  }, [rollId, isRollingPhase]);

  useFrame((_, delta) => {
    if (!rollId || progressRef.current >= 1) return;
    elapsedRef.current += Math.min(delta, 0.08);
    const p = Math.min(1, elapsedRef.current / ROLL_DURATION);
    progressRef.current = p;

    if (p >= 1 && completedRollIdRef.current !== rollId) {
      completedRollIdRef.current = rollId;
      if (isRollingPhase) {
        onRollComplete(rollId);
      }
    }
  });

  if (diceState.die1 === undefined || diceState.die2 === undefined) {
    return null;
  }

  const showSpeedDie = !diceState.inJailRoll && diceState.speedDie !== null && diceState.speedDie !== undefined;
  const die1Euler = STANDARD_FACE_MAP[diceState.die1] ?? [0, 0, 0];
  const die2Euler = STANDARD_FACE_MAP[diceState.die2] ?? [0, 0, 0];
  const speedEuler = showSpeedDie
    ? getSpeedDieEuler(diceState.speedDie!, rollId ?? 'r0')
    : ([0, 0, 0] as [number, number, number]);

  return (
    <group>
      <SingleDieMesh
        textures={stdTextures}
        targetEuler={die1Euler}
        restPos={showSpeedDie ? [-1.05, REST_Y, 0.35] : [-0.62, REST_Y, 0.35]}
        launchOffset={[-1.4, 0, 1.5]}
        spinSeeds={[3, 2, 1]}
        rollId={isRollingPhase ? rollId : null}
        progressRef={progressRef}
      />
      <SingleDieMesh
        textures={stdTextures}
        targetEuler={die2Euler}
        restPos={showSpeedDie ? [0.02, REST_Y, -0.35] : [0.62, REST_Y, 0.35]}
        launchOffset={[0.4, 0, -1.6]}
        spinSeeds={[2, 3, 2]}
        rollId={isRollingPhase ? rollId : null}
        progressRef={progressRef}
      />
      {showSpeedDie && (
        <SingleDieMesh
          textures={speedTextures}
          targetEuler={speedEuler}
          restPos={[1.08, REST_Y, 0.25]}
          launchOffset={[1.4, 0, 1.2]}
          spinSeeds={[3, 1, 3]}
          rollId={isRollingPhase ? rollId : null}
          progressRef={progressRef}
        />
      )}
    </group>
  );
});
