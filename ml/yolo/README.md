# YOLO Vision Module

This module will contain YOLO-based computer vision for ScoreStudio.

## Planned Tasks

- **Frame extraction** — extract frames from tutorial videos at key timestamps
- **Hand/finger detection** — detect hand and finger positions on the instrument
- **Fret/key detection** — identify which fret or piano key is being pressed
- **Instrument region detection** — locate the instrument in the frame
- **Score alignment** — align detected performance with score measures

## Files (Planned)

| File | Description |
|------|-------------|
| `src/detector.py` | YOLO inference wrapper |
| `src/preprocessing.py` | Frame extraction and image preprocessing |
| `scripts/train.py` | Model training script |
| `scripts/infer.py` | Run inference on a video or image |
| `scripts/evaluate.py` | Evaluate model performance |
| `configs/` | YOLO config files (dataset paths, hyperparameters) |
| `weights/` | Model weights — **not committed to git** |

## Setup (Future)

```bash
pip install ultralytics opencv-python torch
```

## Notes

- Do not commit `.pt`, `.pth`, `.onnx`, or `.ckpt` files
- Store weights on Hugging Face Hub or S3
