import { Building2, ChevronRight, Compass, RotateCcw, Sparkles, Sun, Sunset } from 'lucide-react';
import type { LightingMood, ViewMode } from '../types/realEstate3D';

interface NavbarProps {
  viewMode: ViewMode;
  propertyName: string;
  activeRoomName?: string;
  lightingMood: LightingMood;
  onChangeLighting: (mood: LightingMood) => void;
  onGoToMap: () => void;
  onGoToBuilding: () => void;
  onResetView: () => void;
  onOpenLeadModal: () => void;
}

export function Navbar({
  viewMode,
  propertyName,
  activeRoomName,
  lightingMood,
  onChangeLighting,
  onGoToMap,
  onGoToBuilding,
  onResetView,
  onOpenLeadModal,
}: NavbarProps) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
      {/* Brand + Interactive Breadcrumb */}
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-obsidiana/10 bg-cal/95 px-3.5 py-2 shadow-lg backdrop-blur-md">
        <button
          type="button"
          onClick={onGoToMap}
          className="flex items-center gap-2 text-left transition-opacity hover:opacity-80"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-obsidiana text-cal">
            <Building2 className="h-4 w-4 text-bronce" />
          </span>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-semibold tracking-tight text-obsidiana sm:text-base">
                Sucre 3D
              </span>
              <span className="rounded-full bg-teja/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-teja">
                Alpha
              </span>
            </div>
            <p className="hidden text-[11px] text-obsidiana/60 md:block">
              Gemelo Inmobiliario · Bolivia
            </p>
          </div>
        </button>

        <nav aria-label="Navegación espacial" className="hidden items-center gap-1 border-l border-obsidiana/10 pl-3 text-xs lg:flex">
          <button
            type="button"
            onClick={onGoToMap}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium ${
              viewMode === 'map'
                ? 'bg-obsidiana text-cal'
                : 'text-obsidiana/70 hover:bg-obsidiana/5 hover:text-obsidiana'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Mapa de Sucre</span>
          </button>

          {viewMode !== 'map' && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-obsidiana/35" />
              <button
                type="button"
                onClick={onGoToBuilding}
                className={`rounded-lg px-2 py-1 font-medium ${
                  viewMode === 'building'
                    ? 'bg-obsidiana text-cal'
                    : 'text-obsidiana/70 hover:bg-obsidiana/5 hover:text-obsidiana'
                }`}
              >
                {propertyName}
              </button>
            </>
          )}

          {viewMode === 'interior' && activeRoomName && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-obsidiana/35" />
              <span className="rounded-lg bg-teja/15 px-2 py-1 font-semibold text-teja">
                {activeRoomName}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Right Controls & B2B CTA */}
      <div className="pointer-events-auto flex items-center gap-2">
        <div className="hidden items-center rounded-xl border border-obsidiana/10 bg-cal/95 p-1 shadow-lg backdrop-blur-md sm:flex">
          <button
            type="button"
            onClick={() => onChangeLighting('morning')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              lightingMood === 'morning'
                ? 'bg-obsidiana text-cal shadow-sm'
                : 'text-obsidiana/70 hover:text-obsidiana'
            }`}
            title="Luz andina de mañana"
          >
            <Sun className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Mañana</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeLighting('golden')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              lightingMood === 'golden'
                ? 'bg-teja text-cal shadow-sm'
                : 'text-obsidiana/70 hover:text-obsidiana'
            }`}
            title="Atardecer dorado en Sucre"
          >
            <Sunset className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Atardecer</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onResetView}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-obsidiana/10 bg-cal/95 text-obsidiana shadow-lg backdrop-blur-md transition-colors hover:bg-white"
          title="Restablecer cámara (tecla R)"
          aria-label="Restablecer cámara"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onOpenLeadModal}
          className="inline-flex items-center gap-2 rounded-xl bg-obsidiana px-3.5 py-2.5 text-xs font-semibold text-cal shadow-lg transition-all hover:bg-teja active:scale-[0.98] sm:px-4"
        >
          <Sparkles className="h-3.5 w-3.5 text-bronce" />
          <span>Solicitar para mi inmobiliaria</span>
        </button>
      </div>
    </header>
  );
}
