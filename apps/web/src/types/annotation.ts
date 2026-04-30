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

export const ANNOTATION_TYPE_LABELS: Record<AnnotationType, string> = {
  note: "Note",
  technique: "Technique",
  theory: "Theory",
  performance: "Performance",
  question: "Question",
};

export const ANNOTATION_TYPE_COLORS: Record<AnnotationType, string> = {
  note: "bg-blue-100 text-blue-800",
  technique: "bg-purple-100 text-purple-800",
  theory: "bg-amber-100 text-amber-800",
  performance: "bg-green-100 text-green-800",
  question: "bg-rose-100 text-rose-800",
};
