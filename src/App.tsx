import { Environment, Lightformer, useGLTF, useProgress } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BuildingInteriorViewer,
  BuildingProceduralFallback,
} from './components/BuildingInteriorViewer';
import { CameraRig } from './components/CameraRig';
import { LeadInquiryModal } from './components/LeadInquiryModal';
import { ModelErrorBoundary } from './components/ModelErrorBoundary';
import { Navbar } from './components/Navbar';
import { PropertyHUD } from './components/PropertyHUD';
import { ReferenceGalleryModal } from './components/ReferenceGalleryModal';
import { SucreMap3D, SucreMapProceduralFallback } from './components/SucreMap3D';
import { PILOT_PROPERTY, SUCRE_PROPERTIES } from './data/sucrePropertiesData';
import { assetUrl } from './lib/assetUrl';
import type {
  CameraPreset,
  LightingMood,
  PropertyCategory,
  RoomHotspot,
  RoomId,
  SucreProperty,
  ViewMode,
} from './types/realEstate3D';

useGLTF.preload(assetUrl('models/sucre_context.glb'));
useGLTF.preload(assetUrl('models/propiedad_piloto.glb'));

const DEFAULT_MAP_CAMERA: CameraPreset = {
  position: [-48, 44, 56],
  target: [4, 2, 4],
  fov: 44,
};

const DEFAULT_BUILDING_CAMERA: CameraPreset = {
  position: [12, 6.2, 25],
  target: [-0.5, 3.6, 4],
  fov: 46,
};

function LoadingOverlay() {
  const { active, progress } = useProgress();
  if (!active) return null;

  return (
    <div className="pointer-events-none fixed right-5 top-20 z-30 flex items-center gap-2.5 rounded-xl border border-obsidiana/10 bg-cal/95 px-3.5 py-2 text-xs font-medium text-obsidiana shadow-lg backdrop-blur-md">
      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-teja" />
      <span>Cargando escena 3D… {Math.round(progress)}%</span>
    </div>
  );
}

