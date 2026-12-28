import { memo, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type { TurnPhase } from '../../types/game';
import { BOARD_TOP_Y, getSpaceTransform } from './boardLayout';

export type CameraCommand =
  | { id: number; mode: 'overview' }
  | { id: number; mode: 'focus_space'; spaceIndex: number };

const OVERVIEW_POS = new THREE.Vector3(0, 17.8, 16.0);
const OVERVIEW_TARGET = new THREE.Vector3(0, 0.2, 0.9);
const DICE_POS = new THREE.Vector3(0, 9.8, 7.6);
const DICE_TARGET = new THREE.Vector3(0, BOARD_TOP_Y + 0.3, 0.2);
const VICTORY_TARGET = new THREE.Vector3(0, 0.35, 0);

interface CameraRigProps {
  command: CameraCommand | null;
  autoCamEnabled: boolean;
  turnPhase: TurnPhase;
  activePlayerSpaceIndex: number;
  isOverviewAction: boolean;
  isFinished?: boolean;
  movingTokenPosRef: React.MutableRefObject<THREE.Vector3 | null>;
}

export const CameraRig = memo(function CameraRig({
  command,
  autoCamEnabled,
  turnPhase,
  activePlayerSpaceIndex,
  isOverviewAction,
  isFinished = false,
  movingTokenPosRef,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const goalPos = useRef<THREE.Vector3 | null>(null);
  const goalTarget = useRef<THREE.Vector3 | null>(null);
  const userOverrideRef = useRef(false);
  const prevPhaseRef = useRef<TurnPhase>(turnPhase);
  const prevOverviewActionRef = useRef(isOverviewAction);
  const victoryAngleRef = useRef(0);
  const prevFinishedRef = useRef(isFinished);

  const scratchDirRef = useRef(new THREE.Vector3());
  const scratchTargetRef = useRef(new THREE.Vector3());
  const scratchPosRef = useRef(new THREE.Vector3());

  const focusOnSpace = (spaceIndex: number) => {
    const t = getSpaceTransform(spaceIndex);
    const target = new THREE.Vector3(t.x, BOARD_TOP_Y + 0.15, t.z);
    const dir = new THREE.Vector3(t.x, 0, t.z);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    goalPos.current = target.clone().addScaledVector(dir, 5.4).add(new THREE.Vector3(0, 6.2, 0));
    goalTarget.current = target;
  };

  // Explicit HUD button command always resets user override
  useEffect(() => {
    if (!command) return;
    userOverrideRef.current = false;
    if (command.mode === 'overview') {
      goalPos.current = OVERVIEW_POS.clone();
      goalTarget.current = OVERVIEW_TARGET.clone();
      return;
    }
    focusOnSpace(command.spaceIndex);
  }, [command]);

  // Reset user override once when entering victory celebration so panoramic orbit begins cleanly
  useEffect(() => {
    if (isFinished && !prevFinishedRef.current) {
      userOverrideRef.current = false;
      victoryAngleRef.current = Math.atan2(camera.position.x, camera.position.z);
      goalPos.current = null;
      goalTarget.current = null;
    }
    prevFinishedRef.current = isFinished;
  }, [isFinished, camera]);

  // Automatic camera transitions (only when Auto-Cam is ON and user hasn't dragged)
  useEffect(() => {
    const phaseChanged = prevPhaseRef.current !== turnPhase;
    const overviewChanged = prevOverviewActionRef.current !== isOverviewAction;
    prevPhaseRef.current = turnPhase;
    prevOverviewActionRef.current = isOverviewAction;

    if (isFinished) return;

    if (!autoCamEnabled) {
      goalPos.current = null;
      goalTarget.current = null;
      return;
    }

    if (phaseChanged || overviewChanged) {
      userOverrideRef.current = false;
    }
    if (userOverrideRef.current) return;

    if (isOverviewAction) {
      goalPos.current = OVERVIEW_POS.clone();
      goalTarget.current = OVERVIEW_TARGET.clone();
      return;
    }

    if (turnPhase === 'rolling') {
      goalPos.current = DICE_POS.clone();
      goalTarget.current = DICE_TARGET.clone();
      return;
    }

    if (turnPhase === 'action_required') {
      focusOnSpace(activePlayerSpaceIndex);
    }
  }, [autoCamEnabled, turnPhase, activePlayerSpaceIndex, isOverviewAction, isFinished]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const dt = Math.min(delta, 0.08);

    if (isFinished && !userOverrideRef.current && !goalPos.current) {
      victoryAngleRef.current += dt * 0.18;
      const radius = 18.2;
      scratchPosRef.current.set(
        Math.sin(victoryAngleRef.current) * radius,
        12.2,
        Math.cos(victoryAngleRef.current) * radius,
      );
      const alpha = 1 - Math.exp(-dt * 2.5);
      camera.position.lerp(scratchPosRef.current, alpha);
      controls.target.lerp(VICTORY_TARGET, alpha);
      controls.update();
    } else if (
      autoCamEnabled &&
      !userOverrideRef.current &&
      turnPhase === 'moving' &&
      movingTokenPosRef.current
    ) {
      const tokenPos = movingTokenPosRef.current;
      scratchDirRef.current.set(tokenPos.x, 0, tokenPos.z);
      if (scratchDirRef.current.lengthSq() < 0.05) scratchDirRef.current.set(0, 0, 1);
      scratchDirRef.current.normalize();
      scratchTargetRef.current.set(tokenPos.x, BOARD_TOP_Y + 0.12, tokenPos.z);
      scratchPosRef.current
        .copy(scratchTargetRef.current)
        .addScaledVector(scratchDirRef.current, 5.8);
      scratchPosRef.current.y += 6.4;
      const alpha = 1 - Math.exp(-dt * 5.2);
      camera.position.lerp(scratchPosRef.current, alpha);
      controls.target.lerp(scratchTargetRef.current, alpha);
      controls.update();
    } else if (goalPos.current && goalTarget.current) {
      const alpha = 1 - Math.exp(-dt * 6.0);
      camera.position.lerp(goalPos.current, alpha);
      controls.target.lerp(goalTarget.current, alpha);
      if (
        camera.position.distanceTo(goalPos.current) < 0.06 &&
        controls.target.distanceTo(goalTarget.current) < 0.06
      ) {
        goalPos.current = null;
        goalTarget.current = null;
      }
      controls.update();
    }

    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -7.8, 7.8);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -7.8, 7.8);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.0, 1.5);
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={5.2}
      maxDistance={26}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2 - 0.14}
      screenSpacePanning={false}
      onStart={() => {
        userOverrideRef.current = true;
        goalPos.current = null;
        goalTarget.current = null;
      }}
    />
  );
});
