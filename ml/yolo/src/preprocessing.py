"""
Video frame extraction and image preprocessing placeholder.
Full implementation planned for a future phase.
"""

from pathlib import Path
from dataclasses import dataclass


@dataclass
class Frame:
    index: int
    timestamp_ms: float
    path: Path


def extract_frames(
    video_path: Path,
    output_dir: Path,
    fps: float = 1.0,
) -> list[Frame]:
    """
    Extract frames from a video at the specified FPS rate.
    Placeholder — requires OpenCV (cv2) to be installed.
    """
    raise NotImplementedError(
        "Frame extraction not yet implemented. "
        "Install opencv-python and implement this function."
    )
