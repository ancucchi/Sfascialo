import React from 'react';
import type { GameHudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: GameHudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onBackToTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.42)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 p-6 shadow-xl"
        style={{ backgroundColor: '#fffcf7' }}
      >
        <h2 id="pause-title" className="font-display font-extrabold text-2xl text-slate-900">
          Gioco in Pausa
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Tutti i progressi sono stati salvati automaticamente in locale.
        </p>

        <div className="grid grid-cols-3 gap-3 my-5">
          <div className="rounded-xl bg-slate-100/90 p-3 text-center">
            <div className="text-xs font-semibold text-slate-500">Livello</div>
            <div className="font-display font-extrabold text-xl text-slate-900 font-mono-num mt-0.5">
              {hud.powerLevel}
            </div>
          </div>
          <div className="rounded-xl bg-slate-100/90 p-3 text-center">
            <div className="text-xs font-semibold text-slate-500">Distrutti</div>
            <div className="font-display font-extrabold text-xl text-slate-900 font-mono-num mt-0.5">
              {hud.destroyedCount}
            </div>
          </div>
          <div className="rounded-xl bg-slate-100/90 p-3 text-center">
            <div className="text-xs font-semibold text-slate-500">Zone Esplorate</div>
            <div className="font-display font-extrabold text-xl text-slate-900 font-mono-num mt-0.5">
              {hud.visitedRoomsCount}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-display font-bold text-base transition-colors cursor-pointer whitespace-nowrap"
          >
            Riprendi
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Nuova Partita
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Menu Iniziale
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
