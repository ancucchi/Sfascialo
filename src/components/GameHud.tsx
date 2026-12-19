import React from 'react';
import {
  Volume2,
  VolumeX,
  Music,
  Pause,
  Lock,
  Sparkles,
  Map as MapIcon,
  Layers,
  Hammer,
  Eye,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CameraViewMode, GameHudSnapshot } from '../game/types';
import type { FloatingCue, TouchStickOverlay } from '../three/SmashWorld';
import { CreditFooter } from './CreditFooter';

interface GameHudProps {
  hud: GameHudSnapshot;
  viewMode: CameraViewMode;
  videoModeLabel: string;
  isTouchMode: boolean;
  touchStick: TouchStickOverlay | null;
  musicMuted: boolean;
  sfxMuted: boolean;
  floatingCues: FloatingCue[];
  banner: { kind: 'levelup' | 'unlock'; title: string; subtitle: string } | null;
  saveIndicator: boolean;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onToggleViewMode: () => void;
  onAdjustZoom: (delta: number) => void;
  onMobileYawHold: (dir: -1 | 0 | 1) => void;
  onOpenMap: () => void;
  onOpenStats: () => void;
  onPause: () => void;
  onDashClick: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  viewMode,
  videoModeLabel,
  isTouchMode,
  touchStick,
  musicMuted,
  sfxMuted,
  floatingCues,
  banner,
  saveIndicator,
  onToggleMusic,
  onToggleSfx,
  onToggleViewMode,
  onAdjustZoom,
  onMobileYawHold,
  onOpenMap,
  onOpenStats,
  onPause,
  onDashClick,
}) => {
  const barStyle = {
    width: `${Math.round(hud.levelProgress * 100)}%`,
    backgroundColor: hud.isWeaponSparkling ? '#f59e0b' : hud.weaponAccentColor,
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Subtle First-Person Crosshair */}
      {viewMode === 'first_person' && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-orange-500/80 bg-white/40 pointer-events-none"
        />
      )}

      {/* Floating Press-and-Drag ("Premi e Sposta") Touch Pad Indicator */}
      {isTouchMode && touchStick?.active && (
        <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-10">
          <div
            className="fixed -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2 border-orange-500/75 bg-white/25 backdrop-blur-[1px] shadow-md"
            style={{ left: `${touchStick.originX}px`, top: `${touchStick.originY}px` }}
          />
          <div
            className="fixed -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-orange-500/90 border-2 border-white shadow-lg"
            style={{ left: `${touchStick.knobX}px`, top: `${touchStick.knobY}px` }}
          />
        </div>
      )}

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
      <div className="flex items-start justify-between p-2.5 sm:p-4 md:p-5 gap-2 sm:gap-3 lg:gap-4">
        {/* Top-Left Power & Current Room Cluster */}
        <div
          className="pointer-events-auto rounded-xl px-3 py-2 sm:px-4 sm:py-3 shadow-sm border border-slate-900/10 min-w-0 flex-1 max-w-[196px] sm:max-w-[330px] lg:flex-none lg:min-w-[245px]"
          style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
        >
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5 sm:gap-2 min-w-0">
              <span
                className="font-display font-extrabold text-lg sm:text-xl text-slate-900 font-mono-num shrink-0"
                data-testid="hud-level"
              >
                Lv. {hud.powerLevel}
              </span>
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-600 truncate">
                {hud.levelTitle}
              </span>
            </div>
            {viewMode !== 'standard' && (
              <span className="text-[10px] sm:text-[11px] font-bold text-orange-700 bg-orange-100 px-1.5 py-0.5 rounded shrink-0">
                {viewMode === 'first_person' ? '1ª P' : 'Alto'}
              </span>
            )}
          </div>

          <div className="mt-1.5 sm:mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={barStyle}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[11px] sm:text-xs text-slate-600 font-medium gap-1.5">
            <span className="truncate" data-testid="hud-zone">
              {hud.currentRoomName}
            </span>
            <span className="font-mono-num whitespace-nowrap shrink-0">
              {hud.xpToNext !== null
                ? `${hud.xpToNext} XP`
                : 'Infinito'}
            </span>
          </div>

          <div
            className="mt-1.5 sm:mt-2 pt-1.5 sm:pt-2 border-t border-slate-900/10 flex items-center justify-between gap-1.5 text-[11px] sm:text-xs"
            data-testid="hud-weapon"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-sm shrink-0 border border-slate-900/15"
                style={{ backgroundColor: hud.weaponAccentColor }}
              />
              <Hammer className="w-3.5 h-3.5 text-slate-700 shrink-0" />
              <span className="font-bold text-slate-900 truncate">
                {hud.weaponName}
              </span>
            </div>
            <span
              className={`hidden md:inline text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                hud.isWeaponSparkling
                  ? 'text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded'
                  : 'text-slate-500'
              }`}
            >
              {hud.isWeaponSparkling ? '★ ' : ''}Arma Lv.{Math.min(40, hud.powerLevel)}
            </span>
          </div>

          <div
            data-testid="video-mode-label"
            className="mt-1 pt-1 border-t border-slate-900/5 text-[10px] font-medium text-slate-500 truncate"
          >
            Video: <span className="font-semibold text-slate-700">{videoModeLabel}</span>
          </div>
        </div>

        {/* Top-Right Utility Controls & Clickable Destroyed Counter Badge */}
        <div className="min-w-0 flex flex-col items-end gap-1.5 sm:gap-2 max-w-[164px] sm:max-w-none pointer-events-auto shrink-0 lg:flex-row lg:items-center">
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-1.5 sm:gap-2">

          <button
            type="button"
            tabIndex={-1}
            data-testid="destroyed-counter-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenStats();
            }}
            aria-label={`Totale elementi distrutti: ${hud.destroyedCount}. Apri riepilogo dettagliato`}
            title="Apri dettaglio elementi distrutti per livello e tipologia"
            className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl flex items-center gap-1.5 sm:gap-2 border border-orange-300/80 text-slate-900 hover:bg-white transition-colors shadow-sm cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(255, 250, 242, 0.96)' }}
          >
            <Layers className="w-4 h-4 text-orange-600 shrink-0" />
            <span className="font-display font-extrabold text-sm text-orange-700 font-mono-num">
              {hud.destroyedCount}
            </span>
            <span className="text-[11px] sm:text-xs font-semibold text-slate-700">distrutti</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="view-toggle-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleViewMode();
            }}
            aria-label={
              viewMode === 'standard'
                ? 'Passa a visuale Prima Persona [-]'
                : viewMode === 'first_person'
                  ? "Passa a visuale Dall'Alto [-]"
                  : 'Passa a visuale Terza Persona [-]'
            }
            title="Cambia visuale: 3ª Persona → 1ª Persona → Dall'Alto (-)"
            className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl flex items-center gap-1.5 border border-slate-900/10 text-slate-800 hover:bg-white transition-colors shadow-sm cursor-pointer font-semibold text-[11px] sm:text-xs whitespace-nowrap"
            style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
          >
            <Eye className="w-4 h-4 text-orange-600" />
            <span>
              {viewMode === 'first_person'
                ? '1ª Persona'
                : viewMode === 'top_down'
                  ? "Dall'Alto"
                  : '3ª Persona'}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMap();
            }}
            aria-label="Mappa [G]"
            title="Mappa zone esplorate (G)"
            className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl flex items-center gap-1.5 sm:gap-2 border border-slate-900/10 text-slate-800 hover:bg-white transition-colors shadow-sm cursor-pointer font-semibold text-[11px] sm:text-xs whitespace-nowrap"
            style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
          >
            <MapIcon className="w-4 h-4 text-orange-600" />
            <span>Mappa</span>
          </button>
          </div>

          <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
          {saveIndicator && (
            <span
              className="text-xs font-semibold text-slate-700 px-2.5 py-1.5 rounded-lg border border-slate-900/10 shrink-0"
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
              onToggleMusic();
            }}
            aria-label={musicMuted ? 'Attiva musica [M]' : 'Disattiva musica [M]'}
            title={musicMuted ? 'Attiva musica (M)' : 'Disattiva musica (M)'}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border border-slate-900/10 text-slate-800 hover:bg-white transition-colors shadow-sm cursor-pointer"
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
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border border-slate-900/10 text-slate-800 hover:bg-white transition-colors shadow-sm cursor-pointer"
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
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border border-slate-900/10 text-slate-800 hover:bg-white transition-colors shadow-sm cursor-pointer"
            style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
          >
            <Pause className="w-4 h-4" />
          </button>
          </div>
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

      {/* Bottom Compact Exploration Counter, Mobile Touch Cluster & Controls Hint */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 w-full max-w-4xl px-3 pointer-events-none">
        {isTouchMode && (
          <div
            data-testid="mobile-touch-controls"
            className="flex items-center justify-between w-full gap-2 pointer-events-auto mb-1"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Ruota visuale a sinistra"
                onPointerDown={() => onMobileYawHold(1)}
                onPointerUp={() => onMobileYawHold(0)}
                onPointerLeave={() => onMobileYawHold(0)}
                onPointerCancel={() => onMobileYawHold(0)}
                className="w-11 h-11 rounded-xl flex items-center justify-center border border-slate-900/15 text-slate-800 shadow-sm active:scale-95"
                style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Ruota visuale a destra"
                onPointerDown={() => onMobileYawHold(-1)}
                onPointerUp={() => onMobileYawHold(0)}
                onPointerLeave={() => onMobileYawHold(0)}
                onPointerCancel={() => onMobileYawHold(0)}
                className="w-11 h-11 rounded-xl flex items-center justify-center border border-slate-900/15 text-slate-800 shadow-sm active:scale-95"
                style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Avvicina zoom"
                onClick={() => onAdjustZoom(-0.22)}
                className="w-11 h-11 rounded-xl flex items-center justify-center border border-slate-900/15 text-slate-800 shadow-sm active:scale-95"
                style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Allontana zoom"
                onClick={() => onAdjustZoom(0.22)}
                className="w-11 h-11 rounded-xl flex items-center justify-center border border-slate-900/15 text-slate-800 shadow-sm active:scale-95"
                style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
              >
                <ZoomOut className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              tabIndex={-1}
              data-testid="mobile-attack-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onDashClick();
              }}
              className="px-5 py-3 rounded-xl bg-orange-600 text-white font-display font-bold text-sm shadow-md active:scale-95 whitespace-nowrap"
            >
              Scatta &amp; Distruggi
            </button>
          </div>
        )}

        <div
          className="hidden sm:flex items-center gap-2 px-4 py-1.5 rounded-xl border border-slate-900/10 text-xs text-slate-700 shadow-sm font-mono-num"
          style={{ backgroundColor: 'rgba(255, 252, 247, 0.9)' }}
        >
          <span className="font-semibold text-orange-700">{hud.visitedRoomsCount}</span>
          <span>zone esplorate</span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span>{hud.currentRoomSubtitle}</span>
        </div>

        <div
          className="px-3 py-1 rounded-lg border border-slate-900/10 text-[11px] font-medium text-slate-700 text-center leading-snug shadow-sm"
          style={{ backgroundColor: 'rgba(255, 252, 247, 0.86)' }}
          data-testid="controls-legend"
        >
          {isTouchMode
            ? 'Premi e sposta sullo schermo per muovere · 2° dito o ⟲/⟳ Ruota Vista · Tocca o Scatta per distruggere'
            : viewMode === 'first_person'
              ? "W / S o ↑ / ↓ Avanti / Indietro · A / D o ← / → Ruota · Q / E Lato · , / . Zoom · - Dall'Alto · Spazio / Click Attacca · G Mappa · Esc Pausa"
              : viewMode === 'top_down'
                ? 'W / S o ↑ / ↓ Avanti / Indietro · A / D o ← / → Ruota · Q / E Lato · , / . Zoom · - 3ª Persona · Spazio / Click Scatta · G Mappa · Esc Pausa'
                : 'W / S o ↑ / ↓ Avanti / Indietro · A / D o ← / → Ruota · Q / E Lato · , / . Zoom · - Cambia Vista · Spazio / Click Scatta · G Mappa · Esc Pausa'}
        </div>
        <CreditFooter className="pointer-events-auto justify-center px-2.5 py-0.5 rounded-md border border-slate-900/10 bg-[#fffcf7]/85 shadow-sm" />
      </div>
    </div>
  );
};
