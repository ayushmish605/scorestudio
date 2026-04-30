"use client";

import type { ScoreAnnotation } from "@/types/annotation";

const STORAGE_KEY_PREFIX = "scorestudio:annotations:";

function storageKey(scoreId: string): string {
  return `${STORAGE_KEY_PREFIX}${scoreId}`;
}

/**
 * Load all annotations for a given score from localStorage.
 */
export function loadAnnotations(scoreId: string): ScoreAnnotation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey(scoreId));
    if (!raw) return [];
    return JSON.parse(raw) as ScoreAnnotation[];
  } catch {
    return [];
  }
}

/**
 * Persist annotations for a given score to localStorage.
 */
export function saveAnnotations(
  scoreId: string,
  annotations: ScoreAnnotation[]
): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(storageKey(scoreId), JSON.stringify(annotations));
}

/**
 * Add or update a single annotation. Returns the updated list.
 */
export function upsertAnnotation(
  scoreId: string,
  annotation: ScoreAnnotation
): ScoreAnnotation[] {
  const existing = loadAnnotations(scoreId);
  const index = existing.findIndex((a) => a.id === annotation.id);
  if (index >= 0) {
    existing[index] = annotation;
  } else {
    existing.push(annotation);
  }
  saveAnnotations(scoreId, existing);
  return existing;
}

/**
 * Delete a single annotation by id. Returns the updated list.
 */
export function deleteAnnotation(
  scoreId: string,
  annotationId: string
): ScoreAnnotation[] {
  const existing = loadAnnotations(scoreId).filter(
    (a) => a.id !== annotationId
  );
  saveAnnotations(scoreId, existing);
  return existing;
}

/**
 * Get all annotations for a specific measure within a score.
 */
export function getAnnotationsForMeasure(
  scoreId: string,
  measureId: string
): ScoreAnnotation[] {
  return loadAnnotations(scoreId).filter((a) => a.measureId === measureId);
}
