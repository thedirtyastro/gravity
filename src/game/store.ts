import { create } from 'zustand';
import {
  Difficulty,
  GameMode,
  getLevelByIndex,
  getSequenceForRun,
  LEVELS,
  shuffleSequence,
} from './levels';
import {
  calculateAccuracy,
  calculateLetterPoints,
  calculateWordBonus,
  calculateWpm,
  CalloutLabel,
  charToKeyCode,
  computeRunResults,
  getHitEffectFlags,
  MistakeEvent,
  RunResults,
  selectCallout,
  shouldTriggerFlashFrame,
  updateDangerLevel,
} from './rules';
import { WorldTheme } from '../three/worldThemes';
import { GraphicsQuality } from '../three/stageScene';
import { soundEngine } from '../audio/sfx';

export type GameState = 'title' | 'countdown' | 'playing' | 'paused' | 'gameover';

export interface ScorePopup {
  id: number;
  points: number;
  x: number;
  y: number;
  createdAt: number;
}

export interface CalloutEvent {
  id: number;
  label: CalloutLabel;
  x: number;
  y: number;
  tiltDeg: number;
  isDanger?: boolean;
  createdAt: number;
}

export interface ImpactBurstEvent {
  id: number;
  letter: string;
  x: number;
  y: number;
  isWordComplete: boolean;
  createdAt: number;
}

export interface BombBurstEvent {
  id: number;
  x: number;
  y: number;
  combo: number;
  createdAt: number;
}

export interface SliceEffectEvent {
  id: number;
  angleDeg: number;
  createdAt: number;
}

export interface SentenceTransitionState {
  completedNum: number;
  nextNum: number;
  total: number;
  nextSentence: string;
}

export interface BestRecord {
  score: number;
  wpm: number;
}

export type MenuScreen = 'home' | 'mode' | 'settings' | 'howto';

export interface StageBridge {
  onLoadWord: (word: string, instant?: boolean) => void;
  onHighlightTarget: (keyChar: string, letterIndex: number) => void;
  onHitLetter: (
    letterIndex: number,
    keyChar: string,
    combo: number,
    isWordComplete: boolean,
  ) => { screenX: number; screenY: number } | null;
  onBombBurst: (combo: number) => void;
  onCleanSlice: () => void;
  onSentenceClear: () => void;
  onSpaceAdvance: (combo: number) => void;
  onWrongKey: (keyChar: string) => void;
  onSetKeyCodePressed: (code: string, pressed: boolean) => void;
  onReleaseAllKeys: () => void;
  onClearWord: () => void;
  onLevelCompleteCelebration: (failed?: boolean) => void;
  onSetWorldTheme: (theme: WorldTheme) => void;
  onSetShowKeyboard: (show: boolean) => void;
  onSetShowcaseMode: (active: boolean) => void;
  onSetHomeHeroSubmenu: (isSubmenu: boolean) => void;
  onSetWordVisible: (visible: boolean) => void;
  onSetParticlesEnabled: (enabled: boolean) => void;
  onSetScreenShakeEnabled: (enabled: boolean) => void;
  onSetGraphicsQuality: (quality: GraphicsQuality) => void;
}

const STORAGE_KEY = 'gravity_bests_v2';

function loadBestRecords(): Record<string, BestRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, BestRecord>) : {};
  } catch {
    return {};
  }
}

function saveBestRecords(records: Record<string, BestRecord>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore storage errors
  }
}

interface GameStoreState {
  gameState: GameState;
  menuScreen: MenuScreen;
  showLevelsModal: boolean;
  gameMode: GameMode;
  difficulty: Difficulty;
  worldTheme: WorldTheme;
  showKeyboard: boolean;
  minimalHud: boolean;
  particlesEnabled: boolean;
  screenShakeEnabled: boolean;
  graphicsQuality: GraphicsQuality;
  sfxVolume: number;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  levelIndex: number;
  activeSequence: string[];
  lastRunTailItem: string;
  sequenceIndex: number;
  sentenceWordIndex: number;
  typedIndex: number;
  awaitingSpace: boolean;
  currentWord: string;
  requiredChar: string;
  requiredKeyCode: string;
  pressedKeyCodes: string[];
  countdownValue: 3 | 2 | 1 | 0;
  wordClearedPulse: boolean;
  sentenceTransition: SentenceTransitionState | null;
  score: number;
  combo: number;
  maxCombo: number;
  liveWpm: number;
  liveAccuracy: number;
  danger: number;
  peakDanger: number;
  dangerFlash: boolean;
  totalKeystrokes: number;
  correctKeystrokes: number;
  wrongKeys: Record<string, number>;
  mistakeLog: MistakeEvent[];
  hitChars: string[];
  solidWords: string[];
  currentWordHadError: boolean;
  lastKeyAtMs: number | null;
  startTimeMs: number | null;
  pausedAtMs: number | null;
  totalPausedMs: number;
  lastPressedKey: string;
  muted: boolean;
  bestRecords: Record<string, BestRecord>;
  resultsSnapshot: RunResults | null;
  popups: ScorePopup[];
  callouts: CalloutEvent[];
  impactBursts: ImpactBurstEvent[];
  bombBursts: BombBurstEvent[];
  sliceEffects: SliceEffectEvent[];
  flashActive: boolean;

