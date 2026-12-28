import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const PARTICLE_COUNT = 72;
const PALETTE = ['#EAB308', '#1D5B3A', '#FAF8F2', '#DC2626'] as const;

interface ParticleSeed {
  x: number;
  y: number;
  z: number;
  speedY: number;
  driftX: number;
  driftZ: number;
  phase: number;
  rotSpeedX: number;
  rotSpeedY: number;
  scale: number;
  colorIndex: number;
}

export function VictoryParticles3D() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const { geometry, material, seeds, dummy } = useMemo(() => {
    const geom = new THREE.BoxGeometry(0.18, 0.03, 0.11);
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.35,
      metalness: 0.25,
    });
    const list: ParticleSeed[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      // Deterministic pseudo-random distribution for consistent frame-rate-friendly layout
      const a = Math.sin(i * 12.9898) * 43758.5453;
      const b = Math.sin(i * 78.233) * 43758.5453;
      const c = Math.sin(i * 39.425) * 43758.5453;
      const r1 = a - Math.floor(a);
      const r2 = b - Math.floor(b);
      const r3 = c - Math.floor(c);
      const radius = 1.6 + r1 * 8.2;
      const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + r2 * 0.5;
      return {
        x: Math.cos(angle) * radius,
        y: 1.5 + r3 * 9.5,
        z: Math.sin(angle) * radius,
        speedY: 0.85 + r2 * 1.15,
        driftX: (r1 - 0.5) * 0.65,
        driftZ: (r3 - 0.5) * 0.65,
        phase: r2 * Math.PI * 2,
        rotSpeedX: 1.4 + r1 * 2.4,
        rotSpeedY: 1.2 + r3 * 2.6,
        scale: 0.75 + r2 * 0.85,
        colorIndex: i % PALETTE.length,
      };
    });
    return { geometry: geom, material: mat, seeds: list, dummy: new THREE.Object3D() };
  }, []);

  useEffect(() => {
    const inst = meshRef.current;
    if (inst) {
      const color = new THREE.Color();
      seeds.forEach((seed, i) => {
        color.set(PALETTE[seed.colorIndex]);
        inst.setColorAt(i, color);
      });
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material, seeds]);

  useFrame((state) => {
    const inst = meshRef.current;
    if (!inst) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      const travel = (s.y - t * s.speedY) % 10.5;
      const y = 0.8 + (travel < 0 ? travel + 10.5 : travel);
      const swayX = Math.sin(t * 1.3 + s.phase) * 0.48 + s.driftX;
      const swayZ = Math.cos(t * 1.1 + s.phase) * 0.48 + s.driftZ;
      dummy.position.set(s.x + swayX, y, s.z + swayZ);
      dummy.rotation.set(t * s.rotSpeedX + s.phase, t * s.rotSpeedY, s.phase);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, PARTICLE_COUNT]}
      frustumCulled={false}
    />
  );
}
