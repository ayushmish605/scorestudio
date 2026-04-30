# Changelog

All notable work completed in ScoreStudio to date is documented here.

This changelog is grouped by capability area so it is easier to track what exists today, what was stabilized, and what is scaffolded for future phases.

## Monorepo and Foundation

- Initialized pnpm workspace + Turborepo monorepo layout with `apps/`, `packages/`, `ml/`, and `docs/`.
- Set up frontend app (`apps/web`) using Next.js + React + TypeScript + Tailwind.
- Set up backend app (`apps/api`) using FastAPI.
- Added shared package scaffolding for types and cross-app reuse.
- Established renderer abstraction to keep score rendering decoupled from playback/annotations.

## Rendering Pipeline and Score Interaction

- Integrated Verovio (WASM) as the primary notation renderer.
- Added robust Verovio toolkit initialization (`toolkit.ts`) with dynamic import and runtime-ready waiting.
- Enabled Next.js WebAssembly compatibility and browser fallbacks in `next.config.ts`.
- Implemented measure extraction from rendered SVG (`extractMeasures.ts`).
- Implemented full-measure hit areas by injecting transparent SVG rects into each Verovio measure group.
- Fixed measure hover/click behavior so interaction works in full rectangular measure space (not only over noteheads).
- Added unified visual states for measure hover, selection, and playback using injected hit-area rects.
- Preserved compatibility with lyrics rendering from MEI content.
- Added compatibility for chord rendering in MEI via `<chord>` and chord symbols via `<harm>`.

## Annotation Experience

- Added measure-targeted annotation flow with stable score identifiers.
- Preserved annotation decoupling from renderer and playback internals.
- Retained local-storage annotation persistence for prototype phase.

## Playback Architecture

- Implemented canonical `PlaybackTimeline` model as renderer-independent playback source of truth.
- Added core playback types:
  - `ScoreTarget`
  - `PlaybackEvent`
  - `TempoEvent`
  - `DynamicEvent`
  - `MeasureTimeMapEntry`
  - `PlaybackTimeline`
- Implemented pluggable `PlaybackEngine` interface with play/pause/stop/seek/tempo/loop/mute/solo lifecycle.
- Wired playback callbacks for UI sync:
  - `onTimeUpdate`
  - `onMeasureChange`
  - `onNoteStart`
  - `onPlaybackStateChange`

## Playback Engines

- Added and stabilized `TonePianoEngine`.
- Added and stabilized `ToneSamplerEngine` (drum/percussion path).
- Implemented `SoundFontEngine` from stub to functional engine using Tone poly-synth fallback (non-keyboard families now produce audio).
- Added alphaTab practice-mode scaffolding for future guitar/ukulele tab workflows.
- Maintained engine swappability and family-based routing.

## Timing System and Simultaneous-Notes Bug Fix

- Added cross-checked timing test harness (`apps/web/scripts/test-timing.mjs`) to compare:
  - Verovio timemap output
  - Manual MEI-derived fallback timing
- Validated timing behavior across demo and library scores.
- Refactored timeline building to prefer Verovio timemap as canonical timing source.
- Kept manual timing fallback path in place for resiliency.
- Removed obsolete timing module after consolidation (`timingExtractor.ts` pruned).
- Added timeline diagnostics/logging to expose event onset/duration scheduling and aid regression triage.
- Fixed specific meter/rest edge-case content that caused disagreement in 3/8 test material.

## Playback UI and Cursor Improvements

- Implemented playback-cursor DOM path using direct style updates for smoother UI sync.
- Reworked cursor to track active measure geometry from rendered score region.
- Upgraded cursor behavior to support simultaneous multi-staff measure activity.
- Cursor now spans top-to-bottom active region union rather than a single overly tall system line.
- Added Noteflight/MuseScore-inspired cursor styling updates.
- Improved playback highlight updates to reflect all concurrently active measures, not only one.

## Score Loading and Upload Pipeline

- Fixed demo-score loading failures related to Verovio initialization/runtime handling.
- Improved multi-format file loading flow with support for formats aligned with Verovio/import toolchain and MIDI utility usage.
- Added safeguards for parser fallbacks and timeline creation even when note-level timing is partially unavailable.

## Library, Repertoire, and Test Content

- Added score-library manifest and frontend drawer for browsing/selecting scores.
- Expanded library with multiple songs and richer notation examples (lyrics, repeats, multi-staff arrangements).
- Extended demo score content (longer form, additional parts, repeat structure).
- Added diversified instrumentation examples for edge-case testing (including strings, brass, guitar/ukulele-oriented material, and percussion pathways).
- Added chord-bearing examples (both harmonic symbols and simultaneous chord notes).

## Dependency and Compatibility Work

- Updated and pinned packages to latest *compatible* versions (instead of unsafe blanket latest upgrades).
- Resolved Verovio typing and import interop issues.
- Resolved Tone.js interop and API-shape mismatches for selected version line.
- Resolved build/runtime issues around module fallbacks and stale build artifacts.
- Added lint/config compatibility adjustments for project toolchain versions.

## Quality, Pruning, and Stability

- Removed redundant/obsolete code paths after timing and playback refactors.
- Added focused diagnostics in timeline/engine paths for regression visibility.
- Repeatedly validated with TypeScript checks and lint scans after substantive edits.
- Preserved modular boundaries:
  - rendering
  - timeline parsing
  - playback engines
  - annotation targeting/storage

## Current State Snapshot

At this point the project includes:

- Verovio-based interactive score rendering with measure-level click/hover regions.
- Annotation workflow linked to stable measure/note targets.
- Canonical timeline-based playback architecture with swappable engines.
- Functional playback UI controls with active-note and active-measure synchronization.
- Multi-score library browsing/loading and enriched MEI test corpus.
- A reproducible timing-comparison harness to validate timemap correctness.

## Known Follow-ups / Planned Enhancements

- Implement true sampled/SoundFont instrument playback for higher-fidelity timbres across orchestral families.
- Add advanced expressive playback interpretation:
  - hairpins
  - slurs
  - articulation-specific duration shaping
  - pedal behavior
  - rubato/tempo ramps
- Expand per-part engine multiplexing for mixed-instrument scores.
- Continue broadening stress-test repertoire and notation edge cases.

