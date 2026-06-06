---
name: CSP ML Predictor
description: Lea Strength Tester ML model in backend/services/csp_ml_predictor.py — performance and formula notes
---

# CSP ML Predictor

## Lea Strength Formula (from TextileLearner.net)
CSP = Ne (English count) × Lea Breaking Strength (lbs)
One lea = 120 yards (80 turns on 1.5-yard reel).
Standards: IS:1671, ASTM D1578-86, BS 2043.

Empirical conversion: Lea_lbs ≈ STR(g/tex) × 0.0447 × √Ne × maturity × spin_mod

## Performance constraints
**Critical:** `extract_features()` with original Gabor bank (21×21 kernel, 8 orientations × 4 scales) takes **878ms**. Must resize input to 128×128 and use 11×11 kernels with 4 orientations × 2 scales → **56ms**.

**Why:** The orientation detection loop is the bottleneck. Two Gabor loops in the function, both must be optimized.

## Training
- 800 synthetic samples (not more — keeps training to ~5s)
- GBR: 60 estimators; RF: 60 estimators; Bootstrap: 10 sub-models × 30 trees
- Runs in a background daemon thread at server startup; non-blocking fallback if not ready
- DO NOT call `get_predictor()` at module scope in router.py — use a background thread

## Model accuracy
- Held-out R² ≈ 0.74 on synthetic validation set
- Agreement with classical CV varies (real fabric images may diverge — expected)
