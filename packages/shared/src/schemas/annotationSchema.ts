import { z } from "zod";

export const AnnotationTypeSchema = z.enum([
  "note",
  "technique",
  "theory",
  "performance",
  "question",
]);

export const ScoreAnnotationSchema = z.object({
  id: z.string().uuid(),
  scoreId: z.string(),
  measureId: z.string(),
  text: z.string().min(1, "Annotation text cannot be empty"),
  type: AnnotationTypeSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const CreateAnnotationSchema = ScoreAnnotationSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type CreateAnnotationInput = z.infer<typeof CreateAnnotationSchema>;
