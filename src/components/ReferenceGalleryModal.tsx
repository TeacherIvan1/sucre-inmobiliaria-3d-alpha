import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useState } from 'react';

interface GalleryItem {
  src: string;
  title: string;
  materialNote: string;
}

interface ReferenceGalleryModalProps {
  open: boolean;
  images: GalleryItem[];
  initialIndex: number;
  onClose: () => void;
}

export function ReferenceGalleryModal({
  open,
  images,
  initialIndex,
  onClose,
}: ReferenceGalleryModalProps) {
  const [index, setIndex] = useState(initialIndex);

  if (!open || images.length === 0) return null;

  const safeIndex = ((index % images.length) + images.length) % images.length;
  const current = images[safeIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidiana/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-cal shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-obsidiana/10 px-5 py-3.5">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-teja">
              Referencia Fotográfica & Dirección de Arte Blender MCP
            </p>
            <h2 className="font-display text-lg font-semibold text-obsidiana">{current.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-obsidiana/10 text-obsidiana/70 hover:bg-obsidiana/5"
            aria-label="Cerrar galería"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative bg-obsidiana">
          <img
            src={current.src}
            alt={current.title}
            className="max-h-[60vh] w-full object-contain"
          />
          <button
            type="button"
            onClick={() => setIndex((i) => i - 1)}
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-obsidiana/70 p-2.5 text-cal transition-colors hover:bg-teja"
            aria-label="Imagen anterior"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => i + 1)}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-obsidiana/70 p-2.5 text-cal transition-colors hover:bg-teja"
            aria-label="Siguiente imagen"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-obsidiana/80">{current.materialNote}</p>
          <span className="shrink-0 font-mono text-xs text-obsidiana/50">
            {safeIndex + 1} / {images.length}
          </span>
        </div>

        <div className="flex gap-2 overflow-x-auto border-t border-obsidiana/10 bg-piedra/40 px-5 py-3">
          {images.map((item, idx) => (
            <button
              key={item.src}
              type="button"
              onClick={() => setIndex(idx)}
              className={`h-14 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                idx === safeIndex ? 'border-teja scale-105' : 'border-transparent opacity-70 hover:opacity-100'
              }`}
            >
              <img src={item.src} alt={item.title} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
