"use client";

import { useState } from "react";
import type { AnnotationType, ScoreAnnotation } from "@/types/annotation";
import {
  ANNOTATION_TYPE_LABELS,
  ANNOTATION_TYPE_COLORS,
} from "@/types/annotation";
import { cn, formatDate, truncate } from "@/lib/utils";

type AnnotationPanelProps = {
  selectedMeasureId: string | null;
  annotations: ScoreAnnotation[];
  onAddAnnotation: (
    measureId: string,
    text: string,
    type: AnnotationType
  ) => void;
  onDeleteAnnotation: (id: string) => void;
};

const ANNOTATION_TYPES: AnnotationType[] = [
  "note",
  "technique",
  "theory",
  "performance",
  "question",
];

export default function AnnotationPanel({
  selectedMeasureId,
  annotations,
  onAddAnnotation,
  onDeleteAnnotation,
}: AnnotationPanelProps) {
  const [text, setText] = useState("");
  const [type, setType] = useState<AnnotationType>("note");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !selectedMeasureId) return;
    onAddAnnotation(selectedMeasureId, text.trim(), type);
    setText("");
  };

  return (
    <aside className="w-80 shrink-0 bg-[#f5f4f1] border-l border-[#e8e6e1] flex flex-col h-full overflow-hidden">
      {/* Panel header */}
      <div className="px-4 py-3 border-b border-[#e8e6e1] bg-white">
        <h2 className="text-sm font-semibold text-gray-800">Annotations</h2>
        {selectedMeasureId ? (
          <p className="text-xs text-gray-500 mt-0.5 font-mono truncate">
            {selectedMeasureId}
          </p>
        ) : (
          <p className="text-xs text-gray-400 mt-0.5">
            Click a measure to annotate
          </p>
        )}
      </div>

      {/* Form */}
      {selectedMeasureId ? (
        <form onSubmit={handleSubmit} className="p-4 border-b border-[#e8e6e1]">
          {/* Type selector */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            {ANNOTATION_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={cn(
                  "px-2.5 py-1 rounded-full text-xs font-medium transition-colors",
                  type === t
                    ? ANNOTATION_TYPE_COLORS[t]
                    : "bg-white border border-gray-200 text-gray-500 hover:border-gray-300"
                )}
              >
                {ANNOTATION_TYPE_LABELS[t]}
              </button>
            ))}
          </div>

          {/* Text area */}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a note, technique tip, or question…"
            rows={3}
            className={cn(
              "w-full text-sm rounded-lg px-3 py-2 resize-none",
              "bg-white border border-gray-200 text-gray-800 placeholder-gray-400",
              "focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400",
              "transition-colors"
            )}
          />

          <button
            type="submit"
            disabled={!text.trim()}
            className={cn(
              "mt-2 w-full px-3 py-2 text-sm font-medium rounded-lg transition-colors",
              "bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800",
              "disabled:opacity-40 disabled:cursor-not-allowed"
            )}
          >
            Save Annotation
          </button>
        </form>
      ) : (
        <div className="p-4 border-b border-[#e8e6e1]">
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center mb-3">
              <svg
                className="w-5 h-5 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                />
              </svg>
            </div>
            <p className="text-xs text-gray-500 max-w-[180px]">
              Select a measure on the score to start annotating
            </p>
          </div>
        </div>
      )}

      {/* Annotations list */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
        {annotations.length === 0 ? (
          <p className="text-xs text-gray-400 text-center pt-4">
            {selectedMeasureId
              ? "No annotations yet for this measure"
              : "No annotations yet"}
          </p>
        ) : (
          annotations.map((ann) => (
            <AnnotationCard
              key={ann.id}
              annotation={ann}
              expanded={expandedId === ann.id}
              onToggle={() =>
                setExpandedId((prev) => (prev === ann.id ? null : ann.id))
              }
              onDelete={() => onDeleteAnnotation(ann.id)}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 border-t border-[#e8e6e1] bg-white">
        <p className="text-[11px] text-gray-400">
          {annotations.length} annotation{annotations.length !== 1 ? "s" : ""}{" "}
          &middot; Saved locally
        </p>
      </div>
    </aside>
  );
}

type AnnotationCardProps = {
  annotation: ScoreAnnotation;
  expanded: boolean;
  onToggle: () => void;
  onDelete: () => void;
};

function AnnotationCard({
  annotation,
  expanded,
  onToggle,
  onDelete,
}: AnnotationCardProps) {
  return (
    <div className="bg-white rounded-xl border border-[#e8e6e1] shadow-sm overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full px-3 py-2.5 text-left flex items-start gap-2 hover:bg-gray-50 transition-colors"
      >
        <span
          className={cn(
            "mt-0.5 shrink-0 px-1.5 py-0.5 rounded text-[10px] font-medium",
            ANNOTATION_TYPE_COLORS[annotation.type]
          )}
        >
          {ANNOTATION_TYPE_LABELS[annotation.type]}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-gray-800 leading-snug">
            {expanded ? annotation.text : truncate(annotation.text, 80)}
          </p>
          {!expanded && (
            <p className="text-[10px] text-gray-400 mt-1 font-mono">
              {annotation.measureId}
            </p>
          )}
        </div>
        <svg
          className={cn(
            "w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5 transition-transform",
            expanded && "rotate-180"
          )}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {expanded && (
        <div className="px-3 pb-3 border-t border-gray-50">
          <div className="flex items-center justify-between mt-2">
            <p className="text-[10px] text-gray-400">
              {formatDate(annotation.createdAt)}
            </p>
            <button
              onClick={onDelete}
              className="text-[10px] text-rose-500 hover:text-rose-700 font-medium transition-colors"
            >
              Delete
            </button>
          </div>
          <p className="text-[10px] text-gray-500 mt-1 font-mono">
            {annotation.measureId}
          </p>
        </div>
      )}
    </div>
  );
}
