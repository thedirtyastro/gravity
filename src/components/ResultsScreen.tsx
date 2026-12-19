import { Play, RotateCcw } from 'lucide-react';
import { DIFFICULTY_CONFIG } from '../game/levels';
import { formatScore } from '../game/rules';
import { useGameStore } from '../game/store';

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`w-5 h-5 sm:w-6 sm:h-6 ${
        filled ? 'text-[#ff5a14]' : 'text-white/20'
      }`}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2.2l2.92 6.08 6.68.92-4.88 4.68 1.2 6.64L12 17.34l-5.92 3.18 1.2-6.64L2.4 9.2l6.68-.92L12 2.2z" />
    </svg>
  );
}

export function ResultsScreen() {
  const gameState = useGameStore((s) => s.gameState);
  const results = useGameStore((s) => s.resultsSnapshot);
  const nextLevel = useGameStore((s) => s.nextLevel);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const restartLevel = useGameStore((s) => s.restartLevel);
  const openLevelsModal = useGameStore((s) => s.openLevelsModal);

  if (gameState !== 'gameover' || !results) return null;

  const isFailed = results.failed;
  const report = results.patternReport;

  return (
    <section
      className="fixed inset-x-0 top-[56px] z-20 px-4 sm:px-6 pointer-events-none flex justify-center"
      aria-label={isFailed ? 'System overload report' : 'Level cleared report'}
    >
      <div className="pointer-events-auto w-full max-w-[780px] arcade-panel-dark rounded-xl p-4 sm:p-5 text-white">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <h2
              className={`font-display-heavy text-[22px] sm:text-[26px] italic uppercase tracking-[0.04em] leading-none ${
                isFailed ? 'text-[#ff3b44]' : 'text-white'
              }`}
              data-testid="results-heading"
            >
              {isFailed ? 'SYSTEM OVERLOAD' : 'STAGE CLEARED'}
            </h2>
            <span className="px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.08em] rounded bg-[#121216] border border-[#3e3e4a] text-[#ff7a22]">
              {results.levelNumber} {results.levelTitle} · {results.mode.toUpperCase()} ·{' '}
              {DIFFICULTY_CONFIG[results.difficulty].label}
            </span>
          </div>

          <div
            className="flex items-center gap-1"
            aria-label={`${results.stars} out of 3 stars`}
          >
            {[1, 2, 3].map((s) => (
              <StarIcon key={s} filled={s <= results.stars} />
            ))}
          </div>
        </div>

        {/* Body Grid: Compact Scorecard + Pattern Analysis */}
        <div className="pt-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Left: Core Metrics */}
          <div className="md:col-span-5 flex flex-col gap-2.5">
            <div className="flex items-baseline gap-6">
              <div>
                <div
                  className="font-display-heavy text-[46px] sm:text-[54px] leading-[0.88] tabular-nums tracking-tight text-white"
                  data-testid="results-wpm"
                >
                  {results.wpm}
                </div>
                <div className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.1em] text-[#ff7a22]">
                  WPM
                </div>
              </div>

              <div>
                <div
                  className="font-display-heavy text-[46px] sm:text-[54px] leading-[0.88] tabular-nums tracking-tight text-white"
                  data-testid="results-accuracy"
                >
                  {results.accuracy}%
                </div>
                <div className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.1em] text-[#ff7a22]">
                  ACCURACY
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-left">
              <div className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#121216]">
                <div className="text-[8px] font-extrabold uppercase tracking-[0.08em] text-white/55">
                  SCORE
                </div>
                <div className="text-[13px] font-display-heavy tabular-nums text-white">
                  {formatScore(results.score)}
                </div>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#121216]">
                <div className="text-[8px] font-extrabold uppercase tracking-[0.08em] text-white/55">
                  MAX COMBO
                </div>
                <div className="text-[13px] font-display-heavy tabular-nums text-white">
                  x{results.maxCombo}
                </div>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-[#121216]">
                <div className="text-[8px] font-extrabold uppercase tracking-[0.08em] text-white/55">
                  CADENCE
                </div>
                <div className="text-[13px] font-display-heavy tabular-nums text-white">
                  {report.avgMsPerKey}ms
                </div>
              </div>
            </div>
          </div>

          {/* Right: Mistake & Pattern Report */}
          <div
            className="md:col-span-7 flex flex-col gap-2 bg-[#121216] border border-white/10 rounded-lg p-3"
            data-testid="results-pattern-report"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-display-heavy uppercase tracking-[0.09em] text-[#ff7a22]">
                /// MISTAKE & PATTERN REPORT
              </span>
              <span className="text-[9px] font-extrabold uppercase tracking-[0.07em] text-white/65 tabular-nums">
                PEAK DANGER {report.peakDanger}%
              </span>
            </div>

            <p
              className={`text-[11px] font-extrabold uppercase tracking-[0.05em] leading-snug ${
                isFailed ? 'text-[#ff4952]' : 'text-white/95'
              }`}
            >
              {report.diagnosis}
            </p>

            <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[0.07em]">
              <span className="px-2 py-0.5 rounded bg-[#23232c] border border-white/10 text-white tabular-nums">
                LEFT {report.leftHandAccuracy}%
              </span>
              <span className="px-2 py-0.5 rounded bg-[#23232c] border border-white/10 text-white tabular-nums">
                RIGHT {report.rightHandAccuracy}%
              </span>
              {report.weakestZone && (
                <span className="px-2 py-0.5 rounded bg-[#ff1620]/20 border border-[#ff1620]/50 text-[#ff7076]">
                  WEAK: {report.weakestZone.zone} ({report.weakestZone.accuracy}%)
                </span>
              )}
            </div>

            {report.topConfusions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[9px] font-extrabold uppercase tracking-[0.07em] text-white/55">
                  CONFUSIONS:
                </span>
                {report.topConfusions.map((c) => (
                  <span
                    key={`${c.expected}-${c.typed}`}
                    className="px-1.5 py-0.5 text-[10px] font-extrabold uppercase rounded bg-[#ff5a14]/20 border border-[#ff5a14]/50 text-[#ff8b4a] tabular-nums"
                  >
                    {c.expected} → {c.typed} ×{c.count}
                  </span>
                ))}
              </div>
            )}

            {report.solidWords.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[9px] font-extrabold uppercase tracking-[0.07em] text-white/55">
                  SOLID WORDS:
                </span>
                {report.solidWords.map((w, i) => (
                  <span
                    key={`${w}-${i}`}
                    className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-[#2d7a47]/25 border border-[#4ca86c]/45 text-[#9ee6b6]"
                  >
                    {w}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Chamfered Action Strip */}
        <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-start="true"
              onClick={isFailed ? restartLevel : nextLevel}
              className="chamfer-clip-sm orange-cta-surface px-6 py-2 inline-flex items-center gap-1.5 text-white font-display-heavy text-[12px] italic uppercase tracking-[0.08em] cursor-pointer"
            >
              {isFailed ? (
                <RotateCcw className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              {isFailed ? 'RETRY' : 'NEXT LEVEL'}
            </button>

            <button
              type="button"
              onClick={restartLevel}
              className="chamfer-clip-sm dark-cta-surface border border-[#444450] px-4 py-2 text-white font-display-heavy text-[10px] uppercase tracking-[0.07em] cursor-pointer"
            >
              R · RETRY
            </button>

            <button
              type="button"
              onClick={openLevelsModal}
              className="chamfer-clip-sm dark-cta-surface border border-[#444450] px-4 py-2 text-white/85 font-display-heavy text-[10px] uppercase tracking-[0.07em] cursor-pointer"
            >
              STAGES
            </button>
          </div>

          <button
            type="button"
            onClick={returnToTitle}
            className="chamfer-clip-sm dark-cta-surface border border-[#444450] px-4 py-2 text-[#ff7a22] font-display-heavy text-[10px] uppercase tracking-[0.07em] cursor-pointer"
          >
            BACKSPACE · MENU
          </button>
        </div>
      </div>
    </section>
  );
}
