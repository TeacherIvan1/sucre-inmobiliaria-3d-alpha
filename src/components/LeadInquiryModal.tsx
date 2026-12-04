import { Building2, Check, Copy, Send, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { LeadFormPayload } from '../types/realEstate3D';

interface LeadInquiryModalProps {
  open: boolean;
  onClose: () => void;
}

const INITIAL_FORM: LeadFormPayload = {
  agencyName: '',
  contactName: '',
  contactRole: 'Gerente / Director Comercial',
  whatsappOrEmail: '',
  portfolioSize: '5 a 15 propiedades',
  planInterest: 'piloto-3d',
  notes: '',
};

export function LeadInquiryModal({ open, onClose }: LeadInquiryModalProps) {
  const [form, setForm] = useState<LeadFormPayload>(INITIAL_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.agencyName.trim() || !form.contactName.trim() || !form.whatsappOrEmail.trim()) {
      setErrorMsg('Por favor completa el nombre de tu inmobiliaria, tu nombre y un medio de contacto.');
      return;
    }
    setErrorMsg(null);
    setSubmitted(true);
  };

  const summaryText = `Solicitud Demo 3D Sucre — Inmobiliaria: ${form.agencyName} | Contacto: ${form.contactName} (${form.contactRole}) | Medio: ${form.whatsappOrEmail} | Cartera: ${form.portfolioSize} | Plan: ${form.planInterest}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setErrorMsg(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidiana/75 p-4 backdrop-blur-sm"
      onClick={handleResetAndClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-obsidiana/15 bg-cal shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-obsidiana/10 bg-obsidiana px-5 py-4 text-cal">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teja/20 text-bronce">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-amber-200">
                Implementación B2B · Sucre, Bolivia
              </span>
              <h2 className="font-display text-lg font-semibold">
                Solicitar para mi inmobiliaria
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="rounded-lg p-1.5 text-cal/70 transition-colors hover:bg-white/10 hover:text-cal"
            aria-label="Cerrar formulario"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4 p-6">
            <div className="flex items-center gap-3 rounded-xl border border-eucalipto/30 bg-eucalipto/10 p-4 text-obsidiana">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-eucalipto text-cal">
                <Check className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold">
                  Solicitud registrada para {form.agencyName}
                </p>
                <p className="text-xs text-obsidiana/75">
                  Preparamos una demo personalizada con tus propiedades sobre el mapa 3D de Sucre.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-obsidiana/10 bg-white/80 p-3 font-mono text-[11px] leading-relaxed text-obsidiana/80">
              {summaryText}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-obsidiana/15 bg-white px-4 py-2.5 text-xs font-semibold text-obsidiana transition-colors hover:bg-piedra/40"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-eucalipto" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Resumen copiado' : 'Copiar resumen comercial'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetAndClose}
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-obsidiana px-4 py-2.5 text-xs font-semibold text-cal hover:bg-teja"
              >
                Volver al recorrido 3D
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 p-5">
            <p className="text-xs leading-relaxed text-obsidiana/75">
              Digitalizamos tus propiedades emblemáticas en Sucre (casonas, edificios o urbanizaciones)
              con mapa urbano interactivo y recorridos interiores 3D optimizados para web y móvil.
            </p>

            {errorMsg && (
              <div className="rounded-xl border border-teja/40 bg-teja/10 px-3 py-2 text-xs font-medium text-teja">
                {errorMsg}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold text-obsidiana">Inmobiliaria / Constructora *</span>
                <input
                  type="text"
                  required
                  placeholder="Ej. Inmobiliaria Chuquisaca"
                  value={form.agencyName}
                  onChange={(e) => setForm({ ...form, agencyName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-obsidiana/15 bg-white px-3 py-2 text-xs text-obsidiana outline-none focus:border-teja"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-obsidiana">Nombre completo *</span>
                <input
                  type="text"
                  required
                  placeholder="Ej. Carlos Mendoza"
                  value={form.contactName}
                  onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-obsidiana/15 bg-white px-3 py-2 text-xs text-obsidiana outline-none focus:border-teja"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold text-obsidiana">WhatsApp o Correo *</span>
                <input
                  type="text"
                  required
                  placeholder="+591 7xxxxxxx / correo@ejemplo.bo"
                  value={form.whatsappOrEmail}
                  onChange={(e) => setForm({ ...form, whatsappOrEmail: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-obsidiana/15 bg-white px-3 py-2 text-xs text-obsidiana outline-none focus:border-teja"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-obsidiana">Propiedades en cartera</span>
                <select
                  value={form.portfolioSize}
                  onChange={(e) => setForm({ ...form, portfolioSize: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-obsidiana/15 bg-white px-3 py-2 text-xs text-obsidiana outline-none focus:border-teja"
                >
                  <option value="1 a 5 propiedades">1 a 5 propiedades</option>
                  <option value="5 a 15 propiedades">5 a 15 propiedades</option>
                  <option value="Más de 15 propiedades">Más de 15 propiedades</option>
                  <option value="Proyecto nuevo en pozo">Proyecto nuevo en preventa</option>
                </select>
              </label>
            </div>

            <label className="block text-xs">
              <span className="font-semibold text-obsidiana">Alcance deseado</span>
              <select
                value={form.planInterest}
                onChange={(e) =>
                  setForm({
                    ...form,
                    planInterest: e.target.value as LeadFormPayload['planInterest'],
                  })
                }
                className="mt-1 w-full rounded-xl border border-obsidiana/15 bg-white px-3 py-2 text-xs text-obsidiana outline-none focus:border-teja"
              >
                <option value="piloto-3d">Propiedad Piloto 3D + Ambientes Interiores</option>
                <option value="catalogo-ciudad">Mapa 3D de Sucre con todo mi catálogo</option>
                <option value="desarrollo-medida">Preventa inmobiliaria / Edificio en planos</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-obsidiana">Zona o propiedad a digitalizar</span>
              <textarea
                rows={2}
                placeholder="Ej. Casona en zona Central o edificio residencial en Parque Bolívar..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="mt-1 w-full rounded-xl border border-obsidiana/15 bg-white px-3 py-2 text-xs text-obsidiana outline-none focus:border-teja"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="rounded-xl px-3.5 py-2 text-xs font-medium text-obsidiana/70 hover:bg-obsidiana/5"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-teja px-4 py-2.5 text-xs font-semibold text-cal shadow-sm transition-colors hover:bg-cedro"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Enviar solicitud de demo</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