export function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [lightingMood, setLightingMood] = useState<LightingMood>('golden');
  const [activeFilter, setActiveFilter] = useState<'all' | PropertyCategory>('all');
  const [selectedProperty, setSelectedProperty] = useState<SucreProperty>(PILOT_PROPERTY);
  const [activeRoomId, setActiveRoomId] = useState<RoomId>('patio');
  const [activeHotspot, setActiveHotspot] = useState<RoomHotspot | null>(null);
  const [roofCutaway, setRoofCutaway] = useState(false);

  const [mapCamera, setMapCamera] = useState<CameraPreset>(DEFAULT_MAP_CAMERA);
  const [mapFocusOverride, setMapFocusOverride] = useState<CameraPreset | null>(null);
  const [buildingCameras, setBuildingCameras] = useState<Record<string, CameraPreset>>({});
  const [transitionSeed, setTransitionSeed] = useState(0);

  const [fallbackActive, setFallbackActive] = useState(false);
  const [galleryState, setGalleryState] = useState<{ open: boolean; index: number }>({
    open: false,
    index: 0,
  });
  const [leadModalOpen, setLeadModalOpen] = useState(false);

  const activeRoom = useMemo(
    () => PILOT_PROPERTY.rooms.find((r) => r.id === activeRoomId) ?? PILOT_PROPERTY.rooms[0],
    [activeRoomId]
  );

  const bumpTransition = useCallback(() => {
    setTransitionSeed((n) => n + 1);
  }, []);

  const handleGoToMap = useCallback(() => {
    setActiveHotspot(null);
    setMapFocusOverride(null);
    setViewMode('map');
    bumpTransition();
  }, [bumpTransition]);

  const handleSelectMapProperty = useCallback(
    (prop: SucreProperty) => {
      setSelectedProperty(prop);
      const [px, py, pz] = prop.fallbackPinPosition;
      setMapFocusOverride({
        position: [px - 18, py + 15, pz + 20],
        target: [px, Math.max(0.5, py - 2.5), pz],
        fov: 44,
      });
      bumpTransition();
    },
    [bumpTransition]
  );

  const handleEnterBuilding = useCallback(
    (prop: SucreProperty) => {
      setSelectedProperty(prop.isPilot ? prop : PILOT_PROPERTY);
      setActiveHotspot(null);
      setViewMode('building');
      bumpTransition();
    },
    [bumpTransition]
  );

  const handleEnterInterior = useCallback(
    (roomId: RoomId = 'patio') => {
      setActiveRoomId(roomId);
      setActiveHotspot(null);
      setRoofCutaway(false);
      setViewMode('interior');
      bumpTransition();
    },
    [bumpTransition]
  );

  const handleSelectRoom = useCallback(
    (roomId: RoomId) => {
      setActiveRoomId(roomId);
      setActiveHotspot(null);
      if (viewMode !== 'interior') {
        setViewMode('interior');
      }
      bumpTransition();
    },
    [viewMode, bumpTransition]
  );

  const handleResetView = useCallback(() => {
    if (viewMode === 'map') {
      setMapFocusOverride(null);
    }
    setActiveHotspot(null);
    bumpTransition();
  }, [viewMode, bumpTransition]);

  // Keyboard shortcuts for fast commercial demos
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (leadModalOpen) {
          setLeadModalOpen(false);
        } else if (galleryState.open) {
          setGalleryState({ open: false, index: 0 });
        } else if (activeHotspot) {
          setActiveHotspot(null);
        } else if (viewMode === 'interior') {
          setViewMode('building');
          bumpTransition();
        } else if (viewMode === 'building') {
          handleGoToMap();
        }
        return;
      }

      if (e.key.toLowerCase() === 'r') {
        handleResetView();
        return;
      }

      if (viewMode === 'interior') {
        const roomIndex = Number(e.key) - 1;
        if (roomIndex >= 0 && roomIndex < PILOT_PROPERTY.rooms.length) {
          handleSelectRoom(PILOT_PROPERTY.rooms[roomIndex].id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    viewMode,
    leadModalOpen,
    galleryState.open,
    activeHotspot,
    bumpTransition,
    handleGoToMap,
    handleResetView,
    handleSelectRoom,
  ]);

  const activeCameraPreset: CameraPreset = useMemo(() => {
    if (viewMode === 'map') {
      return mapFocusOverride ?? mapCamera;
    }
    if (viewMode === 'building') {
      return buildingCameras.CAM_FACHADA ?? DEFAULT_BUILDING_CAMERA;
    }
    return buildingCameras[activeRoom.cameraNode] ?? activeRoom.fallbackCamera;
  }, [viewMode, mapFocusOverride, mapCamera, buildingCameras, activeRoom]);

  const transitionKey = `${viewMode}-${activeRoomId}-${selectedProperty.id}-${transitionSeed}`;
  const isGolden = lightingMood === 'golden';
  const skyColor = isGolden ? '#ede1d0' : '#eaf0f5';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-cal">
      <Navbar
        viewMode={viewMode}
        propertyName={PILOT_PROPERTY.name}
        activeRoomName={viewMode === 'interior' ? activeRoom.shortName : undefined}
        lightingMood={lightingMood}
        onChangeLighting={setLightingMood}
        onGoToMap={handleGoToMap}
        onGoToBuilding={() => handleEnterBuilding(PILOT_PROPERTY)}
        onResetView={handleResetView}
        onOpenLeadModal={() => setLeadModalOpen(true)}
      />

      <LoadingOverlay />

      {fallbackActive && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-30 rounded-xl border border-bronce/40 bg-cal/95 px-3 py-2 text-[11px] font-medium text-obsidiana shadow-lg">
          Modo geométrico de respaldo activo (GLB no disponible en este entorno)
        </div>
      )}

      {viewMode !== 'interior' && (
        <div className="pointer-events-none fixed bottom-4 right-5 z-10 hidden rounded-xl border border-obsidiana/10 bg-cal/80 px-3 py-1.5 font-mono text-[10px] text-obsidiana/65 backdrop-blur-sm lg:block">
          Arrastra para orbitar · Rueda para zoom · Tecla R restablece vista
        </div>
      )}

      {/* Main Interactive WebGL Viewport */}
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: DEFAULT_MAP_CAMERA.position, fov: 44, near: 0.12, far: 450 }}
      >
        <color attach="background" args={[skyColor]} />
        <fog attach="fog" args={[skyColor, viewMode === 'map' ? 85 : 48, viewMode === 'map' ? 210 : 140]} />

        <hemisphereLight
          args={[isGolden ? '#fff1db' : '#edf6ff', isGolden ? '#8e735c' : '#7b7871', isGolden ? 0.85 : 1.0]}
        />
        <directionalLight
          castShadow
          position={isGolden ? [36, 26, -24] : [28, 42, 22]}
          intensity={isGolden ? 2.4 : 2.1}
          color={isGolden ? '#ffd6a1' : '#fff8ed'}
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-camera-left={-65}
          shadow-camera-right={65}
          shadow-camera-top={65}
          shadow-camera-bottom={-65}
          shadow-camera-near={1}
          shadow-camera-far={180}
        />
        <directionalLight
          position={[-30, 18, 28]}
          intensity={0.55}
          color={isGolden ? '#c4d8f2' : '#ddeaff'}
        />

        {/* 100% Procedural Studio/Andean Environment (zero external HDRI fetches) */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="ring"
            intensity={isGolden ? 1.8 : 2.2}
            color={isGolden ? '#ffe0b8' : '#ffffff'}
            position={[0, 18, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[40, 40, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.3}
            color={isGolden ? '#ffc78c' : '#dfeeff'}
            position={[22, 8, -14]}
            scale={[20, 10, 1]}
          />
          <Lightformer
            form="rect"
            intensity={0.8}
            color="#d8ccb9"
            position={[-20, 4, 16]}
            scale={[24, 12, 1]}
          />
        </Environment>

        <CameraRig preset={activeCameraPreset} transitionKey={transitionKey} viewMode={viewMode} />

        {viewMode === 'map' ? (
          <ModelErrorBoundary
            onError={() => setFallbackActive(true)}
            fallback={
              <SucreMapProceduralFallback
                properties={SUCRE_PROPERTIES}
                selectedPropertyId={selectedProperty.id}
                onSelectProperty={handleSelectMapProperty}
                onEnterBuilding={handleEnterBuilding}
              />
            }
          >
            <Suspense
              fallback={
                <SucreMapProceduralFallback
                  properties={SUCRE_PROPERTIES}
                  selectedPropertyId={selectedProperty.id}
                  onSelectProperty={handleSelectMapProperty}
                  onEnterBuilding={handleEnterBuilding}
                />
              }
            >
              <SucreMap3D
                properties={SUCRE_PROPERTIES}
                selectedPropertyId={selectedProperty.id}
                activeFilter={activeFilter}
                onSelectProperty={handleSelectMapProperty}
                onEnterBuilding={handleEnterBuilding}
                onMapCameraResolved={setMapCamera}
              />
            </Suspense>
          </ModelErrorBoundary>
        ) : (
          <ModelErrorBoundary
            onError={() => setFallbackActive(true)}
            fallback={<BuildingProceduralFallback />}
          >
            <Suspense fallback={<BuildingProceduralFallback />}>
              <BuildingInteriorViewer
                viewMode={viewMode}
                rooms={PILOT_PROPERTY.rooms}
                activeRoomId={activeRoomId}
                activeHotspotId={activeHotspot?.id ?? null}
                roofCutaway={roofCutaway}
                isGoldenHour={isGolden}
                onSelectHotspot={setActiveHotspot}
                onCameraPresetsResolved={setBuildingCameras}
              />
            </Suspense>
          </ModelErrorBoundary>
        )}
      </Canvas>

      <PropertyHUD
        viewMode={viewMode}
        properties={SUCRE_PROPERTIES}
        selectedProperty={selectedProperty}
        pilotProperty={PILOT_PROPERTY}
        activeFilter={activeFilter}
        activeRoom={activeRoom}
        activeHotspotId={activeHotspot?.id ?? null}
        roofCutaway={roofCutaway}
        onChangeFilter={setActiveFilter}
        onSelectProperty={handleSelectMapProperty}
        onEnterBuilding={handleEnterBuilding}
        onEnterInterior={handleEnterInterior}
        onSelectRoom={handleSelectRoom}
        onSelectHotspot={setActiveHotspot}
        onToggleRoofCutaway={() => setRoofCutaway((v) => !v)}
        onBackToBuilding={() => handleEnterBuilding(PILOT_PROPERTY)}
        onBackToMap={handleGoToMap}
        onOpenGallery={(idx = 0) => setGalleryState({ open: true, index: idx })}
      />

      <ReferenceGalleryModal
        key={galleryState.index}
        open={galleryState.open}
        images={PILOT_PROPERTY.galleryImages}
        initialIndex={galleryState.index}
        onClose={() => setGalleryState({ open: false, index: 0 })}
      />

      <LeadInquiryModal open={leadModalOpen} onClose={() => setLeadModalOpen(false)} />
    </div>
  );
}

export default App;
