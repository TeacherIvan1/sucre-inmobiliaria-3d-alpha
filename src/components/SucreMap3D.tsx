import { Html, useGLTF } from '@react-three/drei';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { assetUrl } from '../lib/assetUrl';
import type { CameraPreset, PropertyCategory, SucreProperty, Vec3Tuple } from '../types/realEstate3D';
import { Building2, MapPin, Sparkles } from 'lucide-react';

interface SucreMap3DProps {
  properties: SucreProperty[];
  selectedPropertyId: string;
  activeFilter: 'all' | PropertyCategory;
  onSelectProperty: (property: SucreProperty) => void;
  onEnterBuilding: (property: SucreProperty) => void;
  onMapCameraResolved?: (preset: CameraPreset) => void;
}

function getWorldTuple(root: THREE.Object3D, nodeName: string, fallback: Vec3Tuple): Vec3Tuple {
  const found = root.getObjectByName(nodeName);
  if (!found) return fallback;
  const v = new THREE.Vector3();
  found.updateWorldMatrix(true, false);
  found.getWorldPosition(v);
  return [Number(v.x.toFixed(3)), Number(v.y.toFixed(3)), Number(v.z.toFixed(3))];
}

export function SucreMap3D({
  properties,
  selectedPropertyId,
  activeFilter,
  onSelectProperty,
  onEnterBuilding,
  onMapCameraResolved,
}: SucreMap3DProps) {
  const gltf = useGLTF(assetUrl('models/sucre_context.glb'));
  const [hoveredId, setHoveredId] = useState<string | null>(null);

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

  useEffect(() => {
    if (!onMapCameraResolved) return;
    const pos = getWorldTuple(sceneClone, 'CAM_MAPA', [-48, 44, 56]);
    const tgt = getWorldTuple(sceneClone, 'TGT_MAPA', [4, 2, 4]);
    onMapCameraResolved({ position: pos, target: tgt, fov: 44 });
  }, [sceneClone, onMapCameraResolved]);

  const pinPositions = useMemo(() => {
    const map: Record<string, Vec3Tuple> = {};
    for (const prop of properties) {
      map[prop.id] = getWorldTuple(sceneClone, prop.pinNode, prop.fallbackPinPosition);
    }
    return map;
  }, [sceneClone, properties]);

  const visibleProperties = useMemo(() => {
    if (activeFilter === 'all') return properties;
    return properties.filter((p) => p.category === activeFilter);
  }, [properties, activeFilter]);

  return (
    <group>
      <primitive
        object={sceneClone}
        onClick={(e: { stopPropagation: () => void; object: THREE.Object3D }) => {
          if (e.object.name.startsWith('Parcela_Piloto')) {
            e.stopPropagation();
            const pilot = properties.find((p) => p.isPilot);
            if (pilot) onEnterBuilding(pilot);
          }
        }}
      />

      {visibleProperties.map((prop) => {
        const pos = pinPositions[prop.id] || prop.fallbackPinPosition;
        const isSelected = prop.id === selectedPropertyId;
        const isHovered = prop.id === hoveredId;

        return (
          <Html
            key={prop.id}
            position={[pos[0], pos[1] + 0.6, pos[2]]}
            center
            distanceFactor={48}
            zIndexRange={[15, 0]}
          >
            <div
              className="select-none pointer-events-auto"
              onMouseEnter={() => setHoveredId(prop.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === prop.id ? null : prev))}
            >
              {prop.isPilot ? (
                <div className="flex flex-col items-center">
                  <button
                    type="button"
                    onClick={() => onEnterBuilding(prop)}
                    className={`group relative flex items-center gap-2 rounded-full px-3.5 py-1.5 text-left shadow-xl transition-all duration-200 ${
                      isSelected || isHovered
                        ? 'scale-105 bg-teja text-cal ring-4 ring-teja/25'
                        : 'bg-obsidiana text-cal ring-2 ring-teja/80 hover:bg-teja'
                    }`}
                  >
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="pin-pulse absolute inline-flex h-full w-full rounded-full bg-amber-300" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-200" />
                    </span>
                    <div className="leading-tight">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                        <Sparkles className="h-3 w-3" />
                        <span>Propiedad Piloto · Demo</span>
                      </div>
                      <div className="whitespace-nowrap text-xs font-semibold">
                        {prop.name}
                      </div>
                    </div>
                    <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold">
                      <Building2 className="h-3 w-3" />
                      Entrar
                    </span>
                  </button>
                  <div className="h-5 w-0.5 bg-gradient-to-b from-teja to-transparent" />
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <button
                    type="button"
                    onClick={() => onSelectProperty(prop)}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium shadow-lg backdrop-blur-md transition-all ${
                      isSelected
                        ? 'scale-105 border-teja bg-obsidiana text-cal'
                        : 'border-obsidiana/15 bg-cal/95 text-obsidiana hover:border-teja/60 hover:bg-white'
                    }`}
                  >
                    <MapPin className={`h-3.5 w-3.5 ${isSelected ? 'text-teja' : 'text-cedro'}`} />
                    <span className="whitespace-nowrap font-semibold">{prop.district}</span>
                    <span className="hidden text-[10px] opacity-70 sm:inline">· {prop.priceUsd}</span>
                  </button>
                  <div className="h-3.5 w-px bg-obsidiana/40" />
                </div>
              )}
            </div>
          </Html>
        );
      })}
    </group>
  );
}

export function SucreMapProceduralFallback({
  properties,
  selectedPropertyId,
  onSelectProperty,
  onEnterBuilding,
}: Omit<SucreMap3DProps, 'activeFilter' | 'onMapCameraResolved'>) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[68, 48]} />
        <meshStandardMaterial color="#aba396" roughness={0.9} />
      </mesh>
      {[
        [-16, 12],
        [-30, -23],
        [12, -2],
        [-2, -30],
        [-2, 26],
      ].map(([x, z], idx) => (
        <group key={idx} position={[x, 1.8, z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[9, 3.6, 9]} />
            <meshStandardMaterial color="#f0eadf" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.2, 0]} castShadow>
            <boxGeometry args={[9.4, 0.8, 9.4]} />
            <meshStandardMaterial color="#b55333" roughness={0.7} />
          </mesh>
        </group>
      ))}
      <group position={[26, 2.2, 12]}>
        <mesh
          castShadow
          receiveShadow
          onClick={() => {
            const pilot = properties.find((p) => p.isPilot);
            if (pilot) onEnterBuilding(pilot);
          }}
        >
          <boxGeometry args={[10, 4.4, 10]} />
          <meshStandardMaterial color="#b85334" roughness={0.65} />
        </mesh>
      </group>
      {properties.map((prop) => (
        <Html key={prop.id} position={prop.fallbackPinPosition} center>
          <button
            type="button"
            onClick={() => (prop.isPilot ? onEnterBuilding(prop) : onSelectProperty(prop))}
            className={`rounded-full px-3 py-1 text-xs font-semibold shadow-md ${
              prop.isPilot
                ? 'bg-teja text-cal'
                : prop.id === selectedPropertyId
                ? 'bg-obsidiana text-cal'
                : 'bg-cal/90 text-obsidiana'
            }`}
          >
            {prop.isPilot ? 'Propiedad Piloto · Demo' : prop.district}
          </button>
        </Html>
      ))}
    </group>
  );
}
