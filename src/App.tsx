import { useEffect, useRef } from 'react';
import { StageScene } from './three/stageScene';
import { useGameStore } from './game/store';
import { GameplayHud } from './components/GameplayHud';
import { VfxOverlay } from './components/VfxOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import { ResultsScreen } from './components/ResultsScreen';
import { PauseModal } from './components/PauseModal';
import { LevelsModal } from './components/LevelsModal';
import { soundEngine } from './audio/sfx';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<StageScene | null>(null);
  const flashActive = useGameStore((s) => s.flashActive);

  // Mount WebGL StageScene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const stage = new StageScene(mount);
    stageRef.current = stage;

    const store = useGameStore.getState();
    store.setStageBridge({
      onLoadWord: (word, instant) => stage.loadWord(word, instant),
      onHighlightTarget: (keyChar, letterIndex) =>
        stage.highlightTarget(keyChar, letterIndex),
      onHitLetter: (letterIndex, keyChar, combo, isWordComplete) =>
        stage.hitLetter(letterIndex, keyChar, combo, isWordComplete),
      onBombBurst: (combo) => stage.triggerBombBurst(combo),
      onCleanSlice: () => stage.triggerCleanSlice(),
      onSentenceClear: () => stage.triggerSentenceClear(),
      onSpaceAdvance: (combo) => stage.spaceAdvance(combo),
      onWrongKey: (keyChar) => stage.wrongKey(keyChar),
      onSetKeyCodePressed: (code, pressed) =>
        stage.setKeyCodePressed(code, pressed),
      onReleaseAllKeys: () => stage.releaseAllKeys(),
      onClearWord: () => stage.clearWord(),
      onLevelCompleteCelebration: (failed) =>
        stage.celebrateLevelComplete(Boolean(failed)),
      onSetWorldTheme: (theme) => stage.setWorldTheme(theme),
      onSetShowKeyboard: (show) => stage.setShowKeyboard(show),
      onSetShowcaseMode: (active) => stage.setShowcaseMode(active),
      onSetHomeHeroSubmenu: (isSubmenu) => stage.setHomeHeroSubmenu(isSubmenu),
      onSetWordVisible: (visible) => stage.setWordVisible(visible),
      onSetParticlesEnabled: (enabled) => stage.setParticlesEnabled(enabled),
      onSetScreenShakeEnabled: (enabled) => stage.setScreenShakeEnabled(enabled),
      onSetGraphicsQuality: (quality) => stage.setGraphicsQuality(quality),
    });

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      useGameStore.getState().startGame(0, { skipCountdown: true });
    } else {
      document.body.dataset.state = useGameStore.getState().gameState;
    }

    stage.startLoop();

    return () => {
      useGameStore.getState().setStageBridge(null);
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => {
    stageRef.current?.setFlashActive(flashActive);
  }, [flashActive]);

  // Global keyboard input pipeline (keydown + keyup + focus-loss release)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.repeat) return;
      if (isEditableElement(e.target)) return;

      const state = useGameStore.getState();

      if (state.showLevelsModal) {
        if (e.key === 'Escape') {
          e.preventDefault();
          state.closeLevelsModal();
        }
        return;
      }

      if (state.gameState === 'title') {
        if (e.key === 'Escape' && state.menuScreen !== 'home') {
          e.preventDefault();
          state.setMenuScreen('home');
          return;
        }
        if (e.key === 'Enter' || (e.key === ' ' && state.menuScreen === 'home')) {
          e.preventDefault();
          if (state.menuScreen === 'home' || state.menuScreen === 'mode') {
            state.startGame(state.levelIndex, { skipCountdown: true });
          } else {
            state.setMenuScreen('home');
          }
        }
        return;
      }

      if (state.gameState === 'countdown') {
        if (e.key === 'Escape') {
          e.preventDefault();
          state.returnToTitle();
        }
        return;
      }

      if (state.gameState === 'playing') {
        if (e.key === 'Escape') {
          e.preventDefault();
          state.pauseGame();
          return;
        }
        if (e.code) {
          state.setPhysicalKeyState(e.code, true);
        }
        if (e.key === ' ' || /^[a-zA-Z0-9]$/.test(e.key)) {
          e.preventDefault();
          state.handleKeyInput(e.key, e.code);
        }
        return;
      }

      if (state.gameState === 'paused') {
        if (e.key === 'Escape') {
          e.preventDefault();
          state.resumeGame();
        }
        return;
      }

      if (state.gameState === 'gameover') {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (state.resultsSnapshot?.failed) {
            state.restartLevel();
          } else {
            state.nextLevel();
          }
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          state.returnToTitle();
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          state.restartLevel();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const state = useGameStore.getState();
      if (e.code) {
        state.setPhysicalKeyState(e.code, false);
      }
      if (
        state.gameState === 'playing' &&
        (e.key === ' ' || /^[a-zA-Z0-9]$/.test(e.key))
      ) {
        soundEngine.playKeyRelease();
      }
    };

    const onFocusLoss = () => {
      useGameStore.getState().clearPressedKeys();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        useGameStore.getState().clearPressedKeys();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onFocusLoss);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onFocusLoss);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = useGameStore.getState();
    if (state.gameState !== 'playing' || state.showLevelsModal) return;
    const pickedChar = stageRef.current?.pickKeyAtClientPos(e.clientX, e.clientY);
    if (pickedChar) {
      state.handleKeyInput(pickedChar);
    }
  };

  return (
    <main className="relative w-full h-full overflow-hidden">
      <div
        ref={canvasMountRef}
        onPointerDown={handleCanvasPointerDown}
        className="fixed inset-0 z-0"
        aria-label="3D Typing Stage"
      />

      <VfxOverlay />
      <GameplayHud />
      <TitleOverlay />
      <ResultsScreen />
      <PauseModal />
      <LevelsModal />
    </main>
  );
}
