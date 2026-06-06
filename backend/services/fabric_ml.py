"""
Fabric ML Analysis Orchestrator — v0.002

Runs the full Inspectra AI v0.002 pipeline:
  1. Image quality assessment
  2. Fiber composition classification + blend % estimation
  3. Contamination detection
  4. Cotton quality grading (uses existing CV metrics)
  5. CSP prediction stability testing (10 augmentations)
  6. Attention / saliency heatmap generation
  7. AI report text generation (template-based, no external API)

All processing is CPU-only, zero external dependencies beyond
OpenCV, NumPy, scikit-image, and SciPy.
"""

import time
import uuid

from .image_quality import ImageQualityAssessor
from .fiber_classifier import FiberClassifier
from .contamination_detector import ContaminationDetector
from .material_analyzer import MaterialAnalyzer
from .stability_tester import StabilityTester
from .attention_map import AttentionMapGenerator
from .report_writer import ReportWriter


class FabricMLAnalyzer:
    def __init__(self):
        self._iq = ImageQualityAssessor()
        self._fiber = FiberClassifier()
        self._contam = ContaminationDetector()
        self._cv = MaterialAnalyzer()
        self._stability = StabilityTester()
        self._heatmap = AttentionMapGenerator()
        self._writer = ReportWriter()

    def analyze(
        self,
        image_bytes: bytes,
        lot_id: str = "SINGLE",
        mill_name: str = "",
        operator: str = "MMN",
    ) -> dict:
        t0 = time.perf_counter()

        # ── 1. Image quality check ────────────────────────────────────
        iq_result = self._iq.assess(image_bytes)

        # ── 2. CV metrics (backward compat) ──────────────────────────
        cv_result = self._cv.analyze(image_bytes, test_id="S1")

        # ── 3. Fiber composition + blend % ───────────────────────────
        fiber_result = self._fiber.classify(image_bytes)
        blend = fiber_result["blend_percentage"]

        # ── 4. Contamination detection ───────────────────────────────
        contam_result = self._contam.detect(image_bytes)

        # ── 5. Quality grade (enhanced from CV + fiber features) ─────
        cv_grade = cv_result.get("grade", "C")
        cv_score = cv_result.get("quality_score", 60.0)

        # Boost score slightly for high-cotton content (natural = higher quality potential)
        cotton_bonus = (blend["cotton"] - 50.0) / 100.0 * 5.0 if blend["cotton"] > 50 else 0
        enhanced_score = round(min(cv_score + cotton_bonus, 100), 1)

        grade_map = [(90, "A"), (75, "B"), (55, "C"), (0, "D")]
        enhanced_grade = next((g for thresh, g in grade_map if enhanced_score >= thresh), "D")

        quality_grade = {
            "grade": enhanced_grade,
            "score": enhanced_score,
            "confidence": min(int(fiber_result["confidence"] * 0.7 + 30), 95),
            "label": {"A": "Premium", "B": "Good", "C": "Standard", "D": "Below Standard"}.get(
                enhanced_grade, "Unknown"
            ),
        }

        # ── 6. Stability test ─────────────────────────────────────────
        stability_result = self._stability.test(image_bytes)

        # ── 7. Attention heatmap ──────────────────────────────────────
        heatmap_b64 = self._heatmap.generate(image_bytes)

        # ── 8. Report text ────────────────────────────────────────────
        full_analysis = {
            "fiber_composition": fiber_result,
            "blend_percentage": blend,
            "quality_grade": quality_grade,
            "contamination": contam_result,
            "stability": stability_result,
            "image_quality": iq_result,
        }
        report_text = self._writer.generate(full_analysis)

        elapsed = int((time.perf_counter() - t0) * 1000)
        analysis_id = f"FAB-{uuid.uuid4().hex[:10].upper()}"

        return {
            "analysis_id": analysis_id,
            "version": "v0.002",
            "timestamp": time.strftime("%d/%m/%Y %H:%M:%S", time.gmtime()),
            "report_meta": {
                "lot_id": lot_id,
                "mill_name": mill_name,
                "operator": operator,
                "serial_no": str(uuid.uuid4().int)[:7],
            },
            # ── New ML results ────────────────────────────────────────
            "image_quality": iq_result,
            "fiber_composition": {
                "primary_type": fiber_result["primary_type"],
                "confidence": fiber_result["confidence"],
                "probabilities": fiber_result["probabilities"],
                "method": fiber_result["method"],
            },
            "blend_percentage": blend,
            "quality_grade": quality_grade,
            "contamination": contam_result,
            "stability": stability_result,
            "attention_heatmap_b64": heatmap_b64,
            "report_text": report_text,
            # ── Backward-compat CV fields ─────────────────────────────
            "cv_metrics": cv_result.get("metrics", {}),
            "verdict": cv_result.get("verdict", "PASS"),
            "grade": enhanced_grade,
            "quality_score": enhanced_score,
            "findings": cv_result.get("findings", []),
            "processing_ms": elapsed,
        }
