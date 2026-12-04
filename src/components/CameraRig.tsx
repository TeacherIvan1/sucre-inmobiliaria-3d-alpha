import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { CameraPreset, ViewMode } from '../types/realEstate3D';

interface CameraRigProps {
  preset: CameraPreset;
  transitionKey: string;
  viewMode: ViewMode;
}

const TEMP_POS = new THREE.Vector3();
const TEMP_TGT = new THREE.Vector3();

export function CameraRig({ preset, transitionKey, viewMode }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const isTransitioning = useRef(true);
  const goalPos = useRef(new THREE.Vector3(...preset.position));
  const goalTarget = useRef(new THREE.Vector3(...preset.target));

  useEffect(() => {
    goalPos.current.set(...preset.position);
    goalTarget.current.set(...preset.target);
    isTransitioning.current = true;

    if (camera instanceof THREE.PerspectiveCamera && preset.fov) {
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
    }
  }, [preset, transitionKey, camera]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls || !isTransitioning.current) return;

    const alpha = 1 - Math.exp(-5.2 * Math.min(delta, 0.08));
    TEMP_POS.copy(goalPos.current);
    TEMP_TGT.copy(goalTarget.current);

    camera.position.lerp(TEMP_POS, alpha);
    controls.target.lerp(TEMP_TGT, alpha);
    controls.update();

    if (
      camera.position.distanceTo(TEMP_POS) < 0.06 &&
      controls.target.distanceTo(TEMP_TGT) < 0.06
    ) {
      camera.position.copy(TEMP_POS);
      controls.target.copy(TEMP_TGT);
      controls.update();
      isTransitioning.current = false;
    }
  });

  const limits =
    viewMode === 'map'
      ? { minDistance: 16, maxDistance: 125, maxPolarAngle: Math.PI * 0.45 }
      : viewMode === 'building'
      ? { minDistance: 9, maxDistance: 56, maxPolarAngle: Math.PI * 0.47 }
      : { minDistance: 1.4, maxDistance: 16, maxPolarAngle: Math.PI * 0.62 };

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={viewMode === 'interior' ? 0.55 : 0.72}
      zoomSpeed={viewMode === 'interior' ? 0.75 : 0.9}
      panSpeed={0.75}
      minDistance={limits.minDistance}
      maxDistance={limits.maxDistance}
      minPolarAngle={0.14}
      maxPolarAngle={limits.maxPolarAngle}
      onStart={() => {
        // Never fight user drag/zoom input
        isTransitioning.current = false;
      }}
    />
  );
}
