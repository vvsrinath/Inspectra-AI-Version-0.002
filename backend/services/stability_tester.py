"""
CSP / Prediction Stability Tester

Generates 10 augmented variants of the input image, runs the fiber classifier
on each, then computes a stability score based on blend-percentage variation.

Augmentations (based on industrial HVI repeatability studies):
  1. Original
  2. Brightness +5 %
  3. Brightness -5 %
  4. Contrast +8 %
  5. Contrast -8 %
  6. Rotation +3°
  7. Rotation -3°
  8. Zoom in  +5 %
  9. Zoom out -5 %
  10. Slight Gaussian blur (σ=1)

Stability = 100 - CV%(cotton_pct across 10 runs)
Flag for manual review if stability < 80.
"""

import cv2
import numpy as np
from .fiber_classifier import FiberClassifier

N_RUNS = 10
MANUAL_REVIEW_THRESHOLD = 80.0


class StabilityTester:
    def __init__(self):
        self._clf = FiberClassifier()

    def test(self, image_bytes: bytes) -> dict:
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return self._empty()

        variants = self._generate_variants(img)

        cotton_vals, polyester_vals, lycra_vals = [], [], []
        type_votes: dict[str, int] = {}
        run_data = []

        for i, variant in enumerate(variants):
            _, buf = cv2.imencode(".jpg", variant, [cv2.IMWRITE_JPEG_QUALITY, 92])
            result = self._clf.classify(buf.tobytes())
            blend = result["blend_percentage"]

            c = blend["cotton"]
            p = blend["polyester"]
            l = blend["lycra"]
            t = result["primary_type"]

            cotton_vals.append(c)
            polyester_vals.append(p)
            lycra_vals.append(l)
            type_votes[t] = type_votes.get(t, 0) + 1

            run_data.append({
                "run": i + 1,
                "augmentation": _AUG_NAMES[i],
                "cotton_pct": round(c, 1),
                "polyester_pct": round(p, 1),
                "lycra_pct": round(l, 1),
                "type": t,
            })

        cotton_arr = np.array(cotton_vals)
        poly_arr = np.array(polyester_vals)

        cotton_mean = float(np.mean(cotton_arr))
        cotton_std = float(np.std(cotton_arr))
        cotton_cv = float(cotton_std / cotton_mean * 100) if cotton_mean > 0 else 0

        # Stability = inversely proportional to CV%
        stability = float(np.clip(100 - cotton_cv * 1.5, 0, 100))

        grade_consistent = sum(1 for r in run_data if r["type"] == max(type_votes, key=type_votes.get))
        flag_review = stability < MANUAL_REVIEW_THRESHOLD

        return {
            "stability_score": round(stability, 1),
            "status": "Stable" if stability >= 80 else ("Marginal" if stability >= 60 else "Unstable"),
            "flag_manual_review": flag_review,
            "augmentation_count": N_RUNS,
            "cotton_pct_mean": round(cotton_mean, 1),
            "cotton_pct_cv": round(cotton_cv, 1),
            "cotton_pct_range": [round(float(cotton_arr.min()), 1), round(float(cotton_arr.max()), 1)],
            "polyester_pct_mean": round(float(np.mean(poly_arr)), 1),
            "grade_consistency": grade_consistent,
            "consensus_type": max(type_votes, key=type_votes.get),
            "runs": run_data,
            "note": (
                "Manual review recommended — prediction varies across augmentations."
                if flag_review else
                "Prediction is stable across augmentation variants."
            ),
        }

    # ── Augmentation generators ───────────────────────────────────────────────

    def _generate_variants(self, img: np.ndarray) -> list:
        h, w = img.shape[:2]
        variants = [img.copy()]

        # Brightness ±5%
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
        v_bright = np.clip(hsv[:, :, 2] * 1.05, 0, 255)
        v_dark = np.clip(hsv[:, :, 2] * 0.95, 0, 255)
        bright_up = hsv.copy(); bright_up[:, :, 2] = v_bright
        bright_dn = hsv.copy(); bright_dn[:, :, 2] = v_dark
        variants.append(cv2.cvtColor(bright_up.astype(np.uint8), cv2.COLOR_HSV2BGR))
        variants.append(cv2.cvtColor(bright_dn.astype(np.uint8), cv2.COLOR_HSV2BGR))

        # Contrast ±8%
        variants.append(np.clip(img.astype(np.float32) * 1.08, 0, 255).astype(np.uint8))
        variants.append(np.clip(img.astype(np.float32) * 0.92, 0, 255).astype(np.uint8))

        # Rotation ±3°
        M_cw = cv2.getRotationMatrix2D((w / 2, h / 2), 3, 1.0)
        M_cc = cv2.getRotationMatrix2D((w / 2, h / 2), -3, 1.0)
        variants.append(cv2.warpAffine(img, M_cw, (w, h)))
        variants.append(cv2.warpAffine(img, M_cc, (w, h)))

        # Zoom ±5% (center crop / pad)
        d = int(min(h, w) * 0.05)
        cropped = img[d:h - d, d:w - d]
        variants.append(cv2.resize(cropped, (w, h)))
        padded = cv2.copyMakeBorder(img, d, d, d, d, cv2.BORDER_REFLECT)
        variants.append(cv2.resize(padded, (w, h)))

        # Slight Gaussian blur (σ=1)
        variants.append(cv2.GaussianBlur(img, (3, 3), 1))

        return variants[:N_RUNS]

    def _empty(self) -> dict:
        return {
            "stability_score": 0,
            "status": "Unknown",
            "flag_manual_review": True,
            "augmentation_count": 0,
            "runs": [],
            "note": "Could not decode image.",
        }


_AUG_NAMES = [
    "Original",
    "Brightness +5%",
    "Brightness −5%",
    "Contrast +8%",
    "Contrast −8%",
    "Rotation +3°",
    "Rotation −3°",
    "Zoom +5%",
    "Zoom −5%",
    "Gaussian blur σ=1",
]