  setStageBridge: (bridge: StageBridge | null) => void;
  setMenuScreen: (screen: MenuScreen) => void;
  setGameMode: (mode: GameMode) => void;
  setDifficulty: (diff: Difficulty) => void;
  setWorldTheme: (theme: WorldTheme) => void;
  toggleKeyboard: () => void;
  toggleMinimalHud: () => void;
  toggleParticles: () => void;
  toggleScreenShake: () => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  setSfxVolume: (vol: number) => void;
  toggleSfx: () => void;
  toggleMusic: () => void;
  setLevelIndex: (idx: number) => void;
  startGame: (levelIdx?: number, options?: { skipCountdown?: boolean }) => void;
  returnToTitle: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  restartLevel: () => void;
  nextLevel: () => void;
  openLevelsModal: () => void;
  closeLevelsModal: () => void;
  toggleMute: () => void;
  setPhysicalKeyState: (code: string, pressed: boolean) => void;
  clearPressedKeys: () => void;
  handleKeyInput: (rawKey: string, code?: string) => void;
  pruneExpiredVfx: (nowMs: number) => void;
}

let nextVfxId = 1;
let stageBridge: StageBridge | null = null;
let flashTimeoutId: number | null = null;
let dangerFlashTimeoutId: number | null = null;
let countdownTimeoutId: number | null = null;
let wordClearTimeoutId: number | null = null;
let sentenceTransitionTimeoutId: number | null = null;
let nextWordTimeoutId: number | null = null;

function clearScheduledTimers() {
  if (flashTimeoutId !== null) {
    window.clearTimeout(flashTimeoutId);
    flashTimeoutId = null;
  }
  if (dangerFlashTimeoutId !== null) {
    window.clearTimeout(dangerFlashTimeoutId);
    dangerFlashTimeoutId = null;
  }
  if (countdownTimeoutId !== null) {
    window.clearTimeout(countdownTimeoutId);
    countdownTimeoutId = null;
  }
  if (wordClearTimeoutId !== null) {
    window.clearTimeout(wordClearTimeoutId);
    wordClearTimeoutId = null;
  }
  if (sentenceTransitionTimeoutId !== null) {
    window.clearTimeout(sentenceTransitionTimeoutId);
    sentenceTransitionTimeoutId = null;
  }
  if (nextWordTimeoutId !== null) {
    window.clearTimeout(nextWordTimeoutId);
    nextWordTimeoutId = null;
  }
}

function syncBodyState(state: GameState) {
  if (typeof document !== 'undefined') {
    document.body.dataset.state = state;
  }
}

function getActiveWordFromSequence(
  sequence: string[],
  mode: GameMode,
  sequenceIndex: number,
  sentenceWordIndex: number,
): { word: string; wordsInCurrentItem: string[]; totalItems: number } {
  const item = sequence[sequenceIndex] ?? sequence[0] ?? 'TYPE';
  if (mode === 'sentences') {
    const words = item.split(' ').filter(Boolean);
    return {
      word: words[sentenceWordIndex] ?? words[0] ?? 'TYPE',
      wordsInCurrentItem: words,
      totalItems: sequence.length,
    };
  }
  return {
    word: item,
    wordsInCurrentItem: [item],
    totalItems: sequence.length,
  };
}

