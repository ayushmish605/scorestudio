"use client";

import { useState, useEffect, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import type { ScoreAnnotation, AnnotationType } from "@/types/annotation";
import {
  loadAnnotations,
  upsertAnnotation,
  deleteAnnotation,
} from "@/lib/storage/localAnnotations";

export type UseMeasureAnnotationsReturn = {
  annotations: ScoreAnnotation[];
  measureAnnotations: ScoreAnnotation[];
  addAnnotation: (
    measureId: string,
    text: string,
    type: AnnotationType
  ) => ScoreAnnotation;
  updateAnnotation: (
    annotation: Partial<ScoreAnnotation> & { id: string }
  ) => void;
  removeAnnotation: (annotationId: string) => void;
};

/**
 * Manages annotations for a score, scoped to a selected measure.
 * Persists to localStorage via localAnnotations lib.
 */
export function useMeasureAnnotations(
  scoreId: string,
  selectedMeasureId: string | null
): UseMeasureAnnotationsReturn {
  const [annotations, setAnnotations] = useState<ScoreAnnotation[]>([]);

  // Load annotations from localStorage when scoreId changes
  useEffect(() => {
    if (!scoreId) return;
    setAnnotations(loadAnnotations(scoreId));
  }, [scoreId]);

  const measureAnnotations = selectedMeasureId
    ? annotations.filter((a) => a.measureId === selectedMeasureId)
    : [];

  const addAnnotation = useCallback(
    (measureId: string, text: string, type: AnnotationType): ScoreAnnotation => {
      const now = new Date().toISOString();
      const annotation: ScoreAnnotation = {
        id: uuidv4(),
        scoreId,
        measureId,
        text,
        type,
        createdAt: now,
        updatedAt: now,
      };
      const updated = upsertAnnotation(scoreId, annotation);
      setAnnotations(updated);
      return annotation;
    },
    [scoreId]
  );

  const updateAnnotation = useCallback(
    (partial: Partial<ScoreAnnotation> & { id: string }) => {
      setAnnotations((prev) => {
        const index = prev.findIndex((a) => a.id === partial.id);
        if (index < 0) return prev;
        const updated: ScoreAnnotation = {
          ...prev[index],
          ...partial,
          updatedAt: new Date().toISOString(),
        };
        const newList = [...prev];
        newList[index] = updated;
        upsertAnnotation(scoreId, updated);
        return newList;
      });
    },
    [scoreId]
  );

  const removeAnnotation = useCallback(
    (annotationId: string) => {
      const updated = deleteAnnotation(scoreId, annotationId);
      setAnnotations(updated);
    },
    [scoreId]
  );

  return {
    annotations,
    measureAnnotations,
    addAnnotation,
    updateAnnotation,
    removeAnnotation,
  };
}
