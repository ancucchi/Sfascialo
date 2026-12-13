import React from 'react';
import { Layers, Package, ShieldAlert, Users, X } from 'lucide-react';
import type { DestroyedBreakdown } from '../game/types';

interface DestroyedStatsModalProps {
  breakdown: DestroyedBreakdown;
  onClose: () => void;
}

export const DestroyedStatsModal: React.FC<DestroyedStatsModalProps> = ({
  breakdown,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 md:p-6"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.48)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="stats-modal-title"
    >
      <div
        className="w-[96vw] max-w-7xl max-h-[90vh] rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        style={{ backgroundColor: '#fffcf7' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 gap-4 shrink-0">
          <div>
            <h2 id="stats-modal-title" className="font-display font-extrabold text-xl text-slate-900">
              Riepilogo Elementi Distrutti
            </h2>
            <p className="text-xs font-medium text-slate-600 mt-0.5">
              Dettaglio completo per livello, tipologia, personaggi NPC e muri &amp; varchi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi riepilogo e torna al gioco"
            className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-orange-200 bg-orange-50/80 p-3.5">
              <div className="text-xs font-semibold text-orange-800 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                <span>Totale Generale</span>
              </div>
              <div
                className="font-display font-extrabold text-2xl text-orange-700 font-mono-num mt-1"
                data-testid="stats-total"
              >
                {breakdown.total}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-sky-600" />
                <span>Oggetti</span>
              </div>
              <div
                className="font-display font-extrabold text-2xl text-slate-900 font-mono-num mt-1"
                data-testid="stats-props-total"
              >
                {breakdown.propsTotal}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-violet-600" />
                <span>Personaggi</span>
              </div>
              <div
                className="font-display font-extrabold text-2xl text-slate-900 font-mono-num mt-1"
                data-testid="stats-npcs-total"
              >
                {breakdown.npcsTotal}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                <span>Muri &amp; Varchi</span>
              </div>
              <div
                className="font-display font-extrabold text-2xl text-slate-900 font-mono-num mt-1"
                data-testid="stats-walls-total"
              >
                {breakdown.wallsTotal}
              </div>
            </div>
          </div>

          {breakdown.total === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-sm text-slate-600">
              Nessun elemento ancora distrutto in questa partita. Esplora le stanze e inizia a sfondare tutto al tuo ritmo!
            </div>
          ) : (
            <div
              className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-stretch"
              data-testid="stats-panels-grid"
            >
              {/* 1. Suddivisione per Livello (Oggetti) */}
              <section
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col h-72 lg:h-[340px]"
                data-testid="panel-props-level"
              >
                <h3 className="font-display font-bold text-[13px] leading-snug text-slate-900 mb-3 shrink-0 lg:min-h-[2.25rem]">
                  Suddivisione per Livello (Oggetti)
                </h3>
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2">
                  {breakdown.propsByLevel.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-2">
                      Nessun oggetto distrutto
                    </div>
                  ) : (
                    breakdown.propsByLevel.map((row) => (
                      <div
                        key={row.tier}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold font-mono-num shrink-0">
                            Lv. {row.tier}
                          </span>
                          <span className="text-slate-600 truncate">Oggetti</span>
                        </div>
                        <span className="font-display font-extrabold text-sm text-slate-900 font-mono-num shrink-0">
                          {row.count}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* 2. Suddivisione per Tipologia (Oggetti) */}
              <section
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col h-72 lg:h-[340px]"
                data-testid="panel-props-type"
              >
                <h3 className="font-display font-bold text-[13px] leading-snug text-slate-900 mb-3 shrink-0 lg:min-h-[2.25rem]">
                  Suddivisione per Tipologia (Oggetti)
                </h3>
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2">
                  {breakdown.propsByType.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-2">
                      Nessun oggetto distrutto
                    </div>
                  ) : (
                    breakdown.propsByType.map((item) => (
                      <div
                        key={`${item.label}_${item.tier}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{item.label}</div>
                          <div className="text-[11px] text-slate-500">Lv. {item.tier}</div>
                        </div>
                        <span className="font-display font-extrabold text-sm text-orange-700 font-mono-num shrink-0">
                          ×{item.count}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* 3. Suddivisione per Livello (NPC) */}
              <section
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col h-72 lg:h-[340px]"
                data-testid="panel-npcs-level"
              >
                <h3 className="font-display font-bold text-[13px] leading-snug text-slate-900 mb-3 shrink-0 lg:min-h-[2.25rem]">
                  Suddivisione per Livello (NPC)
                </h3>
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2">
                  {breakdown.npcsByLevel.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-2">
                      Nessun NPC eliminato
                    </div>
                  ) : (
                    breakdown.npcsByLevel.map((npc) => (
                      <div
                        key={`${npc.tier}_${npc.label}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded bg-violet-700 text-white font-bold font-mono-num shrink-0">
                            Lv. {npc.tier}
                          </span>
                          <span className="font-semibold text-slate-900 truncate">{npc.label}</span>
                        </div>
                        <span className="font-display font-extrabold text-sm text-violet-700 font-mono-num shrink-0">
                          ×{npc.count}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* 4. Suddivisione per Livello (Muri & Varchi) */}
              <section
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col h-72 lg:h-[340px]"
                data-testid="panel-walls-level"
              >
                <h3 className="font-display font-bold text-[13px] leading-snug text-slate-900 mb-3 shrink-0 lg:min-h-[2.25rem]">
                  Suddivisione per Livello (Muri &amp; Varchi)
                </h3>
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2">
                  {breakdown.wallsByTypeLevel.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-2">
                      Nessun muro o varco distrutto
                    </div>
                  ) : (
                    breakdown.wallsByTypeLevel.map((entry) => (
                      <div
                        key={`${entry.kind}_${entry.label}_${entry.tier}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded text-white font-bold font-mono-num shrink-0 ${
                              entry.kind === 'gate' ? 'bg-amber-600' : 'bg-slate-800'
                            }`}
                          >
                            Lv. {entry.tier}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{entry.label}</div>
                            <div className="text-[11px] text-slate-500">
                              {entry.kind === 'gate' ? 'Varco' : 'Muro'}
                            </div>
                          </div>
                        </div>
                        <span className="font-display font-extrabold text-sm text-amber-700 font-mono-num shrink-0">
                          ×{entry.count}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 flex justify-end bg-white/80 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-display font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Torna al Gioco
          </button>
        </div>
      </div>
    </div>
  );
};
