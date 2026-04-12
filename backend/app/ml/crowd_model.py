from __future__ import annotations

import math
from collections import Counter


class CrowdDetector:
    def _extract_features(self, image_bytes: bytes) -> tuple[float, float, float]:
        if not image_bytes:
            return 0.35, 0.55, 0.0

        sample = image_bytes[:4096]
        counts = Counter(sample)
        entropy = 0.0
        total = len(sample)
        for count in counts.values():
            probability = count / total
            entropy -= probability * math.log2(probability)

        normalized_entropy = min(1.0, entropy / 8.0)
        mean_value = sum(sample) / (255.0 * total)
        variance = sum((byte / 255.0 - mean_value) ** 2 for byte in sample) / total
        texture = min(1.0, variance * 3.0)
        return normalized_entropy, mean_value, texture

    def predict_occupancy(self, image_bytes: bytes) -> float:
        entropy, brightness, texture = self._extract_features(image_bytes)
        score = 0.45 * entropy + 0.35 * (1.0 - brightness) + 0.20 * texture
        occupancy = 15.0 + (score * 85.0)
        return round(min(100.0, max(0.0, occupancy)), 2)


crowd_detector = CrowdDetector()
