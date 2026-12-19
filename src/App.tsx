import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CozyAudioEngine } from './audio/cozyAudio';
import { DestroyedStatsModal } from './components/DestroyedStatsModal';
import { GameHud } from './components/GameHud';
import { MapModal } from './components/MapModal';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { generateWorldSeed } from './game/prng';
import {
  SAVE_STORAGE_KEY,
  buildDestroyedBreakdown,
  buildHudSnapshot,
  createInitialSaveState,
  detectTouchMobileEnvironment,
  ensureSafePlayerPosition,
  parseSaveState,
  serializeSaveState,
} from './game/rules';
import type {
  CameraViewMode,
  DestroyedBreakdown,
  GameHudSnapshot,
  MapRoomSummary,
  SaveState,
} from './game/types';
import { reconstructWorldGraph, type WorldGraph } from './game/worldGen';
import {
  SmashWorld,
  type FloatingCue,
  type GameMode,
  type TouchStickOverlay,
} from './three/SmashWorld';

function readSavedState(): SaveState | null {
  try {
    return parseSaveState(window.localStorage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return null;
  }
}

function writeSavedState(state: SaveState): void {
  try {
    const withTime: SaveState = { ...state, savedAt: Date.now() };
    window.localStorage.setItem(SAVE_STORAGE_KEY, serializeSaveState(withTime));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export default function App() {
  const initialSaved = useMemo(() => readSavedState(), []);
  const autostart = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  }, []);

  const [mode, setMode] = useState<GameMode>(autostart ? 'playing' : 'title');
  const [viewMode, setViewMode] = useState<CameraViewMode>('standard');
  const [mapOpen, setMapOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [mapRooms, setMapRooms] = useState<MapRoomSummary[]>([]);
  const [breakdown, setBreakdown] = useState<DestroyedBreakdown>({
    total: 0,
    propsTotal: 0,
    npcsTotal: 0,
    wallsTotal: 0,
    propsByLevel: [],
    propsByType: [],
    npcsByLevel: [],
    wallsByTypeLevel: [],
  });
  const [playerPosSnapshot, setPlayerPosSnapshot] = useState<{ x: number; z: number }>(() => {
    const st = initialSaved ?? createInitialSaveState(1);
    return { x: st.playerPos.x, z: st.playerPos.z };
  });

  const [hasSave, setHasSave] = useState<boolean>(
    Boolean(
      initialSaved &&
        (initialSaved.destroyedIds.length > 0 ||
          initialSaved.destroyedWallIds.length > 0 ||
          initialSaved.destroyedNpcIds.length > 0 ||
          initialSaved.xp > 0),
    ),
  );
  const [hud, setHud] = useState<GameHudSnapshot>(() => {
    const st = initialSaved ?? createInitialSaveState(1);
    const g = reconstructWorldGraph(st.worldSeed, st.visitedRoomIndices, st.unlockedRoomIndices, 20);
    const safePos = ensureSafePlayerPosition(g, st);
    return buildHudSnapshot({ ...st, playerPos: safePos }, g);
  });
  const [musicMuted, setMusicMuted] = useState<boolean>(
    initialSaved?.musicMuted ?? false,
  );
  const [sfxMuted, setSfxMuted] = useState<boolean>(
    initialSaved?.sfxMuted ?? false,
  );
  const [floatingCues, setFloatingCues] = useState<FloatingCue[]>([]);
  const [banner, setBanner] = useState<{
    kind: 'levelup' | 'unlock';
    title: string;
    subtitle: string;
  } | null>(null);
  const [saveIndicator, setSaveIndicator] = useState(false);
  const [isTouchMode, setIsTouchMode] = useState<boolean>(() =>
    detectTouchMobileEnvironment({
      hasCoarsePointer: Boolean(window.matchMedia?.('(pointer: coarse)')?.matches),
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      userAgent: navigator.userAgent ?? '',
    }),
  );
  const [touchStick, setTouchStick] = useState<TouchStickOverlay | null>(null);
  const [videoModeLabel, setVideoModeLabel] = useState<string>('WebGL');

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<SmashWorld | null>(null);
  const audioRef = useRef<CozyAudioEngine | null>(null);
  const modeRef = useRef<GameMode>(mode);
  const mapOpenRef = useRef<boolean>(mapOpen);
  const statsOpenRef = useRef<boolean>(statsOpen);
  const bannerTimerRef = useRef<number | null>(null);
  const saveToastTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<SaveState | null>(null);
  const saveWriteTimerRef = useRef<number | null>(null);

  const flushPendingSave = useCallback((immediateState?: SaveState) => {
    if (saveWriteTimerRef.current !== null) {
      clearTimeout(saveWriteTimerRef.current);
      saveWriteTimerRef.current = null;
    }
    const target = immediateState ?? pendingSaveRef.current;
    pendingSaveRef.current = null;
    if (target) {
      writeSavedState(target);
    }
  }, []);

  const scheduleSaveWrite = useCallback((nextState: SaveState, immediate: boolean) => {
    if (immediate) {
      flushPendingSave(nextState);
      return;
    }
    pendingSaveRef.current = nextState;
    if (saveWriteTimerRef.current !== null) return;
    saveWriteTimerRef.current = window.setTimeout(() => {
      saveWriteTimerRef.current = null;
      const toWrite = pendingSaveRef.current;
      pendingSaveRef.current = null;
      if (toWrite) writeSavedState(toWrite);
    }, 450);
  }, [flushPendingSave]);

  useEffect(() => {
    modeRef.current = mode;
    mapOpenRef.current = mapOpen;
    statsOpenRef.current = statsOpen;
    document.body.dataset.state = mode;
    // Pause movement while MapModal or StatsModal is open
    worldRef.current?.setMode((mapOpen || statsOpen) && mode === 'playing' ? 'paused' : mode);
  }, [mode, mapOpen, statsOpen]);

  const flashSaveIndicator = useCallback(() => {
    setSaveIndicator(true);
    if (saveToastTimerRef.current !== null) {
      clearTimeout(saveToastTimerRef.current);
    }
    saveToastTimerRef.current = window.setTimeout(() => {
      setSaveIndicator(false);
    }, 1400);
  }, []);

  const callbacksRef = useRef({
    onStateChange: (
      nextState: SaveState,
      graph: WorldGraph,
      reason: 'tick' | 'smash' | 'levelup' | 'unlock' | 'explore',
    ) => {
      const important = reason === 'levelup' || reason === 'unlock' || reason === 'explore';
      scheduleSaveWrite(nextState, important);
      setHasSave(
        nextState.destroyedIds.length > 0 ||
          nextState.destroyedWallIds.length > 0 ||
          nextState.destroyedNpcIds.length > 0 ||
          nextState.xp > 0,
      );
      setHud(buildHudSnapshot(nextState, graph));
      if (important) {
        flashSaveIndicator();
      }
    },
    onFloatingCue: (cue: FloatingCue) => {
      setFloatingCues((prev) => [...prev.slice(-8), cue]);
      window.setTimeout(() => {
        setFloatingCues((prev) => prev.filter((item) => item.id !== cue.id));
      }, 950);
    },
    onBannerEvent: (event: {
      kind: 'levelup' | 'unlock';
      title: string;
      subtitle: string;
    }) => {
      setBanner(event);
      if (bannerTimerRef.current !== null) {
        clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = window.setTimeout(() => {
        setBanner(null);
      }, 3600);
    },
    onCameraChange: (nextViewMode: CameraViewMode) => {
      setViewMode(nextViewMode);
    },
    onTouchStickChange: (stick: TouchStickOverlay | null) => {
      setTouchStick(stick);
    },
    onTouchModeChange: (touchActive: boolean) => {
      setIsTouchMode(touchActive);
    },
  });

  // Mount Three.js world once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const audio = new CozyAudioEngine();
    audioRef.current = audio;

    const startState = initialSaved ?? createInitialSaveState(generateWorldSeed());
    audio.setMuted(startState.musicMuted, startState.sfxMuted);

    const world = new SmashWorld(container, startState, audio, {
      onStateChange: (st, graph, reason) =>
        callbacksRef.current.onStateChange(st, graph, reason),
      onFloatingCue: (cue) => callbacksRef.current.onFloatingCue(cue),
      onBannerEvent: (ev) => callbacksRef.current.onBannerEvent(ev),
      onCameraChange: (vm) => callbacksRef.current.onCameraChange(vm),
      onTouchStickChange: (stick) => callbacksRef.current.onTouchStickChange(stick),
      onTouchModeChange: (touchActive) => callbacksRef.current.onTouchModeChange(touchActive),
    });
    setIsTouchMode(world.isTouchModeActive());
    setVideoModeLabel(world.getVideoModeLabel());
    worldRef.current = world;
    world.setMode(modeRef.current);
    setHud(buildHudSnapshot(world.getSaveState(), world.getWorldGraph()));

    // Keep unlock listeners persistent across multiple event types so iPad/iOS Safari unlocks & recovers from interruptions
    const unlockAudioOnInput = () => {
      audioRef.current?.initOnGesture();
    };
    const handleBeforeUnload = () => {
      if (worldRef.current) {
        flushPendingSave(worldRef.current.getSaveState());
      } else {
        flushPendingSave();
      }
    };

    window.addEventListener('touchstart', unlockAudioOnInput, { passive: true });
    window.addEventListener('touchend', unlockAudioOnInput, { passive: true });
    window.addEventListener('pointerdown', unlockAudioOnInput, { passive: true });
    window.addEventListener('click', unlockAudioOnInput, { passive: true });
    window.addEventListener('keydown', unlockAudioOnInput);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('touchstart', unlockAudioOnInput);
      window.removeEventListener('touchend', unlockAudioOnInput);
      window.removeEventListener('pointerdown', unlockAudioOnInput);
      window.removeEventListener('click', unlockAudioOnInput);
      window.removeEventListener('keydown', unlockAudioOnInput);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (worldRef.current) {
        flushPendingSave(worldRef.current.getSaveState());
      } else {
        flushPendingSave();
      }
      world.dispose();
      audio.dispose();
      worldRef.current = null;
      audioRef.current = null;
    };
  }, [initialSaved, flushPendingSave]);

  const handleToggleMusic = useCallback(() => {
    audioRef.current?.initOnGesture();
    setMusicMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next, sfxMuted);
      if (worldRef.current) {
        const st = worldRef.current.getSaveState();
        st.musicMuted = next;
        worldRef.current.loadState(st);
        flushPendingSave(st);
      }
      return next;
    });
  }, [sfxMuted, flushPendingSave]);

  const handleToggleSfx = useCallback(() => {
    audioRef.current?.initOnGesture();
    setSfxMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(musicMuted, next);
      if (worldRef.current) {
        const st = worldRef.current.getSaveState();
        st.sfxMuted = next;
        worldRef.current.loadState(st);
        flushPendingSave(st);
      }
      return next;
    });
  }, [musicMuted, flushPendingSave]);

  const handleOpenMap = useCallback(() => {
    if (!worldRef.current) return;
    const st = worldRef.current.getSaveState();
    setMapRooms(worldRef.current.getMapRooms());
    setPlayerPosSnapshot({ x: st.playerPos.x, z: st.playerPos.z });
    setStatsOpen(false);
    setMapOpen(true);
  }, []);

  const handleCloseMap = useCallback(() => {
    setMapOpen(false);
  }, []);

  const handleOpenStats = useCallback(() => {
    if (!worldRef.current) return;
    const st = worldRef.current.getSaveState();
    const graph = worldRef.current.getWorldGraph();
    setBreakdown(buildDestroyedBreakdown(st, graph));
    setMapOpen(false);
    setStatsOpen(true);
  }, []);

  const handleCloseStats = useCallback(() => {
    setStatsOpen(false);
  }, []);

  const handleContinue = useCallback(() => {
    audioRef.current?.initOnGesture();
    const saved = readSavedState();
    if (saved && worldRef.current) {
      worldRef.current.loadState(saved);
      const sanitized = worldRef.current.getSaveState();
      flushPendingSave(sanitized);
      setHud(buildHudSnapshot(sanitized, worldRef.current.getWorldGraph()));
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMapOpen(false);
    setStatsOpen(false);
    setMode('playing');
  }, [flushPendingSave]);

  const handleNewGame = useCallback(() => {
    audioRef.current?.initOnGesture();
    const fresh = createInitialSaveState(generateWorldSeed());
    fresh.musicMuted = musicMuted;
    fresh.sfxMuted = sfxMuted;
    flushPendingSave(fresh);
    if (worldRef.current) {
      worldRef.current.loadState(fresh);
      setHud(buildHudSnapshot(fresh, worldRef.current.getWorldGraph()));
    }
    setHasSave(false);
    setBanner(null);
    setMapOpen(false);
    setStatsOpen(false);
    setViewMode('standard');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMode('playing');
  }, [musicMuted, sfxMuted, flushPendingSave]);

  const handlePause = useCallback(() => {
    setMapOpen(false);
    setStatsOpen(false);
    if (worldRef.current) {
      flushPendingSave(worldRef.current.getSaveState());
    }
    setMode('paused');
  }, [flushPendingSave]);

  const handleResume = useCallback(() => {
    audioRef.current?.initOnGesture();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMode('playing');
  }, []);

  const handleBackToTitle = useCallback(() => {
    setMapOpen(false);
    setStatsOpen(false);
    if (worldRef.current) {
      const st = worldRef.current.getSaveState();
      flushPendingSave(st);
      setHasSave(
        st.destroyedIds.length > 0 ||
          st.destroyedWallIds.length > 0 ||
          st.destroyedNpcIds.length > 0 ||
          st.xp > 0,
      );
      setHud(buildHudSnapshot(st, worldRef.current.getWorldGraph()));
    }
    setMode('title');
  }, [flushPendingSave]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyG' && modeRef.current === 'playing') {
        e.preventDefault();
        if (mapOpenRef.current) {
          handleCloseMap();
        } else {
          handleOpenMap();
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (statsOpenRef.current) {
          e.preventDefault();
          handleCloseStats();
          return;
        }
        if (mapOpenRef.current) {
          e.preventDefault();
          handleCloseMap();
          return;
        }
        if (modeRef.current === 'playing') {
          e.preventDefault();
          handlePause();
        } else if (modeRef.current === 'paused') {
          e.preventDefault();
          handleResume();
        }
      } else if (
        e.code === 'KeyM' &&
        modeRef.current === 'playing' &&
        !mapOpenRef.current &&
        !statsOpenRef.current
      ) {
        e.preventDefault();
        handleToggleMusic();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCloseMap,
    handleCloseStats,
    handleOpenMap,
    handlePause,
    handleResume,
    handleToggleMusic,
  ]);

  return (
    <main className="relative w-full h-full overflow-hidden">
      <div
        ref={canvasMountRef}
        data-testid="game-canvas"
        className="fixed inset-0 w-full h-full"
      />

      {mode === 'title' && (
        <TitleScreen
          hasSave={hasSave}
          savedSnapshot={hasSave ? hud : null}
          videoModeLabel={videoModeLabel}
          onContinue={handleContinue}
          onNewGame={handleNewGame}
        />
      )}

      {mode !== 'title' && (
        <GameHud
          hud={hud}
          viewMode={viewMode}
          videoModeLabel={videoModeLabel}
          isTouchMode={isTouchMode}
          touchStick={touchStick}
          musicMuted={musicMuted}
          sfxMuted={sfxMuted}
          floatingCues={floatingCues}
          banner={banner}
          saveIndicator={saveIndicator}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          onToggleViewMode={() => worldRef.current?.toggleViewMode()}
          onAdjustZoom={(delta) => worldRef.current?.adjustZoom(delta)}
          onMobileYawHold={(dir) => worldRef.current?.setMobileYawHold(dir)}
          onOpenMap={handleOpenMap}
          onOpenStats={handleOpenStats}
          onPause={handlePause}
          onDashClick={() => {
            audioRef.current?.initOnGesture();
            worldRef.current?.triggerDashSmash();
          }}
        />
      )}

      {mapOpen && mode === 'playing' && (
        <MapModal
          rooms={mapRooms}
          currentRoomIndex={hud.currentRoomIndex}
          playerPos={playerPosSnapshot}
          onClose={handleCloseMap}
        />
      )}

      {statsOpen && mode === 'playing' && (
        <DestroyedStatsModal
          breakdown={breakdown}
          onClose={handleCloseStats}
        />
      )}

      {mode === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={handleResume}
          onRestart={handleNewGame}
          onBackToTitle={handleBackToTitle}
        />
      )}
    </main>
  );
}
