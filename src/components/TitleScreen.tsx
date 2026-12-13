import React, { useEffect } from 'react';
import type { GameHudSnapshot } from '../game/types';
import { CreditFooter } from './CreditFooter';

interface TitleScreenProps {
  hasSave: boolean;
  savedSnapshot: GameHudSnapshot | null;
  videoModeLabel: string;
  onContinue: () => void;
  onNewGame: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSave,
  savedSnapshot,
  videoModeLabel,
  onContinue,
  onNewGame,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (hasSave) {
          onContinue();
        } else {
          onNewGame();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasSave, onContinue, onNewGame]);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none"
      style={{
        background:
          'linear-gradient(100deg, rgba(248, 245, 240, 0.94) 0%, rgba(248, 245, 240, 0.78) 28%, rgba(248, 245, 240, 0.12) 48%, rgba(248, 245, 240, 0) 64%)',
      }}
    >
      <div
        data-testid="video-mode-label"
        className="fixed top-2.5 left-3.5 text-[11px] font-medium text-slate-600/90 pointer-events-none"
      >
        Video: <span className="font-semibold text-slate-800">{videoModeLabel}</span>
      </div>
      <div className="max-w-lg my-auto pointer-events-auto">
        {/* Custom inline SVG Title Lockup */}
        <div className="mb-5">
          <svg
            viewBox="0 0 420 96"
            className="w-full max-w-[390px] h-auto"
            aria-label="Sfascialo"
            role="img"
          >
            <g transform="translate(4, 8)">
              <rect x="0" y="6" width="58" height="58" rx="14" fill="#ea580c" />
              <rect x="4" y="10" width="50" height="50" rx="11" fill="#f97316" />
              {/* Stylized mug + crack/impact burst */}
              <rect x="16" y="25" width="22" height="22" rx="4" fill="#fff7ed" />
              <path
                d="M38 30 h5 a4 4 0 0 1 0 10 h-5"
                fill="none"
                stroke="#fff7ed"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M12 16 l6 5 M46 15 l-5 6 M11 49 l5 -4"
                stroke="#fde047"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
            <text
              x="76"
              y="46"
              fill="#0f172a"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="800"
              fontSize="38"
              letterSpacing="-0.8"
            >
              Sfascialo
            </text>
            <text
              x="78"
              y="70"
              fill="#475569"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="600"
              fontSize="14"
            >
              Cozy 3D Smasher · Nessun timer, zero stress
            </text>
          </svg>
        </div>

        <p className="text-slate-700 text-base leading-relaxed mb-7 max-w-md">
          Esplora un complesso aziendale infinito generato casualmente a ogni nuova
          partita. Sblocca tutte le 40 armi e distruggi oggetti sempre più grandi fino al
          Livello 40+ al tuo ritmo.
        </p>

        {hasSave && savedSnapshot ? (
          <div className="space-y-4">
            <div className="bg-white/95 border border-slate-200 rounded-xl p-4 shadow-sm max-w-sm">
              <div className="text-xs font-semibold text-slate-500 mb-1">
                Partita salvata pronta
              </div>
              <div className="text-slate-900 font-semibold text-sm flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-num">
                <span>Livello {savedSnapshot.powerLevel} ({savedSnapshot.levelTitle})</span>
                <span aria-hidden="true">·</span>
                <span>{savedSnapshot.destroyedCount} oggetti</span>
                <span aria-hidden="true">·</span>
                <span>{savedSnapshot.visitedRoomsCount} zone</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={onContinue}
                className="px-7 py-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.98] text-white font-display font-bold text-base shadow-md transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 whitespace-nowrap"
              >
                Continua
              </button>
              <button
                type="button"
                onClick={onNewGame}
                className="px-5 py-3.5 rounded-xl bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-800 border border-slate-300 font-semibold text-sm shadow-sm transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600 whitespace-nowrap"
              >
                Nuova Partita
              </button>
              <a
                href="./help.html"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="help-btn"
                className="px-5 py-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 active:scale-[0.98] text-amber-900 border border-amber-300 font-semibold text-sm shadow-sm transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 whitespace-nowrap inline-flex items-center justify-center"
              >
                HELP
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onNewGame}
              className="px-8 py-4 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.98] text-white font-display font-bold text-lg shadow-md transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 whitespace-nowrap"
            >
              Inizia a Giocare
            </button>
            <a
              href="./help.html"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="help-btn"
              className="px-6 py-4 rounded-xl bg-amber-50 hover:bg-amber-100 active:scale-[0.98] text-amber-900 border border-amber-300 font-semibold text-base shadow-sm transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 whitespace-nowrap inline-flex items-center justify-center"
            >
              HELP
            </a>
          </div>
        )}
      </div>

      {/* Single flat borderless control hint & italic credit footer in bottom safe margin */}
      <div className="flex flex-col gap-1 pointer-events-auto">
        <div className="text-xs font-medium text-slate-600 tracking-wide">
          W / S o ↑ / ↓ Avanti / Indietro · A / D o ← / → Ruota · Q / E Lato · , / . Zoom · - Cambia Vista · Spazio / Click Scatta · G Mappa · Esc Pausa
        </div>
        <CreditFooter />
      </div>
    </div>
  );
};
