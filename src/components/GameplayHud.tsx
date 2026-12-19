import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Eye,
  EyeOff,
  Keyboard,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DIFFICULTY_CONFIG, getLevelByIndex } from '../game/levels';
import {
  calculateProgressPips,
  formatScore,
  getComboStageTier,
  getStreakMultiplier,
} from '../game/rules';
import { useGameStore } from '../game/store';

export function GameplayHud() {
  const gameState = useGameStore((s) => s.gameState);
  const gameMode = useGameStore((s) => s.gameMode);
  const difficulty = useGameStore((s) => s.difficulty);
  const showKeyboard = useGameStore((s) => s.showKeyboard);
  const minimalHud = useGameStore((s) => s.minimalHud);
  const levelIndex = useGameStore((s) => s.levelIndex);
  const activeSequence = useGameStore((s) => s.activeSequence);
  const sequenceIndex = useGameStore((s) => s.sequenceIndex);
  const sentenceWordIndex = useGameStore((s) => s.sentenceWordIndex);
  const awaitingSpace = useGameStore((s) => s.awaitingSpace);
  const countdownValue = useGameStore((s) => s.countdownValue);
  const wordClearedPulse = useGameStore((s) => s.wordClearedPulse);
  const sentenceTransition = useGameStore((s) => s.sentenceTransition);
  const score = useGameStore((s) => s.score);
  const combo = useGameStore((s) => s.combo);
  const liveWpm = useGameStore((s) => s.liveWpm);
  const liveAccuracy = useGameStore((s) => s.liveAccuracy);
  const danger = useGameStore((s) => s.danger);
  const dangerFlash = useGameStore((s) => s.dangerFlash);
  const muted = useGameStore((s) => s.muted);
  const flashActive = useGameStore((s) => s.flashActive);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const toggleKeyboard = useGameStore((s) => s.toggleKeyboard);
  const toggleMinimalHud = useGameStore((s) => s.toggleMinimalHud);
  const pauseGame = useGameStore((s) => s.pauseGame);

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  if (gameState === 'title') return null;

  const level = getLevelByIndex(levelIndex);
  const totalPips = 8;
  const filledPips = calculateProgressPips(
    sequenceIndex,
    activeSequence.length,
    totalPips,
  );

  const currentSentenceWords =
    gameMode === 'sentences'
      ? (activeSequence[sequenceIndex] ?? '').split(' ').filter(Boolean)
      : [];

  const nextWord =
    gameMode === 'words' && (gameState === 'playing' || gameState === 'paused')
      ? (activeSequence[sequenceIndex + 1] ?? '')
      : '';
  const afterNextWord =
    gameMode === 'words' && (gameState === 'playing' || gameState === 'paused')
      ? (activeSequence[sequenceIndex + 2] ?? '')
      : '';

  const tier = getComboStageTier(combo);
  const multiplier = getStreakMultiplier(combo);
  const isDarkStage = tier >= 1 && gameState === 'playing' && !flashActive;
  const inkColor = isDarkStage ? 'text-white' : 'text-[#141414]';
  const mutedInk = isDarkStage ? 'text-white/75' : 'text-[#3a3530]';
  const isDangerHigh = danger >= 60 || dangerFlash;

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <>
      {/* 3-2-1 Countdown Overlay */}
      {gameState === 'countdown' && (
        <div
          className="fixed inset-0 z-20 pointer-events-none flex flex-col items-center justify-center pb-[26vh]"
          data-testid="countdown-overlay"
        >
          <div className="chamfer-clip-sm dark-cta-surface border border-[#ff6a1f]/50 px-5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#ff8942]">
            {gameMode.toUpperCase()} · {DIFFICULTY_CONFIG[difficulty].label}
          </div>
          <div
            className="mt-3 font-display-heavy text-[86px] sm:text-[116px] leading-none italic tabular-nums arcade-callout-text"
            data-testid="countdown-value"
          >
            {countdownValue}
          </div>
        </div>
      )}

      {/* Unmistakable Sentence Clear -> Next Sentence Transition Banner */}
      {sentenceTransition && gameState === 'playing' && (
        <div
          className="fixed inset-0 z-30 pointer-events-none flex flex-col items-center justify-center pb-[22vh] px-4"
          data-testid="sentence-transition-banner"
        >
          <div className="w-full max-w-[600px] arcade-console-card border-2 border-[#ff6a1f] shadow-[0_0_48px_rgba(255,90,20,0.5)] px-6 py-4 text-center text-white overflow-hidden relative">
            <div className="flex items-center justify-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#ff8942]">
              <span>///</span>
              <span>SENTENCE {sentenceTransition.completedNum} CLEARED</span>
              <span>///</span>
            </div>
            <div className="mt-1 font-display-heavy text-[28px] sm:text-[36px] italic uppercase tracking-[0.04em] leading-none text-white">
              NEXT SENTENCE {sentenceTransition.nextNum} / {sentenceTransition.total}
            </div>
            <div className="mt-2.5 px-3 py-1.5 rounded bg-black/45 border border-white/15 text-[13px] sm:text-[15px] font-display-heavy uppercase tracking-[0.06em] text-[#ffd4b3]">
              {sentenceTransition.nextSentence}
            </div>
            <div className="mt-3 h-1 w-full bg-white/15 rounded-full overflow-hidden">
              <div className="animate-sentence-timer h-full w-full bg-gradient-to-r from-[#ff7a22] via-[#fff0dc] to-[#ff4d0a]" />
            </div>
          </div>
        </div>
      )}

      {/* Top Gameplay Perimeter HUD */}
      <header
        className={`fixed top-0 left-0 right-0 z-20 pointer-events-none px-2.5 sm:px-6 pt-2.5 sm:pt-3 flex items-start justify-between gap-1.5 sm:gap-3 transition-colors duration-300 ${inkColor}`}
      >
        {/* Top-Left: Level + Stage Progress + Danger Meter (slowly glides in from LEFT) */}
        <motion.div
          initial={{ x: -160, opacity: 0 }}
          animate={{ x: 0, opacity: minimalHud ? 0 : 1 }}
          transition={{
            x: { type: 'spring', stiffness: 68, damping: 16, mass: 1.25, delay: 0.65 },
            opacity: { duration: 0.65, delay: 0.65 },
          }}
          className="flex flex-col gap-1 sm:gap-1.5 min-w-0 sm:min-w-[165px]"
        >
          <div className="chamfer-clip-sm dark-cta-surface border border-[#42424f] px-2 sm:px-3 py-1 sm:py-1.5 inline-flex items-center gap-1.5 sm:gap-2 text-white w-fit">
            <span
              className="text-[11px] sm:text-[14px] font-display-heavy leading-none tabular-nums tracking-[0.04em]"
              data-testid="hud-level-number"
            >
              LV. {level.numberStr}
            </span>
            <span className="hidden sm:inline text-[#ff5a14] font-black text-[11px] tracking-[-0.08em]">
              ///
            </span>
            <span
              className="hidden sm:inline text-[9px] font-extrabold uppercase tracking-[0.07em] text-white/80"
              data-testid="hud-mode-badge"
            >
              {gameMode.toUpperCase()} · {DIFFICULTY_CONFIG[difficulty].label}
            </span>
          </div>

          {gameState !== 'gameover' && gameState !== 'countdown' && (
            <div className="flex items-center gap-1.5 sm:gap-2 pl-0.5">
              <div
                className="flex items-center gap-[2px]"
                aria-label={`Stage progress ${filledPips} of ${totalPips}`}
              >
                {Array.from({ length: totalPips }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-[1px] border ${
                      idx < filledPips
                        ? 'bg-[#ff5a14] border-[#ff5a14]'
                        : isDarkStage
                          ? 'bg-transparent border-white/40'
                          : 'bg-transparent border-[#1b1a1f]/40'
                    }`}
                  />
                ))}
              </div>
              <div
                className={`w-10 sm:w-16 h-1.5 sm:h-2 rounded-[2px] border overflow-hidden ${
                  isDangerHigh
                    ? 'border-[#ff1620] bg-[#ff1620]/25'
                    : 'border-[#3a3a44] bg-[#18181e]/75'
                }`}
                aria-label={`Danger level ${Math.round(danger)} percent`}
                data-testid="hud-danger-meter"
              >
                <div
                  className={`h-full transition-all duration-150 ${
                    isDangerHigh ? 'bg-[#ff1620]' : 'bg-[#ff5a14]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, danger))}%` }}
                />
              </div>
              <span
                className={`text-[9px] font-extrabold tabular-nums ${
                  isDangerHigh ? 'text-[#ff1620]' : mutedInk
                }`}
              >
                {Math.round(danger)}%
              </span>
            </div>
          )}
        </motion.div>

        {/* Top-Center: Upcoming Text / Sentence Cue (slowly descends from TOP) */}
        {(gameState === 'playing' || gameState === 'paused') && (
          <motion.div
            initial={{ y: -96, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{
              y: { type: 'spring', stiffness: 74, damping: 17, mass: 1.2, delay: 0.92 },
              opacity: { duration: 0.65, delay: 0.92 },
            }}
            className="flex flex-col items-center text-center max-w-[38vw] sm:max-w-[48vw]"
            aria-label={gameMode === 'sentences' ? 'Active sentence' : 'Upcoming words'}
          >
            {gameMode === 'sentences' ? (
              <div
                className={`chamfer-clip-sm dark-cta-surface border px-3 sm:px-5 py-1.5 flex flex-col items-center text-white transition-all ${
                  sentenceTransition
                    ? 'border-[#ff7a22] shadow-[0_0_24px_rgba(255,90,20,0.65)] scale-105'
                    : 'border-[#42424f]'
                }`}
              >
                <span className="text-[8px] sm:text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#ff7a22]">
                  SENTENCE {Math.min(sequenceIndex + 1, activeSequence.length)} /{' '}
                  {activeSequence.length}
                  {currentSentenceWords.length > 0 && !sentenceTransition && (
                    <span className="hidden sm:inline text-white/60">
                      {' '}
                      · WORD {Math.min(sentenceWordIndex + 1, currentSentenceWords.length)} /{' '}
                      {currentSentenceWords.length}
                    </span>
                  )}
                </span>
                <div
                  className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1.5 sm:gap-x-2 gap-y-0.5"
                  data-testid="hud-sentence-ribbon"
                >
                  {currentSentenceWords.map((w, idx) => {
                    const isDone = idx < sentenceWordIndex;
                    const isCurrent = idx === sentenceWordIndex;
                    return (
                      <span key={`${w}-${idx}`} className="inline-flex items-center gap-1">
                        <span
                          className={`text-[10px] sm:text-[14px] font-display-heavy uppercase tracking-[0.04em] transition-all ${
                            isDone
                              ? 'text-white/30 line-through'
                              : isCurrent
                                ? 'text-[#ff7a22] underline decoration-2 underline-offset-4'
                                : 'text-white/90'
                          }`}
                        >
                          {w}
                        </span>
                        {isCurrent && awaitingSpace && (
                          <span
                            className="px-1.5 py-0.5 text-[8px] sm:text-[9px] font-extrabold uppercase tracking-[0.08em] bg-[#ff5a14] text-white rounded animate-pulse"
                            data-testid="hud-space-prompt"
                          >
                            SPACE
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
                {wordClearedPulse && !sentenceTransition && (
                  <span
                    className="mt-0.5 px-2 py-0.25 rounded bg-[#ff5a14] text-white text-[8px] font-display-heavy uppercase tracking-[0.14em]"
                    data-testid="hud-word-clear"
                  >
                    WORD CLEAR
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center">
                {nextWord && (
                  <div className="chamfer-clip-sm dark-cta-surface border border-[#42424f] px-2.5 sm:px-4 py-1 text-white flex items-center gap-1.5 sm:gap-2">
                    <span className="text-[8px] sm:text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#ff7a22]">
                      NEXT
                    </span>
                    <span
                      className="text-[11px] sm:text-[16px] font-display-heavy uppercase tracking-[0.05em] leading-none"
                      data-testid="hud-next-word"
                    >
                      {nextWord}
                    </span>
                  </div>
                )}
                {afterNextWord && (
                  <span
                    className="hidden sm:inline mt-1 px-2 py-0.5 rounded bg-[#18171d]/85 border border-white/10 text-[9px] font-bold uppercase tracking-[0.12em] leading-none text-white/85"
                    data-testid="hud-after-next-word"
                  >
                    THEN {afterNextWord}
                  </span>
                )}
                {wordClearedPulse && (
                  <span
                    className="mt-1 px-2.5 py-0.5 rounded bg-[#ff5a14] text-white text-[9px] font-display-heavy uppercase tracking-[0.14em]"
                    data-testid="hud-word-clear"
                  >
                    WORD CLEAR
                  </span>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* Top-Right: Score + Combo + Live WPM & Accuracy + Action Icons (slowly glides in from RIGHT) */}
        <motion.div
          initial={{ x: 160, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{
            x: { type: 'spring', stiffness: 68, damping: 16, mass: 1.25, delay: 0.72 },
            opacity: { duration: 0.65, delay: 0.72 },
          }}
          className="flex flex-col items-end gap-1 sm:gap-1.5 min-w-0 sm:min-w-[180px] shrink-0"
        >
          {gameState !== 'gameover' && gameState !== 'countdown' && !minimalHud && (
            <div className="flex flex-col items-end gap-0.5 sm:gap-1">
              <div className="chamfer-clip-sm dark-cta-surface border border-[#42424f] px-2 sm:px-3.5 py-1 text-white flex items-baseline gap-1.5 sm:gap-2">
                {multiplier > 1 && (
                  <span
                    className="px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-[10px] font-display-heavy uppercase tracking-wider bg-[#ff5a14] text-white rounded"
                    data-testid="hud-multiplier"
                  >
                    {multiplier}X
                  </span>
                )}
                <span
                  className="text-[10px] sm:text-[12px] font-extrabold tabular-nums text-[#ff7a22]"
                  data-testid="hud-combo"
                >
                  x{combo}
                </span>
                <span
                  className="text-[15px] sm:text-[22px] font-display-heavy leading-none tabular-nums tracking-tight"
                  data-testid="hud-score"
                >
                  {formatScore(score)}
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 pr-0.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-[0.06em] sm:tracking-[0.08em] tabular-nums">
                <span data-testid="hud-wpm">
                  <span className={mutedInk}>WPM </span>
                  <span>{liveWpm}</span>
                </span>
                <span className={mutedInk}>·</span>
                <span data-testid="hud-accuracy">
                  <span className={mutedInk}>ACC </span>
                  <span>{liveAccuracy}%</span>
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1 pointer-events-auto">
            {gameState === 'playing' && (
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-toggle-keyboard"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    toggleKeyboard();
                  }}
                  title={showKeyboard ? 'Hide 3D keyboard' : 'Show 3D keyboard'}
                  className={`p-1.5 rounded border text-white cursor-pointer transition-colors ${
                    showKeyboard
                      ? 'dark-cta-surface border-[#42424f]'
                      : 'bg-[#ff5a14] border-[#ff894a]'
                  }`}
                >
                  <Keyboard className="w-3.5 h-3.5 text-[#ff7a22]" />
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-toggle-minimal"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    toggleMinimalHud();
                  }}
                  title={minimalHud ? 'Show menus' : 'Hide menus'}
                  className={`p-1.5 rounded border text-white cursor-pointer transition-colors ${
                    minimalHud
                      ? 'bg-[#ff5a14] border-[#ff894a]'
                      : 'dark-cta-surface border-[#42424f]'
                  }`}
                >
                  {minimalHud ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-[#ff7a22]" />
                  )}
                </button>

                {!minimalHud && (
                  <>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleFullscreen();
                      }}
                      title="Fullscreen"
                      className="p-1.5 rounded dark-cta-surface border border-[#42424f] text-white cursor-pointer"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-3.5 h-3.5" />
                      ) : (
                        <Maximize2 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        pauseGame();
                      }}
                      aria-label="Pause game"
                      className="px-2 py-1 text-[9px] font-display-heavy uppercase tracking-[0.06em] rounded dark-cta-surface border border-[#42424f] text-white cursor-pointer"
                    >
                      ESC
                    </button>
                  </>
                )}
              </>
            )}
            {!minimalHud && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  toggleMute();
                }}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                className="p-1.5 rounded dark-cta-surface border border-[#42424f] text-white cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#ff4d18]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#ff7a22]" />
                )}
              </button>
            )}
          </div>
        </motion.div>
      </header>
    </>
  );
}
