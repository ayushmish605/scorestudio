# Annotation Model

## What Is an Annotation?

An annotation is a user-authored note attached to a specific measure in a score. Annotations capture:

- **Performance tips** — fingering, articulation, dynamics
- **Theory observations** — chord analysis, harmonic function
- **Technique notes** — bowing, picking, pedaling
- **Questions** — things the learner wants to revisit
- **General notes** — freeform observations

## Data Model

```ts
type ScoreAnnotation = {
  id: string;           // UUID
  scoreId: string;      // which score this belongs to
  measureId: string;    // which measure (Verovio SVG element ID)
  text: string;         // annotation content
  type: AnnotationType; // "note" | "technique" | "theory" | "performance" | "question"
  createdAt: string;    // ISO 8601
  updatedAt: string;    // ISO 8601
};
```

## Measure IDs

Measure IDs come directly from Verovio's SVG output, which mirrors the `xml:id` attributes in MEI files. For MEI input, these are stable and deterministic. For MusicXML input, Verovio generates IDs from measure numbers.

A typical Verovio measure element in SVG:

```html
<g class="measure" id="measure-1">
  <!-- note elements -->
</g>
```

## Storage Approach

### Current: localStorage

During the prototype phase, annotations are stored in the browser's `localStorage`:

```
Key:   scorestudio:annotations:{scoreId}
Value: JSON array of ScoreAnnotation[]
```

Functions in `apps/web/src/lib/storage/localAnnotations.ts`:

| Function | Description |
|----------|-------------|
| `loadAnnotations(scoreId)` | Load all annotations for a score |
| `saveAnnotations(scoreId, annotations)` | Persist the full list |
| `upsertAnnotation(scoreId, annotation)` | Add or update one annotation |
| `deleteAnnotation(scoreId, annotationId)` | Remove one annotation |
| `getAnnotationsForMeasure(scoreId, measureId)` | Filter by measure |

### Future: API + Database

The FastAPI backend already has the annotation endpoints:

```
GET  /scores/{id}/annotations
POST /scores/{id}/annotations
PATCH /scores/{id}/annotations/{annId}
DELETE /scores/{id}/annotations/{annId}
```

The migration path:
1. Replace `localAnnotations.ts` calls with API calls
2. Add PostgreSQL/Supabase persistence in the backend
3. Add user authentication so annotations are user-specific
4. Add optimistic updates in the frontend for responsiveness

## Validation

`packages/shared/src/schemas/annotationSchema.ts` provides Zod schemas for runtime validation, usable in both the frontend and the backend.
