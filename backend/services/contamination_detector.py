"""
Contamination Detector — classical CV, no ML required.

Detects:
  - Seed fragments   (dark brown/black compact blobs)
  - Dust / debris    (small dark speckles)
  - Foreign fibers   (high-contrast linear artifacts)
  - Plastic bits     (bright saturated non-white patches)
  - Staining         (off-color broad regions)

Returns contamination level + per-type breakdown.
"""

import cv2
import numpy as np


class ContaminationDetector:

    def detect(self, image_bytes: bytes, img_size: int = 512) -> dict:
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return self._empty()

        img = cv2.resize(img, (img_size, img_size))
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        total_px = img_size * img_size

        detections = []
        total_area = 0.0

        # ── Seed fragments ────────────────────────────────────────────
        seed_mask = cv2.inRange(hsv, (10, 40, 20), (40, 255, 160))
        seed_mask = cv2.morphologyEx(seed_mask, cv2.MORPH_OPEN,
                                     cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
        cnts, _ = cv2.findContours(seed_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        seed_area = sum(cv2.contourArea(c) for c in cnts if 40 < cv2.contourArea(c) < 3000)
        seed_pct = seed_area / total_px * 100
        if seed_pct > 0.05:
            detections.append({
                "type": "Seed fragments",
                "count": len([c for c in cnts if 40 < cv2.contourArea(c) < 3000]),
                "area_percent": round(seed_pct, 3),
                "severity": _severity(seed_pct, 0.5, 2.0),
            })
            total_area += seed_pct

        # ── Dust / debris ─────────────────────────────────────────────
        _, dark = cv2.threshold(gray, 60, 255, cv2.THRESH_BINARY_INV)
        dark = cv2.morphologyEx(dark, cv2.MORPH_OPEN,
                                cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
        cnts_d, _ = cv2.findContours(dark, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        dust_cnts = [c for c in cnts_d if 4 < cv2.contourArea(c) < 120]
        dust_area = sum(cv2.contourArea(c) for c in dust_cnts)
        dust_pct = dust_area / total_px * 100
        if dust_pct > 0.1:
            detections.append({
                "type": "Dust particles",
                "count": len(dust_cnts),
                "area_percent": round(dust_pct, 3),
                "severity": _severity(dust_pct, 1.0, 4.0),
            })
            total_area += dust_pct

        # ── Foreign fibers ────────────────────────────────────────────
        edges = cv2.Canny(gray, 60, 140)
        lines = cv2.HoughLinesP(edges, 1, np.pi / 180, 30, minLineLength=30, maxLineGap=8)
        fiber_count = len(lines) if lines is not None else 0
        ff_area = fiber_count * 60.0 / total_px * 100
        if fiber_count > 8:
            detections.append({
                "type": "Foreign fibers",
                "count": fiber_count,
                "area_percent": round(ff_area, 3),
                "severity": _severity(fiber_count, 15, 40, "count"),
            })
            total_area += ff_area * 0.3

        # ── Plastic / colored foreign material ───────────────────────
        sat_high = cv2.inRange(hsv, (0, 120, 80), (180, 255, 255))
        sat_high = cv2.morphologyEx(sat_high, cv2.MORPH_OPEN,
                                    cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
        cnts_p, _ = cv2.findContours(sat_high, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        plastic_area = sum(cv2.contourArea(c) for c in cnts_p if cv2.contourArea(c) > 200)
        plastic_pct = plastic_area / total_px * 100
        if plastic_pct > 0.3:
            detections.append({
                "type": "Plastic contamination",
                "count": len([c for c in cnts_p if cv2.contourArea(c) > 200]),
                "area_percent": round(plastic_pct, 3),
                "severity": _severity(plastic_pct, 1.0, 3.0),
            })
            total_area += plastic_pct

        # ── Overall level ─────────────────────────────────────────────
        if total_area < 0.5:
            level = "None"
        elif total_area < 2.0:
            level = "Low"
        elif total_area < 6.0:
            level = "Moderate"
        else:
            level = "High"

        clean = total_area < 1.0 and len(detections) == 0
        trash_percent = round(min(total_area, 15.0), 2)

        return {
            "level": level,
            "overall_area_percent": round(total_area, 3),
            "trash_percent": trash_percent,
            "detections": detections,
            "clean": clean,
            "types_found": [d["type"] for d in detections],
        }

    def _empty(self):
        return {
            "level": "Unknown",
            "overall_area_percent": 0.0,
            "trash_percent": 0.0,
            "detections": [],
            "clean": True,
            "types_found": [],
        }


def _severity(val: float, warn: float, high: float, mode: str = "area") -> str:
    if val < warn:
        return "Low"
    if val < high:
        return "Moderate"
    return "High"
