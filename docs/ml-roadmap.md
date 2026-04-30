# ML Roadmap

## Current Status

ML is **not part of the MVP**. The `ml/` directory contains placeholder code and documentation only.

No model training, inference, or data collection is implemented yet.

## Planned Modules

### 1. YOLO Computer Vision (`ml/yolo/`)

**Goal:** Detect instruments, hands, fingers, and fret positions from video frames.

**Use cases:**
- Identify which fret is being played in a guitar lesson video
- Detect left-hand finger positions on a piano keyboard
- Locate the instrument region in a wide-angle shot

**Stack:** Python, [Ultralytics YOLOv8+](https://github.com/ultralytics/ultralytics), OpenCV, PyTorch

**Pipeline:**
1. Extract frames from tutorial video at key timestamps
2. Run YOLO inference on each frame
3. Map detected positions to note/fret labels
4. Align detected events with score measures

**Data requirements:**
- Labeled dataset of guitar/piano performance videos
- Frame-level annotations (bounding boxes + labels)
- Potential sources: Roboflow, custom recording sessions

### 2. Audio Analysis (`ml/audio/`)

**Goal:** Extract pitch, onset, and timing information from audio to align with score.

**Stack:** Python, librosa, basic-pitch (Spotify), music21

**Pipeline:**
1. Extract audio from video or accept audio file upload
2. Detect onset times and pitches
3. Match detected notes to score positions
4. Generate a time-to-measure alignment map

### 3. Video-to-Score Pipeline

**Goal:** Given a tutorial video URL, produce a synchronized score + annotation set.

**Pipeline:**
1. Download and extract audio/video
2. Run audio transcription → MIDI → MusicXML
3. Run YOLO on video frames → technique annotations
4. Align video timestamps to score measures
5. Surface annotations in the ScoreStudio annotation panel

## Model Weight Storage

Model weights must **never** be committed to this repository.

Approved storage locations:
- [Hugging Face Hub](https://huggingface.co)
- Google Drive (for team sharing)
- AWS S3 or GCS
- GitHub Releases (for versioned checkpoints)
- Weights & Biases artifacts
- Roboflow (for datasets + weights)

The `ml/**/weights/` directories contain only `.gitkeep` files.

## Timeline

| Phase | Work |
|-------|------|
| MVP (now) | No ML — score viewer + annotations only |
| Phase 2 | Audio analysis prototype, basic pitch detection |
| Phase 3 | YOLO integration for instrument/hand detection |
| Phase 4 | Video-to-score pipeline |
| Phase 5 | Full tutorial extraction and synchronization |
