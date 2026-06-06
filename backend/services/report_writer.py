"""
AI Report Writer — template-based professional report generation.

Produces a human-readable textile inspection narrative without any
external AI API. Uses domain-specific templates calibrated against
USTER, ICAC, and BCI documentation.
"""

from __future__ import annotations


class ReportWriter:

    def generate(self, analysis: dict) -> str:
        fiber = analysis.get("fiber_composition", {})
        blend = analysis.get("blend_percentage", {})
        quality = analysis.get("quality_grade", {})
        contamination = analysis.get("contamination", {})
        stability = analysis.get("stability", {})
        iq = analysis.get("image_quality", {})

        primary = fiber.get("primary_type", "Unknown")
        cotton_pct = blend.get("cotton", 0)
        poly_pct = blend.get("polyester", 0)
        lycra_pct = blend.get("lycra", 0)
        grade = quality.get("grade", "N/A")
        grade_score = quality.get("score", 0)
        contam_level = contamination.get("level", "Unknown")
        stability_score = stability.get("stability_score", 0)
        stab_status = stability.get("status", "Unknown")

        # ── Composition sentence ──────────────────────────────────────
        if cotton_pct >= 95:
            composition_text = f"pure cotton ({cotton_pct:.1f}% cotton)"
        elif poly_pct >= 95:
            composition_text = f"pure polyester ({poly_pct:.1f}% polyester)"
        elif lycra_pct >= 5:
            composition_text = (
                f"a cotton–polyester–lycra blend (estimated {cotton_pct:.1f}% cotton, "
                f"{poly_pct:.1f}% polyester, {lycra_pct:.1f}% lycra)"
            )
        else:
            composition_text = (
                f"a cotton–polyester blend (estimated {cotton_pct:.1f}% cotton, "
                f"{poly_pct:.1f}% polyester)"
            )

        # ── Quality sentence ──────────────────────────────────────────
        grade_desc = {
            "A": "premium quality — suitable for high-end apparel and fine textile applications",
            "B": "good quality — suitable for standard apparel production",
            "C": "acceptable quality — suitable for commodity textile production",
            "D": "below standard — additional inspection or blending recommended",
        }.get(grade, "undetermined quality")

        # ── Contamination sentence ────────────────────────────────────
        contam_map = {
            "None": "no contamination was detected",
            "Low": "contamination is minimal and within acceptable limits",
            "Moderate": "moderate contamination is present — cleaning recommended before processing",
            "High": "significant contamination detected — sorting and cleaning required",
        }
        contam_text = contam_map.get(contam_level, "contamination status is undetermined")

        types_found = contamination.get("types_found", [])
        if types_found:
            contam_text += f" ({', '.join(types_found)} identified)"

        # ── Stability sentence ────────────────────────────────────────
        if stability_score >= 90:
            stab_text = f"prediction stability is excellent at {stability_score:.1f}% across 10 augmented variants"
        elif stability_score >= 80:
            stab_text = f"prediction stability is good at {stability_score:.1f}%"
        elif stability_score >= 60:
            stab_text = (
                f"prediction stability is marginal ({stability_score:.1f}%) — "
                "a higher-resolution image may improve accuracy"
            )
        else:
            stab_text = (
                f"prediction stability is low ({stability_score:.1f}%) — "
                "manual laboratory verification is strongly recommended"
            )

        # ── IQ note ───────────────────────────────────────────────────
        iq_status = iq.get("status", "")
        iq_note = ""
        if "Rejected" in iq_status or "Low" in iq_status:
            iq_note = (
                " Note: image quality was flagged as suboptimal; results may not reflect "
                "true fiber composition. Retaking the photo in better lighting is advised."
            )

        # ── Compose ───────────────────────────────────────────────────
        report = (
            f"This textile sample has been classified as {composition_text}. "
            f"The overall quality grade is {grade} ({grade_desc}), with a composite quality "
            f"score of {grade_score:.1f}/100. "
            f"Contamination analysis indicates {contam_text}. "
            f"Regarding measurement reliability, {stab_text}."
            f"{iq_note}"
        )

        # Append recommendation
        if stability.get("flag_manual_review"):
            report += (
                " RECOMMENDATION: Manual laboratory testing (ASTM D629 fiber blend analysis) "
                "is recommended before finalising production decisions."
            )
        elif grade in ("A", "B") and contam_level in ("None", "Low"):
            report += " RECOMMENDATION: Sample is approved for production."
        elif grade == "C":
            report += " RECOMMENDATION: Sample meets minimum standards; monitor quality through production."
        else:
            report += " RECOMMENDATION: Further inspection required before production clearance."

        return report
