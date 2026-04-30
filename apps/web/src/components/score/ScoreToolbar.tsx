"use client";

import { cn } from "@/lib/utils";
import { ACCEPTED_EXTENSIONS_ATTR } from "@/lib/formats/detectFormat";
import type { RendererType } from "@/types/score";

type ScoreToolbarProps = {
  onLoadDemo: () => void;
  onLoadFile?: (file: File) => void;
  onOpenLibrary?: () => void;
  isLoading: boolean;
  scoreTitle?: string;
  measureCount: number;
  selectedMeasureId: string | null;
  activeRenderer?: RendererType;
  loadError?: string | null;
};

const RENDERER_LABELS: Record<RendererType, string> = {
  verovio: "Verovio",
  alphatab: "alphaTab",
};

const RENDERER_COLORS: Record<RendererType, string> = {
  verovio: "bg-blue-50 text-blue-700",
  alphatab: "bg-violet-50 text-violet-700",
};

export default function ScoreToolbar({
  onLoadDemo,
  onLoadFile,
  onOpenLibrary,
  isLoading,
  scoreTitle,
  measureCount,
  selectedMeasureId,
  activeRenderer = "verovio",
  loadError,
}: ScoreToolbarProps) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onLoadFile) onLoadFile(file);
    e.target.value = "";
  };

  return (
    <header className="shrink-0 z-10 bg-white border-b border-[#e8e6e1]">
      <div className="h-14 flex items-center px-4 gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2 mr-4">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
            <svg
              className="w-4 h-4 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z"
              />
            </svg>
          </div>
          <span className="text-sm font-semibold text-gray-900 tracking-tight">
            ScoreStudio
          </span>
        </div>

        <div className="w-px h-5 bg-gray-200" />

        {/* Actions */}
        {onOpenLibrary && (
          <button
            onClick={onOpenLibrary}
            disabled={isLoading}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-colors",
              "bg-white border border-gray-200 text-gray-700",
              "hover:bg-gray-50 hover:border-gray-300",
              "disabled:opacity-50 disabled:cursor-not-allowed"
            )}
            title="Browse the score library"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M8 6H5a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-3M8 6V4a2 2 0 012-2h6l4 4v10a2 2 0 01-2 2h-3M8 6h6" />
            </svg>
            Library
          </button>
        )}

        <button
          onClick={onLoadDemo}
          disabled={isLoading}
          className={cn(
            "px-3 py-1.5 text-sm font-medium rounded-md transition-colors",
            "bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          {isLoading ? "Loading…" : "Load Demo"}
        </button>

        {onLoadFile && (
          <label
            className={cn(
              "px-3 py-1.5 text-sm font-medium rounded-md cursor-pointer transition-colors",
              "bg-white border border-gray-200 text-gray-700",
              "hover:bg-gray-50 hover:border-gray-300",
              isLoading && "opacity-50 pointer-events-none"
            )}
            title="MEI, MusicXML (.xml/.musicxml/.mxl), ABC, MIDI, Guitar Pro (.gp/.gpx)"
          >
            Upload Score
            <input
              type="file"
              accept={ACCEPTED_EXTENSIONS_ATTR}
              onChange={handleFileChange}
              className="sr-only"
              disabled={isLoading}
            />
          </label>
        )}

        <div className="flex-1" />

        {/* Right-side info */}
        <div className="flex items-center gap-3 text-xs text-gray-500">
          {scoreTitle && (
            <span className="font-medium text-gray-700 max-w-[200px] truncate">
              {scoreTitle}
            </span>
          )}
          {measureCount > 0 && (
            <span>
              {measureCount} measure{measureCount !== 1 ? "s" : ""}
            </span>
          )}
          {selectedMeasureId && (
            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded font-mono text-[11px]">
              {selectedMeasureId}
            </span>
          )}
          <span
            className={cn(
              "px-2 py-0.5 rounded text-[11px] font-medium",
              RENDERER_COLORS[activeRenderer]
            )}
          >
            {RENDERER_LABELS[activeRenderer]}
          </span>
        </div>
      </div>

      {/* Inline error banner */}
      {loadError && (
        <div className="px-4 py-2 bg-rose-50 border-t border-rose-100 text-xs text-rose-700 flex items-center gap-2">
          <svg
            className="w-3.5 h-3.5 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          {loadError}
        </div>
      )}
    </header>
  );
}
