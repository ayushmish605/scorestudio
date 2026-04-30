"use client";

import { useState, useEffect, useCallback } from "react";

export type LibraryEntry = {
  id: string;
  title: string;
  composer: string;
  file: string;
  key: string;
  meter: string;
  bpm: number;
  difficulty: "beginner" | "intermediate" | "advanced";
  /** Optional ensemble label (e.g. "string quartet", "brass quintet"). */
  ensemble?: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (entry: LibraryEntry) => void;
};

const DIFFICULTY_COLOR: Record<LibraryEntry["difficulty"], string> = {
  beginner:     "bg-emerald-100 text-emerald-700",
  intermediate: "bg-amber-100   text-amber-700",
  advanced:     "bg-red-100     text-red-700",
};

export default function ScoreLibraryDrawer({ open, onClose, onSelect }: Props) {
  const [scores, setScores] = useState<LibraryEntry[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/scores/library/manifest.json")
      .then((r) => r.json())
      .then(setScores)
      .catch(console.error);
  }, []);

  const filtered = scores.filter(
    (s) =>
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.composer.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = useCallback(
    (entry: LibraryEntry) => {
      onSelect(entry);
      onClose();
    },
    [onSelect, onClose]
  );

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Drawer */}
      <aside className="fixed inset-y-0 left-0 z-50 flex w-80 flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Score Library</h2>
            <p className="text-xs text-gray-500">{scores.length} scores available</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
            aria-label="Close library"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3 border-b border-gray-100">
          <div className="relative">
            <svg className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search by title or composer…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-gray-50 py-2 pl-9 pr-3 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Score list */}
        <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
          {filtered.length === 0 && (
            <p className="px-5 py-8 text-center text-sm text-gray-400">No scores match your search.</p>
          )}
          {filtered.map((entry) => (
            <button
              key={entry.id}
              onClick={() => handleSelect(entry)}
              className="w-full px-5 py-4 text-left hover:bg-blue-50 transition-colors group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900 group-hover:text-blue-700">
                    {entry.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-gray-500">{entry.composer}</p>
                </div>
                <span
                  className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${DIFFICULTY_COLOR[entry.difficulty]}`}
                >
                  {entry.difficulty}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-400">
                <span className="flex items-center gap-1">
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13" />
                  </svg>
                  {entry.key}
                </span>
                <span>{entry.meter}</span>
                <span>{entry.bpm} BPM</span>
                {entry.ensemble && (
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-indigo-700">
                    {entry.ensemble}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>

        {/* Footer hint */}
        <div className="border-t border-gray-100 px-5 py-3">
          <p className="text-xs text-gray-400">Click any score to load it into the viewer.</p>
        </div>
      </aside>
    </>
  );
}
