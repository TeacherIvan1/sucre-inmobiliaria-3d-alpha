import { Html, useGLTF } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { assetUrl } from '../lib/assetUrl';
import type { BuildingRoom, CameraPreset, RoomHotspot, RoomId, Vec3Tuple, ViewMode } from '../types/realEstate3D';

interface BuildingInteriorViewerProps {
  viewMode: Exclude<ViewMode, 'map'>;
  rooms: BuildingRoom[];
  activeRoomId: RoomId;
  activeHotspotId: string | null;
  roofCutaway: boolean;
  isGoldenHour: boolean;
  onSelectHotspot: (hotspot: RoomHotspot | null) => void;
  onCameraPresetsResolved?: (presets: Record<string, CameraPreset>) => void;
}

function getWorldTuple(root: THREE.Object3D, nodeName: string, fallback: Vec3Tuple): Vec3Tuple {
  const found = root.getObjectByName(nodeName);
  if (!found) return fallback;
  const v = new THREE.Vector3();
  found.updateWorldMatrix(true, false);
  found.getWorldPosition(v);
  return [Number(v.x.toFixed(3)), Number(v.y.toFixed(3)), Number(v.z.toFixed(3))];
}

export function BuildingInteriorViewer({
  viewMode,
  rooms,
  activeRoomId,
  activeHotspotId,
  roofCutaway,
  isGoldenHour,
  onSelectHotspot,
  onCameraPresetsResolved,
}: BuildingInteriorViewerProps) {
  const gltf = useGLTF(assetUrl('models/propiedad_piloto.glb'));

  const sceneClone = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return clone;
  }, [gltf.scene]);

  // Toggle removable terracotta roof panels cleanly for architectural cutaway inspection
  useEffect(() => {
    sceneClone.traverse((child) => {
      if (child.name.startsWith('Roof_Main_')) {
        child.visible = !roofCutaway;
      }
    });
  }, [sceneClone, roofCutaway]);

  // Extract CAM_* & TGT_* coordinates exported by Blender MCP
  useEffect(() => {
    if (!onCameraPresetsResolved) return;
    const resolved: Record<string, CameraPreset> = {
      CAM_FACHADA: {
        position: getWorldTuple(sceneClone, 'CAM_FACHADA', [12, 6.2, 25]),
        target: getWorldTuple(sceneClone, 'TGT_FACHADA', [-0.5, 3.6, 4]),
        fov: 46,
      },
      CAM_MAPA: {
        position: getWorldTuple(sceneClone, 'CAM_MAPA', [28, 22, 30]),
        target: getWorldTuple(sceneClone, 'TGT_MAPA', [0, 3.2, 0]),
        fov: 44,
      },
    };
    for (const room of rooms) {
      resolved[room.cameraNode] = {
        position: getWorldTuple(sceneClone, room.cameraNode, room.fallbackCamera.position),
        target: getWorldTuple(sceneClone, room.targetNode, room.fallbackCamera.target),
        fov: room.fallbackCamera.fov ?? 48,
      };
    }
    onCameraPresetsResolved(resolved);
  }, [sceneClone, rooms, onCameraPresetsResolved]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? rooms[0],
    [rooms, activeRoomId]
  );

  const warmIntensity = isGoldenHour ? 18 : 6;

  return (
    <group>
      <primitive object={sceneClone} />

      {/* Subtle warm architectural accent lighting inside key rooms */}
      <pointLight position={[-8.0, 2.8, 1.5]} color="#ffcf96" intensity={warmIntensity} distance={14} decay={2} />
      <pointLight position={[0.0, 2.8, -8.2]} color="#ffdcb0" intensity={warmIntensity} distance={12} decay={2} />
      <pointLight position={[7.5, 6.5, 7.6]} color="#ffcf96" intensity={warmIntensity * 0.85} distance={12} decay={2} />
      <pointLight position={[0.0, 3.4, 0.0]} color="#ffe9cc" intensity={isGoldenHour ? 10 : 4} distance={16} decay={2} />

      {viewMode === 'interior' &&
        activeRoom?.hotspots.map((hotspot, idx) => {
          const isActive = hotspot.id === activeHotspotId;
          return (
            <Html key={hotspot.id} position={hotspot.position} center zIndexRange={[15, 0]}>
              <div className="relative flex flex-col items-center select-none pointer-events-auto">
                <button
                  type="button"
                  onClick={() => onSelectHotspot(isActive ? null : hotspot)}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold shadow-lg transition-all ${
                    isActive
                      ? 'scale-110 border-cal bg-teja text-cal ring-4 ring-teja/30'
                      : 'border-white/80 bg-obsidiana/90 text-cal hover:scale-110 hover:bg-teja'
                  }`}
                  title={hotspot.label}
                >
                  {idx + 1}
                </button>
                {isActive && (
                  <div className="mt-2 w-60 rounded-xl border border-obsidiana/10 bg-cal/95 p-3 text-left text-obsidiana shadow-2xl backdrop-blur-md">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-teja/15 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide text-teja">
                        {hotspot.materialTag}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectHotspot(null)}
                        className="text-[11px] font-medium text-obsidiana/50 hover:text-obsidiana"
                      >
                        Cerrar
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold leading-snug text-obsidiana">
                      {hotspot.label}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-obsidiana/75">
                      {hotspot.detail}
                    </p>
                  </div>
                )}
              </div>
            </Html>
          );
        })}
    </group>
  );
}

export function BuildingProceduralFallback() {
  return (
    <group>
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <boxGeometry args={[28, 0.2, 26]} />
        <meshStandardMaterial color="#8f867a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[23, 7.6, 21]} />
        <meshStandardMaterial color="#f3efe7" roughness={0.82} />
      </mesh>
      <mesh position={[0, 8.2, 0]} castShadow>
        <boxGeometry args={[24, 1.2, 22]} />
        <meshStandardMaterial color="#b55333" roughness={0.68} />
      </mesh>
    </group>
  );
}
