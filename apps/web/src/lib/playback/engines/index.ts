/**
 * Engine registry.
 *
 * The router picks engines based on the instrument families present in the
 * timeline. For a single-instrument score the matched engine plays everything.
 * For multi-instrument scores, each engine handles its own families.
 *
 * For MVP (Phase 1–2) the CompositeEngine is the only engine used.
 * It delegates to TonePianoEngine for keyboard instruments and
 * SoundFontEngine for everything else (even if SoundFont is currently a stub).
 */

export { TonePianoEngine } from "./TonePianoEngine";
export { ToneSamplerEngine } from "./ToneSamplerEngine";
export { SoundFontEngine } from "./SoundFontEngine";
export { AlphaTabPracticeEngine } from "./AlphaTabPracticeEngine";
