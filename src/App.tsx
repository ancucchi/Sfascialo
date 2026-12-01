import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CozyAudioEngine } from './audio/cozyAudio';
import { GameHud } from './components/GameHud';
import { MapModal } from './components/MapModal';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { generateWorldSeed } from './game/prng';
import {
  SAVE_STORAGE_KEY,
  buildHudSnapshot,
  createInitialSaveState,
  parseSaveState,
  serializeSaveState,
} from './game/rules';
import type { GameHudSnapshot, MapRoomSummary, SaveState } from './game/types';
import { createInitialWorldGraph, type WorldGraph } from './game/worldGen';
import { SmashWorld, type FloatingCue, type GameMode } from './three/SmashWorld';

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
  const [mapOpen, setMapOpen] = useState(false);
  const [mapRooms, setMapRooms] = useState<MapRoomSummary[]>([]);
  const [playerPosSnapshot, setPlayerPosSnapshot] = useState<{ x: number; z: number }>(() => {
    const st = initialSaved ?? createInitialSaveState(1);
    return { x: st.playerPos.x, z: st.playerPos.z };
  });

  const [hasSave, setHasSave] = useState<boolean>(
    Boolean(initialSaved && (initialSaved.destroyedIds.length > 0 || initialSaved.xp > 0)),
  );
  const [hud, setHud] = useState<GameHudSnapshot>(() => {
    const st = initialSaved ?? createInitialSaveState(1);
    const g = createInitialWorldGraph(st.worldSeed, 20);
    return buildHudSnapshot(st, g);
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

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<SmashWorld | null>(null);
  const audioRef = useRef<CozyAudioEngine | null>(null);
  const modeRef = useRef<GameMode>(mode);
  const mapOpenRef = useRef<boolean>(mapOpen);
  const bannerTimerRef = useRef<number | null>(null);
  const saveToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    modeRef.current = mode;
    mapOpenRef.current = mapOpen;
    document.body.dataset.state = mode;
    // Pause movement while MapModal is open
    worldRef.current?.setMode(mapOpen && mode === 'playing' ? 'paused' : mode);
  }, [mode, mapOpen]);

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
      writeSavedState(nextState);
      setHasSave(nextState.destroyedIds.length > 0 || nextState.xp > 0);
      setHud(buildHudSnapshot(nextState, graph));
      if (reason === 'levelup' || reason === 'unlock' || reason === 'explore') {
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
    });
    worldRef.current = world;
    world.setMode(modeRef.current);
    setHud(buildHudSnapshot(startState, world.getWorldGraph()));

    const handleBeforeUnload = () => {
      if (worldRef.current) {
        writeSavedState(worldRef.current.getSaveState());
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (worldRef.current) {
        writeSavedState(worldRef.current.getSaveState());
      }
      world.dispose();
      audio.dispose();
      worldRef.current = null;
      audioRef.current = null;
    };
  }, [initialSaved]);

  const handleToggleMusic = useCallback(() => {
    setMusicMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next, sfxMuted);
      if (worldRef.current) {
        const st = worldRef.current.getSaveState();
        st.musicMuted = next;
        worldRef.current.loadState(st);
        writeSavedState(st);
      }
      return next;
    });
  }, [sfxMuted]);

  const handleToggleSfx = useCallback(() => {
    setSfxMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(musicMuted, next);
      if (worldRef.current) {
        const st = worldRef.current.getSaveState();
        st.sfxMuted = next;
        worldRef.current.loadState(st);
        writeSavedState(st);
      }
      return next;
    });
  }, [musicMuted]);

  const handleOpenMap = useCallback(() => {
    if (!worldRef.current) return;
    const st = worldRef.current.getSaveState();
    setMapRooms(worldRef.current.getMapRooms());
    setPlayerPosSnapshot({ x: st.playerPos.x, z: st.playerPos.z });
    setMapOpen(true);
  }, []);

  const handleCloseMap = useCallback(() => {
    setMapOpen(false);
  }, []);

  const handleContinue = useCallback(() => {
    const saved = readSavedState();
    if (saved && worldRef.current) {
      worldRef.current.loadState(saved);
      setHud(buildHudSnapshot(saved, worldRef.current.getWorldGraph()));
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMapOpen(false);
    setMode('playing');
  }, []);

  const handleNewGame = useCallback(() => {
    const fresh = createInitialSaveState(generateWorldSeed());
    fresh.musicMuted = musicMuted;
    fresh.sfxMuted = sfxMuted;
    writeSavedState(fresh);
    if (worldRef.current) {
      worldRef.current.loadState(fresh);
      setHud(buildHudSnapshot(fresh, worldRef.current.getWorldGraph()));
    }
    setHasSave(false);
    setBanner(null);
    setMapOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMode('playing');
  }, [musicMuted, sfxMuted]);

  const handlePause = useCallback(() => {
    setMapOpen(false);
    if (worldRef.current) {
      writeSavedState(worldRef.current.getSaveState());
    }
    setMode('paused');
  }, []);

  const handleResume = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMode('playing');
  }, []);

  const handleBackToTitle = useCallback(() => {
    setMapOpen(false);
    if (worldRef.current) {
      const st = worldRef.current.getSaveState();
      writeSavedState(st);
      setHasSave(st.destroyedIds.length > 0 || st.xp > 0);
      setHud(buildHudSnapshot(st, worldRef.current.getWorldGraph()));
    }
    setMode('title');
  }, []);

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
      } else if (e.code === 'KeyM' && modeRef.current === 'playing' && !mapOpenRef.current) {
        e.preventDefault();
        handleToggleMusic();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCloseMap, handleOpenMap, handlePause, handleResume, handleToggleMusic]);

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
          onContinue={handleContinue}
          onNewGame={handleNewGame}
        />
      )}

      {mode !== 'title' && (
        <GameHud
          hud={hud}
          musicMuted={musicMuted}
          sfxMuted={sfxMuted}
          floatingCues={floatingCues}
          banner={banner}
          saveIndicator={saveIndicator}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          onOpenMap={handleOpenMap}
          onPause={handlePause}
          onDashClick={() => worldRef.current?.triggerDashSmash()}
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
