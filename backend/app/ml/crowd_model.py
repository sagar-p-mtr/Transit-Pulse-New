from __future__ import annotations

import cv2
import numpy as np
import tensorflow as tf


class CrowdDetector:
    def __init__(self) -> None:
        tf.random.set_seed(42)
        self.model = tf.keras.Sequential(
            [
                tf.keras.layers.Input(shape=(2,)),
                tf.keras.layers.Dense(8, activation="relu"),
                tf.keras.layers.Dense(1, activation="sigmoid"),
            ]
        )
        self.model.compile(optimizer="adam", loss="mse")
        self._train_bootstrap_model()

    def _train_bootstrap_model(self) -> None:
        x = np.random.rand(200, 2).astype(np.float32)
        y = (0.75 * x[:, 0] + 0.25 * (1.0 - x[:, 1])).reshape(-1, 1)
        self.model.fit(x, y, epochs=25, verbose=0)

    def _extract_features(self, image_bytes: bytes) -> np.ndarray:
        np_bytes = np.frombuffer(image_bytes, np.uint8)
        frame = cv2.imdecode(np_bytes, cv2.IMREAD_COLOR)
        if frame is None:
            return np.array([[0.4, 0.6]], dtype=np.float32)

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        edges = cv2.Canny(gray, 80, 180)
        edge_density = float(np.mean(edges > 0))
        brightness = float(np.mean(gray) / 255.0)
        return np.array([[edge_density, brightness]], dtype=np.float32)

    def predict_occupancy(self, image_bytes: bytes) -> float:
        features = self._extract_features(image_bytes)
        score = float(self.model.predict(features, verbose=0)[0][0])
        return round(min(100.0, max(0.0, score * 100.0)), 2)


crowd_detector = CrowdDetector()
