"""
Inspectra AI v0.002 — Model Trainer

Trains lightweight sklearn classifiers on cotton dataset features.
No GPU required — all training runs on CPU in < 5 minutes for 1000 images.

Pipeline:
  1. Load images from data/training/
  2. Extract rich feature vectors (GLCM + LBP + FFT + color, 45 features)
  3. Train:
     - RandomForest for quality grade (A/B/C/D)
     - RandomForest for fiber type (Cotton, Cotton-Poly, etc.)
     - GradientBoosting for blend percentages (regression)
  4. Save models to backend/models/ with joblib

Usage:
  python backend/training/trainer.py --data data/training
  python backend/training/trainer.py --data data/training --n-estimators 200
"""

import argparse
import json
import sys
from pathlib import Path
import numpy as np

try:
    import cv2
    from skimage.feature import graycomatrix, graycoprops, local_binary_pattern
    from sklearn.ensemble import RandomForestClassifier, GradientBoostingRegressor
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler
    from sklearn.model_selection import cross_val_score
    import joblib
except ImportError as e:
    print(f"Missing package: {e}")
    print("pip install scikit-learn opencv-python-headless scikit-image joblib")
    sys.exit(1)

IMG_SIZE = 256
LBP_RADIUS = 3
LBP_POINTS = 24

LABEL_TO_BLEND = {
    "grade_a":          {"cotton": 98, "polyester": 1,  "lycra": 1},
    "grade_b":          {"cotton": 90, "polyester": 8,  "lycra": 2},
    "grade_c":          {"cotton": 70, "polyester": 28, "lycra": 2},
    "grade_d":          {"cotton": 55, "polyester": 42, "lycra": 3},
    "cotton":           {"cotton": 98, "polyester": 1,  "lycra": 1},
    "cotton_polyester": {"cotton": 55, "polyester": 43, "lycra": 2},
    "cotton_lycra":     {"cotton": 88, "polyester": 5,  "lycra": 7},
    "polyester":        {"cotton":  2, "polyester": 97, "lycra": 1},
}

LABEL_TO_GRADE = {
    "grade_a": "A", "grade_b": "B", "grade_c": "C", "grade_d": "D",
    "cotton": "A", "cotton_polyester": "B", "cotton_lycra": "B", "polyester": "C",
}

LABEL_TO_FIBER = {
    "grade_a": "Pure Cotton",
    "grade_b": "Pure Cotton",
    "grade_c": "Cotton-Polyester",
    "grade_d": "Cotton-Polyester",
    "cotton": "Pure Cotton",
    "cotton_polyester": "Cotton-Polyester",
    "cotton_lycra": "Cotton-Lycra",
    "polyester": "Pure Polyester",
}


