import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BedDouble,
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  DoorOpen,
  Eye,
  Images,
  Layers,
  MapPin,
  Maximize2,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useState } from 'react';
import type {
  BuildingRoom,
  PropertyCategory,
  RoomHotspot,
  RoomId,
  SucreProperty,
  ViewMode,
} from '../types/realEstate3D';

interface PropertyHUDProps {
  viewMode: ViewMode;
  properties: SucreProperty[];
  selectedProperty: SucreProperty;
  pilotProperty: SucreProperty;
  activeFilter: 'all' | PropertyCategory;
  activeRoom: BuildingRoom;
  activeHotspotId: string | null;
  roofCutaway: boolean;
  onChangeFilter: (filter: 'all' | PropertyCategory) => void;
  onSelectProperty: (property: SucreProperty) => void;
  onEnterBuilding: (property: SucreProperty) => void;
  onEnterInterior: (roomId?: RoomId) => void;
  onSelectRoom: (roomId: RoomId) => void;
  onSelectHotspot: (hotspot: RoomHotspot | null) => void;
  onToggleRoofCutaway: () => void;
  onBackToBuilding: () => void;
  onBackToMap: () => void;
  onOpenGallery: (initialIndex?: number) => void;
}

export function PropertyHUD({
  viewMode,
  properties,
  selectedProperty,
  pilotProperty,
  activeFilter,
  activeRoom,
  activeHotspotId,
  roofCutaway,
  onChangeFilter,
  onSelectProperty,
  onEnterBuilding,
  onEnterInterior,
  onSelectRoom,
  onSelectHotspot,
  onToggleRoofCutaway,
  onBackToBuilding,
  onBackToMap,
  onOpenGallery,
}: PropertyHUDProps) {
  const [collapsed, setCollapsed] = useState(false);

  const filteredList =
    activeFilter === 'all'
      ? properties
      : properties.filter((p) => p.category === activeFilter);

  return (
    <>
      {/* Left Floating Architectural HUD Card */}
      <aside className="pointer-events-none fixed bottom-4 left-4 right-4 top-auto z-30 flex flex-col sm:bottom-auto sm:right-auto sm:top-20 sm:w-[376px]">
        <div className="pointer-events-auto overflow-hidden rounded-2xl border border-obsidiana/10 bg-cal/95 shadow-2xl backdrop-blur-md">
          {/* Header Bar */}
          <div className="flex items-center justify-between border-b border-obsidiana/10 px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-teja" />
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-obsidiana/60">
                  {viewMode === 'map'
                    ? 'Mapa Urbano 3D · Sucre'
                    : viewMode === 'building'
                    ? 'Propiedad Piloto · Exterior'
                    : `${activeRoom.levelLabel}`}
                </span>
              </div>
              <h1 className="truncate font-display text-base font-semibold text-obsidiana sm:text-lg">
                {viewMode === 'map'
                  ? 'Portafolio Inmobiliario'
                  : viewMode === 'building'
                  ? pilotProperty.name
                  : activeRoom.name}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="ml-2 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-obsidiana/10 text-obsidiana/70 transition-colors hover:bg-obsidiana/5 hover:text-obsidiana"
              aria-label={collapsed ? 'Expandir panel' : 'Contraer panel'}
            >
              {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>

          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="sucre-scroll max-h-[55vh] overflow-y-auto px-4 py-3.5 sm:max-h-[calc(100vh-12rem)]"
              >
                {/* ---------------- MAP MODE ---------------- */}
                {viewMode === 'map' && (
                  <div className="space-y-3.5">
                    <p className="text-xs leading-relaxed text-obsidiana/75">
                      Explora la maqueta 3D de Sucre (Plaza 25 de Mayo, Parque Bolívar y La Recoleta).
                      Selecciona una propiedad en el mapa o ingresa directamente a la{' '}
                      <strong className="font-semibold text-teja">Propiedad Piloto</strong>.
                    </p>

                    {/* Filter Pills */}
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['all', 'Todas'],
                          ['piloto', 'Piloto 3D'],
                          ['patrimonial', 'Patrimonial'],
                          ['residencial', 'Residencial'],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => onChangeFilter(key)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            activeFilter === key
                              ? 'bg-obsidiana text-cal'
                              : 'bg-piedra/70 text-obsidiana/75 hover:bg-piedra'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {/* Selected Property Spotlight */}
                    <div className="overflow-hidden rounded-xl border border-obsidiana/10 bg-white/75">
                      <div className="relative h-28 w-full overflow-hidden">
                        <img
                          src={selectedProperty.heroImage}
                          alt={selectedProperty.name}
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-obsidiana/75 via-obsidiana/15 to-transparent" />
                        <div className="absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between text-cal">
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-teja px-2 py-0.5 text-[10px] font-semibold">
                              <Sparkles className="h-2.5 w-2.5" />
                              {selectedProperty.badge}
                            </span>
                            <p className="mt-1 font-display text-sm font-semibold leading-tight">
                              {selectedProperty.name}
                            </p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-amber-200">
                            {selectedProperty.priceUsd}
                          </span>
                        </div>
                      </div>
                      <div className="p-3">
                        <div className="flex items-center justify-between text-[11px] text-obsidiana/70">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-teja" />
                            {selectedProperty.district}
                          </span>
                          <span>
                            {selectedProperty.totalAreaSqm} m² · {selectedProperty.bedrooms} dorm.
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-obsidiana/80">
                          {selectedProperty.summary}
                        </p>
                        <div className="mt-3 flex gap-2">
                          {selectedProperty.isPilot ? (
                            <button
                              type="button"
                              onClick={() => onEnterBuilding(selectedProperty)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teja px-3 py-2 text-xs font-semibold text-cal shadow-sm transition-colors hover:bg-cedro"
                            >
                              <Building2 className="h-3.5 w-3.5" />
                              <span>Acceder al edificio</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onEnterBuilding(pilotProperty)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-obsidiana px-3 py-2 text-xs font-semibold text-cal transition-colors hover:bg-teja"
                            >
                              <Building2 className="h-3.5 w-3.5 text-bronce" />
                              <span>Ver demo 3D en Propiedad Piloto</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Portfolio Compact List */}
                    <div className="space-y-1.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-obsidiana/50">
                        Inmuebles en el mapa ({filteredList.length})
                      </p>
                      <div className="space-y-1">
                        {filteredList.map((prop) => {
                          const active = prop.id === selectedProperty.id;
                          return (
                            <button
                              key={prop.id}
                              type="button"
                              onClick={() => onSelectProperty(prop)}
                              className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left transition-all ${
                                active
                                  ? 'border-teja/50 bg-teja/10'
                                  : 'border-transparent bg-piedra/40 hover:bg-piedra/80'
                              }`}
                            >
                              <div className="min-w-0 pr-2">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`h-2 w-2 shrink-0 rounded-full ${
                                      prop.isPilot ? 'bg-teja' : 'bg-obsidiana/40'
                                    }`}
                                  />
                                  <span className="truncate text-xs font-semibold text-obsidiana">
                                    {prop.name}
                                  </span>
                                </div>
                                <span className="block truncate pl-3.5 text-[11px] text-obsidiana/60">
                                  {prop.district} · {prop.totalAreaSqm} m²
                                </span>
                              </div>
                              <span className="shrink-0 font-mono text-[11px] font-semibold text-obsidiana/80">
                                {prop.priceUsd}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* ---------------- BUILDING EXTERIOR MODE ---------------- */}
                {viewMode === 'building' && (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded-full bg-teja/15 px-2.5 py-0.5 text-[11px] font-semibold text-teja">
                        <MapPin className="h-3 w-3" />
                        {pilotProperty.district}
                      </span>
                      <span className="font-mono text-sm font-semibold text-obsidiana">
                        {pilotProperty.priceUsd}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-obsidiana/80">
                      {pilotProperty.summary}
                    </p>

                    {/* Architectural Metrics */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-piedra/55 p-2 text-center">
                        <Maximize2 className="mx-auto h-3.5 w-3.5 text-cedro" />
                        <p className="mt-1 font-mono text-xs font-bold text-obsidiana">
                          {pilotProperty.totalAreaSqm} m²
                        </p>
                        <p className="text-[10px] text-obsidiana/60">Terreno</p>
                      </div>
                      <div className="rounded-xl bg-piedra/55 p-2 text-center">
                        <BedDouble className="mx-auto h-3.5 w-3.5 text-cedro" />
                        <p className="mt-1 font-mono text-xs font-bold text-obsidiana">
                          {pilotProperty.bedrooms} suites
                        </p>
                        <p className="text-[10px] text-obsidiana/60">{pilotProperty.bathrooms} baños</p>
                      </div>
                      <div className="rounded-xl bg-piedra/55 p-2 text-center">
                        <Layers className="mx-auto h-3.5 w-3.5 text-cedro" />
                        <p className="mt-1 font-mono text-xs font-bold text-obsidiana">
                          {pilotProperty.rooms.length} vistas
                        </p>
                        <p className="text-[10px] text-obsidiana/60">Ambientes 3D</p>
                      </div>
                    </div>

                    {/* Highlights */}
                    <ul className="space-y-1.5 text-xs text-obsidiana/80">
                      {pilotProperty.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teja" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Reference Photography Strip */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-obsidiana/55">
                          Referencias arquitectónicas
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenGallery(0)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-teja hover:underline"
                        >
                          <Images className="h-3 w-3" />
                          Ver galería ({pilotProperty.galleryImages.length})
                        </button>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {pilotProperty.galleryImages.slice(0, 4).map((img, idx) => (
                          <button
                            key={img.src}
                            type="button"
                            onClick={() => onOpenGallery(idx)}
                            className="group relative aspect-video overflow-hidden rounded-lg border border-obsidiana/10"
                          >
                            <img
                              src={img.src}
                              alt={img.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Cutaway Toggle + Primary Action */}
                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        onClick={onToggleRoofCutaway}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                          roofCutaway
                            ? 'border-teja bg-teja/10 text-teja'
                            : 'border-obsidiana/15 bg-white/70 text-obsidiana hover:bg-white'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Eye className="h-3.5 w-3.5" />
                          <span>Corte arquitectónico de cubierta</span>
                        </span>
                        <span className="font-mono text-[10px] uppercase">
                          {roofCutaway ? 'Activo' : 'Ocultar teja'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onEnterInterior('patio')}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teja px-4 py-2.5 text-xs font-semibold text-cal shadow-md transition-colors hover:bg-cedro"
                      >
                        <DoorOpen className="h-4 w-4" />
                        <span>Explorar ambientes interiores</span>
                      </button>

                      <button
                        type="button"
                        onClick={onBackToMap}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-obsidiana/15 bg-white/60 px-3 py-2 text-xs font-medium text-obsidiana/80 transition-colors hover:bg-white"
                      >
                        <Compass className="h-3.5 w-3.5" />
                        <span>Volver al mapa 3D de Sucre</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* ---------------- INTERIOR ROOM MODE ---------------- */}
                {viewMode === 'interior' && (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-piedra px-2.5 py-1 font-mono text-[11px] font-semibold text-obsidiana">
                        {activeRoom.areaSqm} m²
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-obsidiana/65">
                        <Camera className="h-3.5 w-3.5 text-teja" />
                        {activeRoom.cameraNode}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-obsidiana/80">
                      {activeRoom.architecturalNote}
                    </p>

                    <div className="rounded-xl bg-piedra/50 p-2.5 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-obsidiana">
                        <Sun className="h-3.5 w-3.5 text-teja" />
                        <span>Iluminación natural</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-obsidiana/75">{activeRoom.naturalLight}</p>
                    </div>

                    {/* Materials */}
                    <div>
                      <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-obsidiana/55">
                        Materiales y acabados PBR
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeRoom.materials.map((mat) => (
                          <span
                            key={mat}
                            className="rounded-lg border border-obsidiana/10 bg-white/75 px-2 py-0.5 text-[11px] font-medium text-obsidiana/85"
                          >
                            {mat}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Room Reference Image Preview */}
                    <button
                      type="button"
                      onClick={() => {
                        const idx = pilotProperty.galleryImages.findIndex(
                          (g) => g.src === activeRoom.referenceImage
                        );
                        onOpenGallery(idx >= 0 ? idx : 0);
                      }}
                      className="group relative block w-full overflow-hidden rounded-xl border border-obsidiana/10 text-left"
                    >
                      <img
                        src={activeRoom.referenceImage}
                        alt={activeRoom.name}
                        className="h-24 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-obsidiana/75 via-transparent to-transparent" />
                      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-medium text-cal">
                        <span>Fotografía de referencia real</span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] backdrop-blur-sm">
                          <Images className="h-3 w-3" />
                          Ampliar
                        </span>
                      </div>
                    </button>

                    {/* Interactive Room Hotspots List */}
                    <div className="space-y-1.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-obsidiana/55">
                        Puntos de detalle 3D ({activeRoom.hotspots.length})
                      </p>
                      {activeRoom.hotspots.map((hs, idx) => {
                        const selected = hs.id === activeHotspotId;
                        return (
                          <button
                            key={hs.id}
                            type="button"
                            onClick={() => onSelectHotspot(selected ? null : hs)}
                            className={`flex w-full items-start gap-2.5 rounded-xl border p-2 text-left transition-all ${
                              selected
                                ? 'border-teja bg-teja/10'
                                : 'border-obsidiana/10 bg-white/65 hover:bg-white'
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                selected ? 'bg-teja text-cal' : 'bg-obsidiana text-cal'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-obsidiana">{hs.label}</p>
                              <p className="text-[11px] text-obsidiana/65">{hs.materialTag}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Back Actions */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={onBackToBuilding}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-obsidiana/15 bg-white/75 px-3 py-2 text-xs font-semibold text-obsidiana transition-colors hover:bg-white"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Exterior</span>
                      </button>
                      <button
                        type="button"
                        onClick={onBackToMap}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-obsidiana px-3 py-2 text-xs font-semibold text-cal transition-colors hover:bg-teja"
                      >
                        <Compass className="h-3.5 w-3.5 text-bronce" />
                        <span>Mapa Sucre</span>
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </aside>

      {/* Bottom Floating Room Switcher Dock in Interior Mode */}
      {viewMode === 'interior' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 hidden justify-center px-4 sm:flex">
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-obsidiana/10 bg-cal/95 p-1.5 shadow-2xl backdrop-blur-md">
            {pilotProperty.rooms.map((room, idx) => {
              const isActive = room.id === activeRoom.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => onSelectRoom(room.id)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-teja text-cal shadow-sm'
                      : 'text-obsidiana/75 hover:bg-obsidiana/5 hover:text-obsidiana'
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] ${
                      isActive ? 'text-amber-200' : 'text-obsidiana/40'
                    }`}
                  >
                    0{idx + 1}
                  </span>
                  <span>{room.shortName}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Room Switcher Bar */}
      {viewMode === 'interior' && (
        <div className="pointer-events-auto fixed inset-x-3 top-16 z-30 flex gap-1.5 overflow-x-auto rounded-xl border border-obsidiana/10 bg-cal/95 p-1 shadow-lg backdrop-blur-md sm:hidden">
          {pilotProperty.rooms.map((room) => {
            const isActive = room.id === activeRoom.id;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelectRoom(room.id)}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                  isActive ? 'bg-teja text-cal' : 'text-obsidiana/75'
                }`}
              >
                {room.shortName}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
