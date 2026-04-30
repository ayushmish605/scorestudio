export type AnnotationType =
  | "note"
  | "technique"
  | "theory"
  | "performance"
  | "question";

export type ScoreAnnotation = {
  id: string;
  scoreId: string;
  measureId: string;
  text: string;
  type: AnnotationType;
  createdAt: string;
  updatedAt: string;
};

/**
 * Placeholder for future tutorial-video alignment.
 * Not yet implemented — included here for design reference.
 */
export type TutorialSegment = {
  id: string;
  scoreId: string;
  measureId?: string;
  startTime: number;
  endTime: number;
  transcript?: string;
  explanation?: string;
};
