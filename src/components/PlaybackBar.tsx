import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { formatWIB } from '../engine/geodesic';

interface PlaybackBarProps {
  minTimeMs: number;
  maxTimeMs: number;
  playbackTimeMs: number;
  isPlaying: boolean;
  speedMultiplier: number;
  onChangeTime: (ms: number) => void;
  onTogglePlay: () => void;
  onStepForward: () => void;
  onStepBack: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  tokens: string[];
  selectedToken: string;
  onChangeToken: (token: string) => void;
}

export const PlaybackBar: React.FC<PlaybackBarProps> = ({
  minTimeMs,
  maxTimeMs,
  playbackTimeMs,
  isPlaying,
  speedMultiplier,
  onChangeTime,
  onTogglePlay,
  onStepForward,
  onStepBack,
  onReset,
  onChangeSpeed,
  tokens,
  selectedToken,
  onChangeToken,
}) => {
  const safeMax = Math.max(minTimeMs + 60000, maxTimeMs);
  const currentIso = new Date(playbackTimeMs).toISOString();

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Kontrol Play/Pause/Step */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onReset}
            aria-label="Ulang ke awal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onStepBack}
            aria-label="Mundur satu langkah"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Jeda</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Putar</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onStepForward}
            aria-label="Maju satu langkah"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <div className="ml-1 flex items-center rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
            {[1, 2, 5].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onChangeSpeed(spd)}
                className={`rounded-md px-2 py-1 text-[11px] font-mono font-medium transition-colors ${
                  speedMultiplier === spd
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Jam Playback WIB + UTC */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
            {formatWIB(currentIso)}
          </div>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            UTC: {currentIso.slice(11, 19)}Z
          </div>
        </div>

        {/* Filter Token */}
        <div className="flex items-center gap-2">
          <label
            htmlFor="token-filter"
            className="text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Filter Token:
          </label>
          <select
            id="token-filter"
            value={selectedToken}
            onChange={(e) => onChangeToken(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800 focus-visible:outline-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="ALL">Semua Token ({tokens.length})</option>
            {tokens.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Slider Timeline */}
      <div className="mt-3 flex items-center gap-3">
        <span className="font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
          {formatWIB(new Date(minTimeMs).toISOString()).slice(11, 16)}
        </span>
        <input
          type="range"
          min={minTimeMs}
          max={safeMax}
          step={60000}
          value={Math.min(safeMax, Math.max(minTimeMs, playbackTimeMs))}
          onChange={(e) => onChangeTime(Number(e.target.value))}
          aria-label="Scrubber waktu simulasi"
          className="h-1.5 w-full cursor-pointer rounded-lg bg-slate-200 dark:bg-slate-700"
        />
        <span className="font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
          {formatWIB(new Date(safeMax).toISOString()).slice(11, 16)}
        </span>
      </div>
    </div>
  );
};