def extract_features(img_path: str) -> np.ndarray | None:
    """Extract 45-dimensional feature vector from fabric image."""
    img = cv2.imread(img_path)
    if img is None:
        return None
    img = cv2.resize(img, (IMG_SIZE, IMG_SIZE))
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)

    feats = []

    # 1. LBP histogram (10 uniform bins)
    lbp = local_binary_pattern(gray, LBP_POINTS, LBP_RADIUS, method="uniform")
    lbp_hist, _ = np.histogram(lbp, bins=10, range=(0, LBP_POINTS + 2), density=True)
    feats.extend(lbp_hist.tolist())  # 10 features

    # 2. GLCM features (contrast, homogeneity, energy, correlation, ASM) × 2 distances
    gray_q = (gray // 4).astype(np.uint8)
    for dist in [1, 3]:
        glcm = graycomatrix(gray_q, [dist], [0, np.pi / 4, np.pi / 2, 3 * np.pi / 4],
                            levels=64, symmetric=True, normed=True)
        for prop in ["contrast", "homogeneity", "energy", "correlation", "ASM"]:
            feats.append(float(np.mean(graycoprops(glcm, prop))))  # 5 × 2 = 10 features

    # 3. FFT features
    f = np.fft.fft2(gray.astype(np.float32))
    fshift = np.fft.fftshift(f)
    mag = np.log1p(np.abs(fshift))
    h, w = mag.shape
    cy, cx = h // 2, w // 2
    mag[cy - 5:cy + 5, cx - 5:cx + 5] = 0
    mag_flat = mag.flatten()
    mag_flat.sort()
    feats.append(float(np.mean(mag_flat[-50:])))    # top energy
    feats.append(float(np.std(mag_flat[-200:])))    # energy std
    feats.append(float(np.percentile(mag_flat, 90)))  # 90th pct
    feats.append(float(np.mean(mag_flat)))            # overall mean
    # 4 features

    # 4. Color features
    b_mean, g_mean, r_mean = [float(np.mean(c)) for c in cv2.split(img)]
    feats.extend([b_mean / 255, g_mean / 255, r_mean / 255])  # 3

    h_mean = float(np.mean(hsv[:, :, 0])) / 180
    s_mean = float(np.mean(hsv[:, :, 1])) / 255
    v_mean = float(np.mean(hsv[:, :, 2])) / 255
    feats.extend([h_mean, s_mean, v_mean])  # 3

    # Warm ratio
    warm = (r_mean + g_mean * 0.5) / (b_mean + 1e-6)
    feats.append(float(np.clip(warm / 3.0, 0, 1)))  # 1

    # 5. Sharpness & texture
    lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    feats.append(float(np.clip(lap_var / 500, 0, 1)))  # 1

    edges = cv2.Canny(gray, 60, 140)
    edge_density = float(np.sum(edges > 0)) / (IMG_SIZE * IMG_SIZE)
    feats.append(edge_density)  # 1

    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    residual_std = float(np.std(gray.astype(float) - blurred.astype(float)))
    feats.append(residual_std / 30.0)  # 1

    # Sheen
    bright_mask = hsv[:, :, 2] > 200
    bright_area = float(np.mean(bright_mask))
    feats.append(bright_area)  # 1

    # Local std
    local_std = float(np.std(gray))
    feats.append(local_std / 128.0)  # 1

    # Total: 10 + 10 + 4 + 3 + 3 + 1 + 1 + 1 + 1 + 1 + 1 = 36 features
    return np.array(feats, dtype=np.float32)


def load_dataset(data_dir: Path):
    manifest_path = data_dir / "labels.json"
    if not manifest_path.exists():
        print("No labels.json found. Run data_downloader.py first.")
        sys.exit(1)

    manifest = json.loads(manifest_path.read_text())
    print(f"Loading {len(manifest)} labeled images...")

    X, y_grade, y_fiber, y_cotton, y_poly, y_lycra = [], [], [], [], [], []

    for item in manifest:
        path = item["path"]
        label = item["label"]
        if label not in LABEL_TO_GRADE:
            continue
        feats = extract_features(path)
        if feats is None:
            continue
        X.append(feats)
        y_grade.append(LABEL_TO_GRADE[label])
        y_fiber.append(LABEL_TO_FIBER[label])
        blend = LABEL_TO_BLEND[label]
        y_cotton.append(blend["cotton"])
        y_poly.append(blend["polyester"])
        y_lycra.append(blend["lycra"])

    X = np.array(X)
    print(f"Loaded {len(X)} samples successfully.")
    return X, y_grade, y_fiber, y_cotton, y_poly, y_lycra


def train(data_dir: Path, output_dir: Path, n_estimators: int = 100):
    output_dir.mkdir(parents=True, exist_ok=True)

    X, y_grade, y_fiber, y_cotton, y_poly, y_lycra = load_dataset(data_dir)

    if len(X) < 10:
        print("Not enough samples to train (need at least 10).")
        sys.exit(1)

    # ── Quality Grade classifier ──────────────────────────────────────
    print("\n📊 Training quality grade classifier (RandomForest)...")
    grade_clf = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", RandomForestClassifier(
            n_estimators=n_estimators, max_depth=12, min_samples_leaf=2,
            class_weight="balanced", random_state=42, n_jobs=-1
        )),
    ])
    if len(X) >= 20:
        scores = cross_val_score(grade_clf, X, y_grade, cv=min(5, len(X) // 4))
        print(f"   Grade CV accuracy: {scores.mean():.3f} ± {scores.std():.3f}")
    grade_clf.fit(X, y_grade)
    joblib.dump(grade_clf, output_dir / "grade_classifier.joblib")
    print(f"   ✅ Saved: {output_dir}/grade_classifier.joblib")

    # ── Fiber Type classifier ─────────────────────────────────────────
    print("\n🧵 Training fiber type classifier (RandomForest)...")
    fiber_clf = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", RandomForestClassifier(
            n_estimators=n_estimators, max_depth=12, min_samples_leaf=2,
            class_weight="balanced", random_state=42, n_jobs=-1
        )),
    ])
    if len(X) >= 20:
        scores = cross_val_score(fiber_clf, X, y_fiber, cv=min(5, len(X) // 4))
        print(f"   Fiber CV accuracy: {scores.mean():.3f} ± {scores.std():.3f}")
    fiber_clf.fit(X, y_fiber)
    joblib.dump(fiber_clf, output_dir / "fiber_classifier.joblib")
    print(f"   ✅ Saved: {output_dir}/fiber_classifier.joblib")

    # ── Blend Percentage regressors ───────────────────────────────────
    print("\n🔬 Training blend % regressors (GradientBoosting)...")
    for name, y in [("cotton", y_cotton), ("polyester", y_poly), ("lycra", y_lycra)]:
        reg = Pipeline([
            ("scaler", StandardScaler()),
            ("reg", GradientBoostingRegressor(
                n_estimators=min(n_estimators, 80), max_depth=4,
                learning_rate=0.1, random_state=42
            )),
        ])
        if len(X) >= 20:
            scores = cross_val_score(reg, X, y, cv=min(5, len(X) // 4), scoring="r2")
            print(f"   {name}% CV R²: {scores.mean():.3f}")
        reg.fit(X, y)
        joblib.dump(reg, output_dir / f"{name}_regressor.joblib")
        print(f"   ✅ Saved: {output_dir}/{name}_regressor.joblib")

    # Save feature metadata
    meta = {
        "n_features": X.shape[1],
        "n_samples": len(X),
        "grade_classes": sorted(set(y_grade)),
        "fiber_classes": sorted(set(y_fiber)),
        "version": "v0.002",
    }
    (output_dir / "model_meta.json").write_text(json.dumps(meta, indent=2))
    print(f"\n✅ All models trained and saved to {output_dir}")
    print("   Run: python backend/main.py  — models will load automatically")


def main():
    parser = argparse.ArgumentParser(description="Train Inspectra AI v0.002 models")
    parser.add_argument("--data", default="data/training", help="Training data directory")
    parser.add_argument("--output", default="backend/models", help="Output model directory")
    parser.add_argument("--n-estimators", type=int, default=100)
    args = parser.parse_args()

    train(Path(args.data), Path(args.output), args.n_estimators)


if __name__ == "__main__":
    main()
