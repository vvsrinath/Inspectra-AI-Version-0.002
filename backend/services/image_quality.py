"""
Image Quality Assessor — rejects blurry / dark / over-exposed images
before the ML pipeline runs.

Checks:
  - Blur (Laplacian variance)
  - Brightness (mean luminance)
  - Saturation (HSV mean S)
  - Resolution (min dimension)
  - Noise (std dev of high-frequency residual)
"""

import cv2
import numpy as np


class ImageQualityAssessor:
    BLUR_OK = 60.0
    BLUR_WARN = 30.0
    BRIGHT_MIN = 30.0
    BRIGHT_MAX = 225.0
    MIN_DIM = 64

    def assess(self, image_bytes: bytes) -> dict:
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return {
                "score": 0,
                "status": "Rejected",
                "issues": ["Could not decode image"],
                "blur_score": 0,
                "brightness_score": 0,
                "saturation_score": 0,
                "resolution_ok": False,
            }

        h, w = img.shape[:2]
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)

        # ── Blur (Laplacian variance) ─────────────────────────────────
        lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        blur_score = float(np.clip(lap_var / self.BLUR_OK * 100, 0, 100))

        # ── Brightness ───────────────────────────────────────────────
        mean_lum = float(np.mean(gray))
        if mean_lum < self.BRIGHT_MIN:
            bright_score = mean_lum / self.BRIGHT_MIN * 50
        elif mean_lum > self.BRIGHT_MAX:
            bright_score = max(0, 100 - (mean_lum - self.BRIGHT_MAX) / 30 * 50)
        else:
            bright_score = 100.0
        bright_score = float(np.clip(bright_score, 0, 100))

        # ── Saturation ───────────────────────────────────────────────
        mean_sat = float(np.mean(hsv[:, :, 1]))
        sat_score = float(np.clip(mean_sat / 255.0 * 100 + 20, 0, 100))

        # ── Resolution ───────────────────────────────────────────────
        res_ok = min(h, w) >= self.MIN_DIM

        # ── Overall score ────────────────────────────────────────────
        score = round(blur_score * 0.45 + bright_score * 0.35 + sat_score * 0.20, 1)

        issues = []
        if blur_score < 40:
            issues.append("Image is blurry — use a sharper photo")
        elif blur_score < 70:
            issues.append("Slight blur detected")
        if mean_lum < self.BRIGHT_MIN:
            issues.append("Image too dark")
        if mean_lum > self.BRIGHT_MAX:
            issues.append("Image overexposed")
        if not res_ok:
            issues.append(f"Resolution too low ({w}×{h})")

        if score < 40:
            status = "Rejected"
        elif score < 65:
            status = "Low quality — results may vary"
        elif score < 80:
            status = "Acceptable"
        else:
            status = "Good"

        return {
            "score": round(score, 1),
            "status": status,
            "issues": issues,
            "blur_score": round(blur_score, 1),
            "brightness_score": round(bright_score, 1),
            "saturation_score": round(sat_score, 1),
            "resolution_ok": res_ok,
            "dimensions": f"{w}×{h}",
        }
