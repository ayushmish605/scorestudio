"use client";

import type { UsePlaybackReturn } from "@/hooks/usePlayback";

type PlaybackControlsProps = {
  playback: UsePlaybackReturn;
};

// ── Icons ────────────────────────────────────────────────────────────────────

function IconPlay() {
  return (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function IconPause() {
  return (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
    </svg>
  );
}

function IconStop() {
  return (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M6 6h12v12H6z" />
    </svg>
  );
}

// ── Time formatter ────────────────────────────────────────────────────────────

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// ── Playback state labels ─────────────────────────────────────────────────────

const STATE_BADGE: Record<string, { label: string; color: string }> = {
  idle:    { label: "No score", color: "text-gray-400" },
  loading: { label: "Loading…",  color: "text-amber-500" },
  ready:   { label: "Ready",     color: "text-emerald-600" },
  playing: { label: "Playing",   color: "text-emerald-600" },
  paused:  { label: "Paused",    color: "text-amber-500" },
  stopped: { label: "Stopped",   color: "text-gray-500" },
  error:   { label: "Error",     color: "text-red-500" },
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function PlaybackControls({ playback }: PlaybackControlsProps) {
  const {
    state,
    currentTimeSeconds,
    tempoMultiplier,
    parts,
    mutedParts,
    soloedParts,
    timeline,
    play,
    pause,
    stop,
    seekToTime,
    setTempoMultiplier,
    setTrackMute,
    setTrackSolo,
  } = playback;

  const isIdle = state === "idle" || state === "loading";
  const isPlaying = state === "playing";
  const totalDuration = timeline?.totalDurationSeconds ?? 0;
  const progress = totalDuration > 0 ? currentTimeSeconds / totalDuration : 0;

  const badge = STATE_BADGE[state] ?? { label: state, color: "text-gray-400" };

  return (
    <div className="flex flex-col gap-0 bg-white border-t border-[#e8e6e1]">
      {/* ── Progress bar ───────────────────────────────────────────────── */}
      {totalDuration > 0 && (
        <div className="relative w-full h-1 bg-gray-100 group cursor-pointer"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = (e.clientX - rect.left) / rect.width;
            seekToTime(ratio * totalDuration);
          }}
        >
          <div
            className="absolute left-0 top-0 h-full bg-amber-500 transition-all duration-100"
            style={{ width: `${progress * 100}%` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-amber-500 rounded-full shadow -ml-1.25 opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ left: `${progress * 100}%` }}
          />
        </div>
      )}

      {/* ── Main controls row ───────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-4 py-2">
        {/* Play / Pause */}
        <button
          disabled={isIdle}
          onClick={isPlaying ? pause : play}
          title={isPlaying ? "Pause" : "Play"}
          className={`flex items-center justify-center w-8 h-8 rounded-full transition-colors
            ${isIdle
              ? "bg-gray-100 text-gray-300 cursor-not-allowed"
              : isPlaying
              ? "bg-amber-100 text-amber-700 hover:bg-amber-200"
              : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
            }`}
        >
          {isPlaying ? <IconPause /> : <IconPlay />}
        </button>

        {/* Stop */}
        <button
          disabled={isIdle || state === "stopped" || state === "ready"}
          onClick={stop}
          title="Stop"
          className={`flex items-center justify-center w-8 h-8 rounded-full transition-colors
            ${isIdle || state === "stopped" || state === "ready"
              ? "bg-gray-100 text-gray-300 cursor-not-allowed"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
        >
          <IconStop />
        </button>

        {/* Time display */}
        <span className="text-[11px] font-mono text-gray-500 min-w-[72px]">
          {formatTime(currentTimeSeconds)}
          {totalDuration > 0 && (
            <span className="text-gray-400"> / {formatTime(totalDuration)}</span>
          )}
        </span>

        {/* Status badge */}
        <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${badge.color} bg-gray-50 border border-gray-200`}>
          {badge.label}
        </span>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Tempo multiplier */}
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-gray-400">Speed</span>
          <select
            value={tempoMultiplier}
            onChange={(e) => setTempoMultiplier(parseFloat(e.target.value))}
            disabled={isIdle}
            className="text-[11px] border border-gray-200 rounded px-1.5 py-0.5 bg-white text-gray-700
              focus:outline-none focus:ring-1 focus:ring-amber-400 disabled:text-gray-300 disabled:cursor-not-allowed"
          >
            {[0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1.0, 1.1, 1.25, 1.5, 2.0].map((v) => (
              <option key={v} value={v}>{(v * 100).toFixed(0)}%</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Track mixer (visible when multiple parts exist) ─────────────── */}
      {parts.length > 1 && (
        <div className="flex items-center gap-2 px-4 pb-2 pt-0 overflow-x-auto">
          <span className="text-[10px] text-gray-400 shrink-0">Tracks</span>
          {parts.map((part) => {
            const muted = mutedParts.has(part.id);
            const soloed = soloedParts.has(part.id);
            return (
              <div
                key={part.id}
                className="flex items-center gap-1 shrink-0 bg-gray-50 border border-gray-200 rounded px-2 py-1"
              >
                <span className="text-[10px] text-gray-600 max-w-[60px] truncate" title={part.name}>
                  {part.name}
                </span>
                <button
                  onClick={() => setTrackMute(part.id, !muted)}
                  title={muted ? "Unmute" : "Mute"}
                  className={`text-[9px] font-bold px-1 py-0.5 rounded transition-colors
                    ${muted
                      ? "bg-red-100 text-red-600 hover:bg-red-200"
                      : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    }`}
                >
                  M
                </button>
                <button
                  onClick={() => setTrackSolo(part.id, !soloed)}
                  title={soloed ? "Unsolo" : "Solo"}
                  className={`text-[9px] font-bold px-1 py-0.5 rounded transition-colors
                    ${soloed
                      ? "bg-amber-100 text-amber-600 hover:bg-amber-200"
                      : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    }`}
                >
                  S
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