function computeRequiredPair(
  word: string,
  typedIndex: number,
  awaitingSpace: boolean,
): { requiredChar: string; requiredKeyCode: string } {
  if (awaitingSpace) {
    return { requiredChar: ' ', requiredKeyCode: 'Space' };
  }
  const ch = word[typedIndex] ?? '';
  return {
    requiredChar: ch,
    requiredKeyCode: charToKeyCode(ch),
  };
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  gameState: 'title',
  menuScreen: 'home',
  showLevelsModal: false,
  gameMode: 'words',
  difficulty: 'medium',
  worldTheme: 'clean',
  showKeyboard: true,
  minimalHud: false,
  particlesEnabled: true,
  screenShakeEnabled: true,
  graphicsQuality: 'high',
  sfxVolume: 0.8,
  sfxEnabled: true,
  musicEnabled: false,
  levelIndex: 0,
  activeSequence: getSequenceForRun(0, 'words', 'medium'),
  lastRunTailItem: '',
  sequenceIndex: 0,
  sentenceWordIndex: 0,
  typedIndex: 0,
  awaitingSpace: false,
  currentWord: 'GRAVITY',
  requiredChar: '',
  requiredKeyCode: '',
  pressedKeyCodes: [],
  countdownValue: 3,
  wordClearedPulse: false,
  sentenceTransition: null,
  score: 0,
  combo: 0,
  maxCombo: 0,
  liveWpm: 0,
  liveAccuracy: 100,
  danger: 0,
  peakDanger: 0,
  dangerFlash: false,
  totalKeystrokes: 0,
  correctKeystrokes: 0,
  wrongKeys: {},
  mistakeLog: [],
  hitChars: [],
  solidWords: [],
  currentWordHadError: false,
  lastKeyAtMs: null,
  startTimeMs: null,
  pausedAtMs: null,
  totalPausedMs: 0,
  lastPressedKey: '',
  muted: false,
  bestRecords: loadBestRecords(),
  resultsSnapshot: null,
  popups: [],
  callouts: [],
  impactBursts: [],
  bombBursts: [],
  sliceEffects: [],
  flashActive: false,

  setStageBridge: (bridge) => {
    stageBridge = bridge;
    if (bridge) {
      const state = get();
      bridge.onSetWorldTheme(state.worldTheme);
      bridge.onSetShowKeyboard(state.showKeyboard);
      bridge.onSetParticlesEnabled(state.particlesEnabled);
      bridge.onSetScreenShakeEnabled(state.screenShakeEnabled);
      bridge.onSetGraphicsQuality(state.graphicsQuality);
      soundEngine.setVolume(state.sfxVolume);
      soundEngine.setSfxEnabled(state.sfxEnabled);
      soundEngine.setMusicEnabled(state.musicEnabled);

      if (state.gameState === 'gameover') {
        bridge.onSetShowcaseMode(false);
        bridge.onSetWordVisible(false);
        bridge.onClearWord();
      } else if (state.gameState === 'title') {
        bridge.onSetShowcaseMode(true);
        bridge.onSetHomeHeroSubmenu(state.menuScreen !== 'home');
        bridge.onSetWordVisible(false);
        bridge.onClearWord();
        bridge.onHighlightTarget('', -1);
      } else if (state.gameState === 'countdown') {
        bridge.onSetShowcaseMode(false);
        bridge.onSetWordVisible(false);
        bridge.onClearWord();
      } else {
        bridge.onSetShowcaseMode(false);
        bridge.onSetWordVisible(true);
        const { word } = getActiveWordFromSequence(
          state.activeSequence,
          state.gameMode,
          state.sequenceIndex,
          state.sentenceWordIndex,
        );
        bridge.onLoadWord(word, true);
      }
    }
  },

  setMenuScreen: (menuScreen) => {
    set({ menuScreen });
    if (get().gameState === 'title') {
      stageBridge?.onSetHomeHeroSubmenu(menuScreen !== 'home');
      stageBridge?.onSetWordVisible(false);
    }
  },

  setGameMode: (mode) => {
    set({ gameMode: mode });
  },

  setDifficulty: (difficulty) => {
    set({ difficulty });
  },

  setWorldTheme: (worldTheme) => {
    set({ worldTheme });
    stageBridge?.onSetWorldTheme(worldTheme);
  },

  toggleKeyboard: () => {
    const next = !get().showKeyboard;
    set({ showKeyboard: next });
    stageBridge?.onSetShowKeyboard(next);
  },

  toggleMinimalHud: () => {
    set((s) => ({ minimalHud: !s.minimalHud }));
  },

  toggleParticles: () => {
    const next = !get().particlesEnabled;
    set({ particlesEnabled: next });
    stageBridge?.onSetParticlesEnabled(next);
  },

  toggleScreenShake: () => {
    const next = !get().screenShakeEnabled;
    set({ screenShakeEnabled: next });
    stageBridge?.onSetScreenShakeEnabled(next);
  },

  setGraphicsQuality: (graphicsQuality) => {
    set({ graphicsQuality });
    stageBridge?.onSetGraphicsQuality(graphicsQuality);
  },

  setSfxVolume: (vol) => {
    const clamped = Math.max(0, Math.min(1, vol));
    soundEngine.setVolume(clamped);
    set({ sfxVolume: clamped });
  },

  toggleSfx: () => {
    const next = !get().sfxEnabled;
    soundEngine.setSfxEnabled(next);
    set({ sfxEnabled: next });
  },

  toggleMusic: () => {
    const next = !get().musicEnabled;
    soundEngine.setMusicEnabled(next);
    set({ musicEnabled: next });
  },

  setLevelIndex: (idx) => {
    const safeIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    set({ levelIndex: safeIdx });
  },

  startGame: (levelIdx, options) => {
    clearScheduledTimers();
    const state = get();
    const targetIdx =
      typeof levelIdx === 'number'
        ? Math.max(0, Math.min(LEVELS.length - 1, levelIdx))
        : state.levelIndex;

    const rawSeq = getSequenceForRun(targetIdx, state.gameMode, state.difficulty);
    const shuffledSeq = shuffleSequence(rawSeq, state.lastRunTailItem);
    const { word } = getActiveWordFromSequence(shuffledSeq, state.gameMode, 0, 0);
    const skipCountdown = Boolean(options?.skipCountdown);
    const req = computeRequiredPair(word, 0, false);

    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    stageBridge?.onReleaseAllKeys();

    if (skipCountdown) {
      syncBodyState('playing');
      soundEngine.setMusicPlaying(true);
      soundEngine.playLaunchSequence();
      set({
        gameState: 'playing',
        showLevelsModal: false,
        levelIndex: targetIdx,
        activeSequence: shuffledSeq,
        sequenceIndex: 0,
        sentenceWordIndex: 0,
        typedIndex: 0,
        awaitingSpace: false,
        currentWord: word,
        requiredChar: req.requiredChar,
        requiredKeyCode: req.requiredKeyCode,
        pressedKeyCodes: [],
        countdownValue: 0,
        wordClearedPulse: false,
        sentenceTransition: null,
        score: 0,
        combo: 0,
        maxCombo: 0,
        liveWpm: 0,
        liveAccuracy: 100,
        danger: 0,
        peakDanger: 0,
        dangerFlash: false,
        totalKeystrokes: 0,
        correctKeystrokes: 0,
        wrongKeys: {},
        mistakeLog: [],
        hitChars: [],
        solidWords: [],
        currentWordHadError: false,
        lastKeyAtMs: null,
        startTimeMs: null,
        pausedAtMs: null,
        totalPausedMs: 0,
        lastPressedKey: '',
        resultsSnapshot: null,
        popups: [],
        callouts: [],
        impactBursts: [],
        bombBursts: [],
        sliceEffects: [],
        flashActive: false,
      });

      stageBridge?.onSetShowcaseMode(false);
      stageBridge?.onSetWordVisible(true);
      stageBridge?.onSetShowKeyboard(state.showKeyboard);
      stageBridge?.onLoadWord(word, false);
      return;
    }

    syncBodyState('countdown');
    soundEngine.setMusicPlaying(false);
    soundEngine.playCountdownTick(3);

    set({
      gameState: 'countdown',
      showLevelsModal: false,
      levelIndex: targetIdx,
      activeSequence: shuffledSeq,
      sequenceIndex: 0,
      sentenceWordIndex: 0,
      typedIndex: 0,
      awaitingSpace: false,
      currentWord: word,
      requiredChar: '',
      requiredKeyCode: '',
      pressedKeyCodes: [],
      countdownValue: 3,
      wordClearedPulse: false,
      sentenceTransition: null,
      score: 0,
      combo: 0,
      maxCombo: 0,
      liveWpm: 0,
      liveAccuracy: 100,
      danger: 0,
      peakDanger: 0,
      dangerFlash: false,
      totalKeystrokes: 0,
      correctKeystrokes: 0,
      wrongKeys: {},
      mistakeLog: [],
      hitChars: [],
      solidWords: [],
      currentWordHadError: false,
      lastKeyAtMs: null,
      startTimeMs: null,
      pausedAtMs: null,
      totalPausedMs: 0,
      lastPressedKey: '',
      resultsSnapshot: null,
      popups: [],
      callouts: [],
      impactBursts: [],
      bombBursts: [],
      sliceEffects: [],
      flashActive: false,
    });

    stageBridge?.onSetShowcaseMode(false);
    stageBridge?.onSetWordVisible(false);
    stageBridge?.onClearWord();
    stageBridge?.onSetShowKeyboard(state.showKeyboard);

    const stepBeatMs = 420;
    const runBeat = (val: 2 | 1 | 0) => {
      countdownTimeoutId = window.setTimeout(() => {
        if (get().gameState !== 'countdown') return;
        if (val > 0) {
          soundEngine.playCountdownTick(val);
          set({ countdownValue: val });
          runBeat((val - 1) as 1 | 0);
        } else {
          soundEngine.playCountdownTick(0);
          soundEngine.setMusicPlaying(true);
          const cur = get();
          const pair = computeRequiredPair(cur.currentWord, 0, false);
          stageBridge?.onSetWordVisible(true);
          stageBridge?.onLoadWord(cur.currentWord, false);
          syncBodyState('playing');
          set({
            gameState: 'playing',
            countdownValue: 0,
            requiredChar: pair.requiredChar,
            requiredKeyCode: pair.requiredKeyCode,
          });
        }
      }, stepBeatMs);
    };
    runBeat(2);
  },

  returnToTitle: () => {
    clearScheduledTimers();
    soundEngine.setMusicPlaying(false);
    stageBridge?.onReleaseAllKeys();
    syncBodyState('title');
    set({
      gameState: 'title',
      menuScreen: 'home',
      showLevelsModal: false,
      minimalHud: false,
      sequenceIndex: 0,
      sentenceWordIndex: 0,
      typedIndex: 0,
      awaitingSpace: false,
      currentWord: 'GRAVITY',
      requiredChar: '',
      requiredKeyCode: '',
      pressedKeyCodes: [],
      wordClearedPulse: false,
      sentenceTransition: null,
      danger: 0,
      peakDanger: 0,
      dangerFlash: false,
      combo: 0,
      resultsSnapshot: null,
      popups: [],
      callouts: [],
      impactBursts: [],
      bombBursts: [],
      sliceEffects: [],
      flashActive: false,
    });
    stageBridge?.onSetShowcaseMode(true);
    stageBridge?.onSetHomeHeroSubmenu(false);
    stageBridge?.onSetWordVisible(false);
    stageBridge?.onClearWord();
    stageBridge?.onHighlightTarget('', -1);
  },

  pauseGame: () => {
    const { gameState } = get();
    if (gameState !== 'playing') return;
    soundEngine.setMusicPlaying(false);
    stageBridge?.onReleaseAllKeys();
    syncBodyState('paused');
    set({
      gameState: 'paused',
      pausedAtMs: performance.now(),
      pressedKeyCodes: [],
    });
  },

  resumeGame: () => {
    const { gameState, pausedAtMs, totalPausedMs } = get();
    if (gameState !== 'paused') return;
    const extraPause = pausedAtMs ? performance.now() - pausedAtMs : 0;
    syncBodyState('playing');
    soundEngine.setMusicPlaying(true);
    set({
      gameState: 'playing',
      pausedAtMs: null,
      totalPausedMs: totalPausedMs + extraPause,
    });
  },

  restartLevel: () => {
    get().startGame(get().levelIndex);
  },

  nextLevel: () => {
    const { levelIndex } = get();
    const nextIdx = (levelIndex + 1) % LEVELS.length;
    get().startGame(nextIdx);
  },

  openLevelsModal: () => {
    set({ showLevelsModal: true });
  },

  closeLevelsModal: () => {
    set({ showLevelsModal: false });
  },

  toggleMute: () => {
    const next = !get().muted;
    soundEngine.setMuted(next);
    set({ muted: next });
  },

  setPhysicalKeyState: (code, pressed) => {
    if (!code) return;
    stageBridge?.onSetKeyCodePressed(code, pressed);
    set((s) => {
      const has = s.pressedKeyCodes.includes(code);
      if (pressed && !has) {
        return { pressedKeyCodes: [...s.pressedKeyCodes, code] };
      }
      if (!pressed && has) {
        return { pressedKeyCodes: s.pressedKeyCodes.filter((c) => c !== code) };
      }
      return s;
    });
  },

  clearPressedKeys: () => {
    stageBridge?.onReleaseAllKeys();
    if (get().pressedKeyCodes.length > 0) {
      set({ pressedKeyCodes: [] });
    }
  },

  handleKeyInput: (rawKey) => {
    const state = get();
    if (
      state.gameState !== 'playing' ||
      state.showLevelsModal ||
      state.sentenceTransition !== null
    ) {
      return;
    }

    const isSpaceKey = rawKey === ' ' || rawKey === 'SPACE';
    const char = isSpaceKey ? ' ' : rawKey.toUpperCase();
    if (!isSpaceKey && !/^[A-Z0-9]$/.test(char)) return;

    const nowMs = performance.now();
    const startTimeMs = state.startTimeMs ?? nowMs;
    const elapsedLiveMs = Math.max(1500, nowMs - startTimeMs - state.totalPausedMs);
    const reactionMs = state.lastKeyAtMs ? Math.round(nowMs - state.lastKeyAtMs) : 0;
    const level = getLevelByIndex(state.levelIndex);
    const { word, wordsInCurrentItem, totalItems } = getActiveWordFromSequence(
      state.activeSequence,
      state.gameMode,
      state.sequenceIndex,
      state.sentenceWordIndex,
    );

    const finalizeRun = (params: {
      failed: boolean;
      finalScore: number;
      finalCorrect: number;
      finalTotal: number;
      finalMaxCombo: number;
      finalWrongKeys: Record<string, number>;
      finalMistakes: MistakeEvent[];
      finalHitChars: string[];
      finalSolidWords: string[];
      finalPeakDanger: number;
    }) => {
      if (nextWordTimeoutId !== null) {
        window.clearTimeout(nextWordTimeoutId);
        nextWordTimeoutId = null;
      }
      if (wordClearTimeoutId !== null) {
        window.clearTimeout(wordClearTimeoutId);
        wordClearTimeoutId = null;
      }

      soundEngine.setMusicPlaying(false);
      stageBridge?.onReleaseAllKeys();

      const elapsedMs = Math.max(
        1500,
        nowMs - startTimeMs - state.totalPausedMs,
      );
      const snapshot = computeRunResults({
        levelIndex: state.levelIndex,
        levelNumber: level.numberStr,
        levelTitle: level.title,
        mode: state.gameMode,
        difficulty: state.difficulty,
        failed: params.failed,
        targetWpmForThreeStars: level.targetWpmForThreeStars,
        correctKeystrokes: params.finalCorrect,
        totalKeystrokes: params.finalTotal,
        elapsedMs,
        score: params.finalScore,
        maxCombo: params.finalMaxCombo,
        wrongKeys: params.finalWrongKeys,
        mistakes: params.finalMistakes,
        hitChars: params.finalHitChars,
        solidWords: params.finalSolidWords,
        peakDanger: params.finalPeakDanger,
      });

      const recordKey = `${state.gameMode}:${state.difficulty}:${state.levelIndex}`;
      const prevBest = state.bestRecords[recordKey];
      let nextRecords = state.bestRecords;
      if (!params.failed) {
        const bestScore = Math.max(prevBest?.score ?? 0, snapshot.score);
        const bestWpm = Math.max(prevBest?.wpm ?? 0, snapshot.wpm);
        nextRecords = {
          ...state.bestRecords,
          [recordKey]: { score: bestScore, wpm: bestWpm },
        };
        saveBestRecords(nextRecords);
      }

      if (params.failed) {
        soundEngine.playError();
      } else {
        soundEngine.playLevelCleared();
      }
      stageBridge?.onLevelCompleteCelebration(params.failed);
      syncBodyState('gameover');

      set({
        gameState: 'gameover',
        lastRunTailItem:
          state.activeSequence[state.activeSequence.length - 1] ?? state.lastRunTailItem,
        score: params.finalScore,
        maxCombo: params.finalMaxCombo,
        liveWpm: snapshot.wpm,
        liveAccuracy: snapshot.accuracy,
        totalKeystrokes: params.finalTotal,
        correctKeystrokes: params.finalCorrect,
        wrongKeys: params.finalWrongKeys,
        mistakeLog: params.finalMistakes,
        hitChars: params.finalHitChars,
        solidWords: params.finalSolidWords,
        peakDanger: params.finalPeakDanger,
        startTimeMs,
        lastPressedKey: isSpaceKey ? 'SPC' : char,
        requiredChar: '',
        requiredKeyCode: '',
        pressedKeyCodes: [],
        wordClearedPulse: false,
        bestRecords: nextRecords,
        resultsSnapshot: snapshot,
        awaitingSpace: false,
      });
    };

    // Handle SPACE between words in Sentences mode
    if (state.awaitingSpace) {
      if (isSpaceKey) {
        const nextCombo = state.combo + 1;
        const nextMaxCombo = Math.max(state.maxCombo, nextCombo);
        const pts = calculateLetterPoints(nextCombo);
        const nextScore = state.score + pts;
        const nextDanger = updateDangerLevel(state.danger, 'hit', state.difficulty);
        const nextSentenceWordIdx = state.sentenceWordIndex + 1;
        const nextWord = wordsInCurrentItem[nextSentenceWordIdx] ?? 'TYPE';
        const nextHits = [...state.hitChars, ' '];
        const totalCorrect = state.correctKeystrokes + 1;
        const totalKeys = state.totalKeystrokes + 1;
        const req = computeRequiredPair(nextWord, 0, false);

        soundEngine.playKeyHit(nextCombo);
        stageBridge?.onSpaceAdvance(nextCombo);
        stageBridge?.onLoadWord(nextWord, false);

        set({
          sentenceWordIndex: nextSentenceWordIdx,
          typedIndex: 0,
          awaitingSpace: false,
          currentWord: nextWord,
          requiredChar: req.requiredChar,
          requiredKeyCode: req.requiredKeyCode,
          currentWordHadError: false,
          score: nextScore,
          combo: nextCombo,
          maxCombo: nextMaxCombo,
          liveWpm: calculateWpm(totalCorrect, elapsedLiveMs),
          liveAccuracy: calculateAccuracy(totalCorrect, totalKeys),
          danger: nextDanger,
          hitChars: nextHits,
          totalKeystrokes: totalKeys,
          correctKeystrokes: totalCorrect,
          lastKeyAtMs: nowMs,
          startTimeMs,
          lastPressedKey: 'SPC',
        });
      } else {
        const nextDanger = updateDangerLevel(state.danger, 'error', state.difficulty);
        const nextPeakDanger = Math.max(state.peakDanger, nextDanger);
        const nextWrong = {
          ...state.wrongKeys,
          ' ': (state.wrongKeys[' '] ?? 0) + 1,
        };
        const nextMistakes: MistakeEvent[] = [
          ...state.mistakeLog,
          { expected: ' ', typed: char, word, reactionMs },
        ];
        const nextTotal = state.totalKeystrokes + 1;

        soundEngine.playError();
        stageBridge?.onWrongKey(char);

        if (dangerFlashTimeoutId !== null) window.clearTimeout(dangerFlashTimeoutId);
        set({ dangerFlash: true });
        dangerFlashTimeoutId = window.setTimeout(() => {
          set({ dangerFlash: false });
          dangerFlashTimeoutId = null;
        }, 420);

        if (nextDanger >= 100) {
          set({ danger: 100, peakDanger: 100 });
          finalizeRun({
            failed: true,
            finalScore: state.score,
            finalCorrect: state.correctKeystrokes,
            finalTotal: nextTotal,
            finalMaxCombo: state.maxCombo,
            finalWrongKeys: nextWrong,
            finalMistakes: nextMistakes,
            finalHitChars: state.hitChars,
            finalSolidWords: state.solidWords,
            finalPeakDanger: 100,
          });
          return;
        }

        set({
          combo: 0,
          danger: nextDanger,
          peakDanger: nextPeakDanger,
          liveWpm: calculateWpm(state.correctKeystrokes, elapsedLiveMs),
          liveAccuracy: calculateAccuracy(state.correctKeystrokes, nextTotal),
          currentWordHadError: true,
          totalKeystrokes: nextTotal,
          lastKeyAtMs: nowMs,
          startTimeMs,
          lastPressedKey: char,
          wrongKeys: nextWrong,
          mistakeLog: nextMistakes,
          callouts: [
            ...state.callouts.slice(-3),
            {
              id: nextVfxId++,
              label: 'MISS!',
              x: 0.5,
              y: 0.36,
              tiltDeg: -6,
              isDanger: true,
              createdAt: Date.now(),
            },
          ],
        });
      }
      return;
    }

    const expectedChar = word[state.typedIndex];
    if (!expectedChar) return;

    if (char === expectedChar) {
      const nextCombo = state.combo + 1;
      const nextMaxCombo = Math.max(state.maxCombo, nextCombo);
      const nextTypedIndex = state.typedIndex + 1;
      const isWordComplete = nextTypedIndex >= word.length;
      const hitLetterIdx = state.typedIndex;

      const letterPts = calculateLetterPoints(nextCombo);
      const wordBonus = isWordComplete
        ? calculateWordBonus(word.length, nextCombo)
        : 0;
      const pointsEarned = letterPts + wordBonus;
      const nextScore = state.score + pointsEarned;

      const nextDanger = updateDangerLevel(
        state.danger,
        isWordComplete ? 'word_clear' : 'hit',
        state.difficulty,
      );
      const nextHitChars = [...state.hitChars, char];
      const nextSolidWords =
        isWordComplete && !state.currentWordHadError
          ? [...state.solidWords, word]
          : state.solidWords;

      const effects = getHitEffectFlags(
        nextCombo,
        isWordComplete,
        state.currentWordHadError,
      );

      soundEngine.playKeyHit(nextCombo);
      if (isWordComplete) {
        soundEngine.playWordClear(nextCombo);
      }
      if (effects.triggerBomb) {
        soundEngine.playComboBomb();
      }
      if (effects.triggerSlice) {
        soundEngine.playCleanSlice();
      }

      const screenPos = stageBridge?.onHitLetter(
        hitLetterIdx,
        char,
        nextCombo,
        isWordComplete,
      );
      if (effects.triggerBomb) {
        stageBridge?.onBombBurst(nextCombo);
      }
      if (effects.triggerSlice) {
        stageBridge?.onCleanSlice();
      }

      const px = screenPos ? screenPos.screenX : 0.5;
      const py = screenPos ? screenPos.screenY : 0.44;
      const now = Date.now();

      const newPopup: ScorePopup = {
        id: nextVfxId++,
        points: pointsEarned,
        x: px,
        y: py,
        createdAt: now,
      };

      const newBurst: ImpactBurstEvent = {
        id: nextVfxId++,
        letter: char,
        x: px,
        y: py,
        isWordComplete,
        createdAt: now,
      };

      const nextBombBursts = effects.triggerBomb
        ? [
            ...state.bombBursts.slice(-2),
            {
              id: nextVfxId++,
              x: isWordComplete ? 0.5 : px,
              y: isWordComplete ? 0.46 : py,
              combo: nextCombo,
              createdAt: now,
            },
          ]
        : state.bombBursts;

      const nextSliceEffects = effects.triggerSlice
        ? [
            ...state.sliceEffects.slice(-2),
            {
              id: nextVfxId++,
              angleDeg: Math.random() > 0.5 ? -14 : 14,
              createdAt: now,
            },
          ]
        : state.sliceEffects;

      const calloutLabel = effects.triggerSlice
        ? 'PERFECT'
        : effects.triggerBomb
          ? 'BOOM!'
          : selectCallout(nextCombo, isWordComplete, state.currentWordHadError);

      const newCallouts = calloutLabel
        ? [
            ...state.callouts.slice(-3),
            {
              id: nextVfxId++,
              label: calloutLabel,
              x: isWordComplete ? (Math.random() > 0.5 ? 0.77 : 0.23) : px,
              y: isWordComplete ? 0.48 : py - 0.08,
              tiltDeg: Math.random() > 0.5 ? -7 : 7,
              createdAt: now,
            },
          ]
        : state.callouts;

      if (shouldTriggerFlashFrame(nextCombo, isWordComplete) || effects.triggerBomb) {
        if (flashTimeoutId !== null) window.clearTimeout(flashTimeoutId);
        set({ flashActive: true });
        flashTimeoutId = window.setTimeout(() => {
          set({ flashActive: false });
          flashTimeoutId = null;
        }, effects.triggerBomb ? 95 : 75);
      }

      const totalCorrect = state.correctKeystrokes + 1;
      const totalKeys = state.totalKeystrokes + 1;
      const liveWpm = calculateWpm(totalCorrect, elapsedLiveMs);
      const liveAccuracy = calculateAccuracy(totalCorrect, totalKeys);

      if (isWordComplete) {
        const hasMoreWordsInSentence =
          state.gameMode === 'sentences' &&
          state.sentenceWordIndex + 1 < wordsInCurrentItem.length;

        if (wordClearTimeoutId !== null) window.clearTimeout(wordClearTimeoutId);
        wordClearTimeoutId = window.setTimeout(() => {
          set({ wordClearedPulse: false });
          wordClearTimeoutId = null;
        }, 560);

        if (hasMoreWordsInSentence) {
          stageBridge?.onHighlightTarget('SPACE', -1);
          const req = computeRequiredPair(word, nextTypedIndex, true);
          set({
            typedIndex: 0,
            awaitingSpace: true,
            wordClearedPulse: true,
            requiredChar: req.requiredChar,
            requiredKeyCode: req.requiredKeyCode,
            currentWordHadError: false,
            score: nextScore,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            liveWpm,
            liveAccuracy,
            danger: nextDanger,
            hitChars: nextHitChars,
            solidWords: nextSolidWords,
            totalKeystrokes: totalKeys,
            correctKeystrokes: totalCorrect,
            lastKeyAtMs: nowMs,
            startTimeMs,
            lastPressedKey: char,
            popups: [...state.popups.slice(-5), newPopup],
            callouts: newCallouts,
            impactBursts: [...state.impactBursts.slice(-4), newBurst],
            bombBursts: nextBombBursts,
            sliceEffects: nextSliceEffects,
          });
          return;
        }

        const nextSeqIdx = state.sequenceIndex + 1;
        const isLevelComplete = nextSeqIdx >= totalItems;

        if (isLevelComplete) {
          set({
            sequenceIndex: nextSeqIdx,
            typedIndex: 0,
            danger: nextDanger,
            liveWpm,
            liveAccuracy,
            popups: [...state.popups.slice(-5), newPopup],
            callouts: newCallouts,
            impactBursts: [...state.impactBursts.slice(-4), newBurst],
            bombBursts: nextBombBursts,
            sliceEffects: nextSliceEffects,
          });
          finalizeRun({
            failed: false,
            finalScore: nextScore,
            finalCorrect: totalCorrect,
            finalTotal: totalKeys,
            finalMaxCombo: nextMaxCombo,
            finalWrongKeys: state.wrongKeys,
            finalMistakes: state.mistakeLog,
            finalHitChars: nextHitChars,
            finalSolidWords: nextSolidWords,
            finalPeakDanger: state.peakDanger,
          });
          return;
        }

        const { word: nextWord } = getActiveWordFromSequence(
          state.activeSequence,
          state.gameMode,
          nextSeqIdx,
          0,
        );
        const req = computeRequiredPair(nextWord, 0, false);

        // In SENTENCES mode, show an unmistakable transition beat so player clearly notices the new sentence!
        if (state.gameMode === 'sentences') {
          const nextSentence = state.activeSequence[nextSeqIdx] ?? nextWord;
          soundEngine.playSentenceClear();
          stageBridge?.onSentenceClear();
          stageBridge?.onClearWord();
          stageBridge?.onHighlightTarget('', -1);

          set({
            sequenceIndex: nextSeqIdx,
            sentenceWordIndex: 0,
            typedIndex: 0,
            awaitingSpace: false,
            currentWord: nextWord,
            requiredChar: '',
            requiredKeyCode: '',
            wordClearedPulse: false,
            sentenceTransition: {
              completedNum: state.sequenceIndex + 1,
              nextNum: nextSeqIdx + 1,
              total: totalItems,
              nextSentence,
            },
            currentWordHadError: false,
            score: nextScore,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            liveWpm,
            liveAccuracy,
            danger: nextDanger,
            hitChars: nextHitChars,
            solidWords: nextSolidWords,
            totalKeystrokes: totalKeys,
            correctKeystrokes: totalCorrect,
            lastKeyAtMs: nowMs,
            startTimeMs,
            lastPressedKey: char,
            popups: [...state.popups.slice(-5), newPopup],
            callouts: newCallouts,
            impactBursts: [...state.impactBursts.slice(-4), newBurst],
            bombBursts: nextBombBursts,
            sliceEffects: nextSliceEffects,
          });

          if (sentenceTransitionTimeoutId !== null) {
            window.clearTimeout(sentenceTransitionTimeoutId);
          }
          sentenceTransitionTimeoutId = window.setTimeout(() => {
            sentenceTransitionTimeoutId = null;
            const cur = get();
            if (cur.gameState !== 'playing') return;
            const pair = computeRequiredPair(nextWord, 0, false);
            set({
              sentenceTransition: null,
              requiredChar: pair.requiredChar,
              requiredKeyCode: pair.requiredKeyCode,
            });
            stageBridge?.onLoadWord(nextWord, false);
          }, 1150);
          return;
        }

        stageBridge?.onLoadWord(nextWord, false);

        set({
          sequenceIndex: nextSeqIdx,
          sentenceWordIndex: 0,
          typedIndex: 0,
          awaitingSpace: false,
          currentWord: nextWord,
          requiredChar: req.requiredChar,
          requiredKeyCode: req.requiredKeyCode,
          wordClearedPulse: true,
          currentWordHadError: false,
          score: nextScore,
          combo: nextCombo,
          maxCombo: nextMaxCombo,
          liveWpm,
          liveAccuracy,
          danger: nextDanger,
          hitChars: nextHitChars,
          solidWords: nextSolidWords,
          totalKeystrokes: totalKeys,
          correctKeystrokes: totalCorrect,
          lastKeyAtMs: nowMs,
          startTimeMs,
          lastPressedKey: char,
          popups: [...state.popups.slice(-5), newPopup],
          callouts: newCallouts,
          impactBursts: [...state.impactBursts.slice(-4), newBurst],
          bombBursts: nextBombBursts,
          sliceEffects: nextSliceEffects,
        });
      } else {
        const req = computeRequiredPair(word, nextTypedIndex, false);
        set({
          typedIndex: nextTypedIndex,
          requiredChar: req.requiredChar,
          requiredKeyCode: req.requiredKeyCode,
          score: nextScore,
          combo: nextCombo,
          maxCombo: nextMaxCombo,
          liveWpm,
          liveAccuracy,
          danger: nextDanger,
          hitChars: nextHitChars,
          totalKeystrokes: totalKeys,
          correctKeystrokes: totalCorrect,
          lastKeyAtMs: nowMs,
          startTimeMs,
          lastPressedKey: char,
          popups: [...state.popups.slice(-5), newPopup],
          callouts: newCallouts,
          impactBursts: [...state.impactBursts.slice(-4), newBurst],
          bombBursts: nextBombBursts,
          sliceEffects: nextSliceEffects,
        });
      }
    } else {
      const nextDanger = updateDangerLevel(state.danger, 'error', state.difficulty);
      const nextPeakDanger = Math.max(state.peakDanger, nextDanger);
      const nextWrong = {
        ...state.wrongKeys,
        [expectedChar]: (state.wrongKeys[expectedChar] ?? 0) + 1,
      };
      const nextMistakes: MistakeEvent[] = [
        ...state.mistakeLog,
        {
          expected: expectedChar,
          typed: isSpaceKey ? ' ' : char,
          word,
          reactionMs,
        },
      ];
      const nextTotal = state.totalKeystrokes + 1;
      const liveWpm = calculateWpm(state.correctKeystrokes, elapsedLiveMs);
      const liveAccuracy = calculateAccuracy(state.correctKeystrokes, nextTotal);

      soundEngine.playError();
      stageBridge?.onWrongKey(isSpaceKey ? 'SPACE' : char);

      if (dangerFlashTimeoutId !== null) window.clearTimeout(dangerFlashTimeoutId);
      set({ dangerFlash: true });
      dangerFlashTimeoutId = window.setTimeout(() => {
        set({ dangerFlash: false });
        dangerFlashTimeoutId = null;
      }, 420);

      if (nextDanger >= 100) {
        set({ danger: 100, peakDanger: 100 });
        finalizeRun({
          failed: true,
          finalScore: state.score,
          finalCorrect: state.correctKeystrokes,
          finalTotal: nextTotal,
          finalMaxCombo: state.maxCombo,
          finalWrongKeys: nextWrong,
          finalMistakes: nextMistakes,
          finalHitChars: state.hitChars,
          finalSolidWords: state.solidWords,
          finalPeakDanger: 100,
        });
        return;
      }

      set({
        combo: 0,
        danger: nextDanger,
        peakDanger: nextPeakDanger,
        liveWpm,
        liveAccuracy,
        currentWordHadError: true,
        totalKeystrokes: nextTotal,
        lastKeyAtMs: nowMs,
        startTimeMs,
        lastPressedKey: isSpaceKey ? 'SPC' : char,
        wrongKeys: nextWrong,
        mistakeLog: nextMistakes,
        callouts: [
          ...state.callouts.slice(-3),
          {
            id: nextVfxId++,
            label: 'MISS!',
            x: 0.5,
            y: 0.36,
            tiltDeg: Math.random() > 0.5 ? -7 : 7,
            isDanger: true,
            createdAt: Date.now(),
          },
        ],
      });
    }
  },

  pruneExpiredVfx: (nowMs) => {
    const { popups, callouts, impactBursts, bombBursts, sliceEffects } = get();
    const nextPopups = popups.filter((p) => nowMs - p.createdAt < 950);
    const nextCallouts = callouts.filter((c) => nowMs - c.createdAt < 900);
    const nextBursts = impactBursts.filter((b) => nowMs - b.createdAt < 520);
    const nextBombs = bombBursts.filter((b) => nowMs - b.createdAt < 680);
    const nextSlices = sliceEffects.filter((s) => nowMs - s.createdAt < 560);
    if (
      nextPopups.length !== popups.length ||
      nextCallouts.length !== callouts.length ||
      nextBursts.length !== impactBursts.length ||
      nextBombs.length !== bombBursts.length ||
      nextSlices.length !== sliceEffects.length
    ) {
      set({
        popups: nextPopups,
        callouts: nextCallouts,
        impactBursts: nextBursts,
        bombBursts: nextBombs,
        sliceEffects: nextSlices,
      });
    }
  },
}));
