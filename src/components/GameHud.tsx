import React from 'react';
import { Volume2, VolumeX, Music, Pause, Lock, Sparkles, Map as MapIcon } from 'lucide-react';
import type { GameHudSnapshot } from '../game/types';
import type { FloatingCue } from '../three/SmashWorld';
import { CreditFooter } from './CreditFooter';

interface GameHudProps {
  hud: GameHudSnapshot;
  musicMuted: boolean;
  sfxMuted: boolean;
  floatingCues: FloatingCue[];
  banner: { kind: 'levelup' | 'unlock'; title: string; subtitle: string } | null;
  saveIndicator: boolean;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onOpenMap: () => void;
  onPause: () => void;
  onDashClick: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  musicMuted,
  sfxMuted,
  floatingCues,
  banner,
  saveIndicator,
  onToggleMusic,
  onToggleSfx,
  onOpenMap,
  onPause,
  onDashClick,
}) => {
  const tierColors = [
    'bg-orange-500',
    'bg-sky-500',
    'bg-emerald-500',
    'bg-violet-500',
    'bg-amber-500',
    'bg-pink-500',
    'bg-indigo-500',
    'bg-red-500',
    'bg-teal-500',
    'bg-amber-600',
    'bg-purple-600',
    'bg-rose-600',
  ];
  const barColor = tierColors[Math.min(tierColors.length - 1, hud.powerLevel - 1)];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Floating projected 3D cues (+XP / Locked Tier) */}
      {floatingCues.map((cue) => (
        <div
          key={cue.id}
          className="fixed animate-float-pop pointer-events-none select-none"
          style={{ left: `${cue.x}px`, top: `${cue.y}px` }}
        >
          {cue.kind === 'locked' ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 text-amber-300 text-xs font-bold shadow-md whitespace-nowrap">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>{cue.text}</span>
            </div>
          ) : (
            <div className="font-display font-extrabold text-base text-orange-600 drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)] whitespace-nowrap">
              {cue.text}
            </div>
          )}
        </div>
      ))}

      {/* Top Row */}
      <div className="flex items-start justify-between p-4 md:p-5 gap-4">
        {/* Top-Left Power & Current Room Cluster */}
        <div
          className="pointer-events-auto rounded-xl px-4 py-3 shadow-sm border border-slate-900/10 min-w-[255px] max-w-[330px]"
          style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
        >
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span
                className="font-display font-extrabold text-xl text-slate-900 font-mono-num"
                data-testid="hud-level"
              >
                Lv. {hud.powerLevel}
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {hud.levelTitle}
              </span>
            </div>
            <span
              className="text-xs font-semibold text-slate-600 font-mono-num"
              data-testid="hud-smashed"
            >
              {hud.destroyedCount} distrutti
            </span>
          </div>

          <div className="mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${barColor}`}
              style={{ width: `${Math.round(hud.levelProgress * 100)}%` }}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600 font-medium gap-2">
            <span className="truncate max-w-[180px]" data-testid="hud-zone">
              {hud.currentRoomName}
            </span>
            <span className="font-mono-num whitespace-nowrap">
              {hud.xpToNext !== null
                ? `${hud.xpToNext} XP al Lv. ${hud.powerLevel + 1}`
                : 'Infinito'}
            </span>
          </div>
        </div>

        {/* Top-Right Utility Controls (including Mappa!) */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {saveIndicator && (
            <span
              className="text-xs font-semibold text-slate-700 px-2.5 py-1.5 rounded-lg border border-slate-900/10"
              style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
            >
              Salvato
            </span>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMap();
            }}
            aria-label="Mappa [G]"
            title="Mappa zone esplorate (G)"
            className="h-10 px-3.5 rounded-xl flex items-center gap-2 border border-slate-900/10 text-slate-800 hover:bg-white transition-colors shadow-sm cursor-pointer font-semibold text-xs whitespace-nowrap"
            style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
          >
            <MapIcon className="w-4 h-4 text-orange-600" />
            <span>Mappa</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMusic();
            }}
            aria-label={musicMuted ? 'Attiva musica [M]' : 'Disattiva musica [M]'}
            title={musicMuted ? 'Attiva musica (M)' : 'Disattiva musica (M)'}
            className="w-10 h-10 rounded-xl flex items-center justify-center border border-slate-900/10 text-slate-800 hover:bg-white transition-colors shadow-sm cursor-pointer"
            style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
          >
            <Music className={`w-4 h-4 ${musicMuted ? 'opacity-35' : 'text-orange-600'}`} />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSfx();
            }}
            aria-label={sfxMuted ? 'Attiva effetti sonori' : 'Disattiva effetti sonori'}
            title={sfxMuted ? 'Attiva effetti sonori' : 'Disattiva effetti sonori'}
            className="w-10 h-10 rounded-xl flex items-center justify-center border border-slate-900/10 text-slate-800 hover:bg-white transition-colors shadow-sm cursor-pointer"
            style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
          >
            {sfxMuted ? (
              <VolumeX className="w-4 h-4 opacity-40" />
            ) : (
              <Volume2 className="w-4 h-4 text-sky-600" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pausa [Esc]"
            title="Pausa (Esc / P)"
            className="w-10 h-10 rounded-xl flex items-center justify-center border border-slate-900/10 text-slate-800 hover:bg-white transition-colors shadow-sm cursor-pointer"
            style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Non-blocking Level Up / Room Unlock Banner */}
      {banner && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 pointer-events-none z-20">
          <div
            className="px-5 py-3 rounded-xl border border-orange-300 shadow-md text-center max-w-md"
            style={{ backgroundColor: 'rgba(255, 252, 247, 0.96)' }}
          >
            <div className="flex items-center justify-center gap-2 font-display font-bold text-base text-slate-900">
              <Sparkles className="w-4 h-4 text-orange-500 shrink-0" />
              <span>{banner.title}</span>
            </div>
            <div className="text-xs font-medium text-slate-600 mt-0.5">{banner.subtitle}</div>
          </div>
        </div>
      )}

      {/* Bottom Compact Exploration Counter & Controls Hint */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-full max-w-2xl px-4 pointer-events-none">
        <div className="flex items-center gap-3 pointer-events-auto md:hidden">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onDashClick();
            }}
            className="px-5 py-2.5 rounded-xl bg-orange-600 text-white font-display font-bold text-sm shadow-md active:scale-95"
          >
            Scatta & Distruggi
          </button>
        </div>

        <div
          className="hidden sm:flex items-center gap-2 px-4 py-1.5 rounded-xl border border-slate-900/10 text-xs text-slate-700 shadow-sm font-mono-num"
          style={{ backgroundColor: 'rgba(255, 252, 247, 0.9)' }}
        >
          <span className="font-semibold text-orange-700">{hud.visitedRoomsCount}</span>
          <span>zone esplorate</span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span>{hud.currentRoomSubtitle}</span>
        </div>

        <div className="text-[11px] font-medium text-slate-700/80 text-center">
          WASD / Frecce Muovi · Q / E o Rotella Ruota Vista · Spazio / Click Scatta · G Mappa · Esc Pausa
        </div>
        <CreditFooter className="pointer-events-auto justify-center" />
      </div>
    </div>
  );
};
