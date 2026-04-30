"""
YOLO-based instrument detector placeholder.
Full implementation planned for a future phase.
"""

from dataclasses import dataclass
from pathlib import Path


@dataclass
class Detection:
    label: str
    confidence: float
    bbox: tuple[float, float, float, float]  # x1, y1, x2, y2


class InstrumentDetector:
    """
    Wrapper around a YOLO model for detecting instruments, hands, and frets.
    Not yet implemented — placeholder for future development.
    """

    def __init__(self, weights_path: Path | None = None) -> None:
        self.weights_path = weights_path
        self._model = None

    def load(self) -> None:
        raise NotImplementedError(
            "YOLO detector not yet implemented. "
            "See ml/yolo/README.md for the roadmap."
        )

    def detect(self, image_path: Path) -> list[Detection]:
        raise NotImplementedError("YOLO detector not yet implemented.")
