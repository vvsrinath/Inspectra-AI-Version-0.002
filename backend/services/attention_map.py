"""
Attention / Saliency Heatmap Generator

Computes a per-pixel "attention" map showing which image regions most
influence the texture analysis result, then overlays it on the original
image as a JPEG (returned as base64).

Method: block-wise texture importance
  1. Divide image into 16×16 blocks (32×32 px on 512px canvas)
  2. For each block compute texture importance:
       - Local GLCM contrast   (higher → more fibrous texture)
       - Local edge density    (higher → more structure detail)
       - Local color variance  (higher → more material variation)
  3. Bilinear upscale the importance map to full resolution
  4. Apply JET/INFERNO colormap and blend 45% with original image
  5. Encode as JPEG, return base64 string
"""

import base64
import cv2
import numpy as np
from skimage.feature import graycomatrix, graycoprops


IMG_SIZE = 512
BLOCK = 32              # px per block
N_BLOCKS = IMG_SIZE // BLOCK   # 16 × 16 grid


class AttentionMapGenerator:

    def generate(self, image_bytes: bytes) -> str:
        """Returns base64-encoded JPEG of the attention-overlaid image."""
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return ""

        img = cv2.resize(img, (IMG_SIZE, IMG_SIZE))
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

        # ── Build importance grid ─────────────────────────────────────
        importance = np.zeros((N_BLOCKS, N_BLOCKS), dtype=np.float32)

        for iy in range(N_BLOCKS):
            for ix in range(N_BLOCKS):
                y0, y1 = iy * BLOCK, (iy + 1) * BLOCK
                x0, x1 = ix * BLOCK, (ix + 1) * BLOCK
                patch = gray[y0:y1, x0:x1]
                importance[iy, ix] = self._patch_importance(patch)

        # ── Normalise & smooth ────────────────────────────────────────
        imp_min = importance.min()
        imp_max = importance.max()
        if imp_max > imp_min:
            importance = (importance - imp_min) / (imp_max - imp_min)
        else:
            importance = np.ones_like(importance) * 0.5

        # Upscale to full image size with bilinear interpolation
        heat_full = cv2.resize(importance, (IMG_SIZE, IMG_SIZE),
                               interpolation=cv2.INTER_LINEAR)

        # Gaussian smoothing for aesthetics
        heat_full = cv2.GaussianBlur(heat_full, (31, 31), 0)

        # Re-normalise after smoothing
        heat_full = (heat_full - heat_full.min()) / (heat_full.max() - heat_full.min() + 1e-6)

        # ── Colormap ─────────────────────────────────────────────────
        heat_uint8 = (heat_full * 255).astype(np.uint8)
        colormap = cv2.applyColorMap(heat_uint8, cv2.COLORMAP_INFERNO)

        # ── Blend with original ───────────────────────────────────────
        blend = cv2.addWeighted(img, 0.55, colormap, 0.45, 0)

        # ── Add grid overlay (subtle) ─────────────────────────────────
        overlay = blend.copy()
        for i in range(0, IMG_SIZE, BLOCK):
            cv2.line(overlay, (i, 0), (i, IMG_SIZE), (80, 80, 80), 1)
            cv2.line(overlay, (0, i), (IMG_SIZE, i), (80, 80, 80), 1)
        blend = cv2.addWeighted(blend, 0.92, overlay, 0.08, 0)

        # ── Encode as JPEG ────────────────────────────────────────────
        _, buf = cv2.imencode(".jpg", blend, [cv2.IMWRITE_JPEG_QUALITY, 88])
        return base64.b64encode(buf.tobytes()).decode()

    # ── Per-patch importance ──────────────────────────────────────────────────

    def _patch_importance(self, patch: np.ndarray) -> float:
        if patch.size == 0:
            return 0.0

        # 1. Edge density
        edges = cv2.Canny(patch, 40, 100)
        edge_density = float(np.sum(edges > 0)) / patch.size

        # 2. GLCM contrast (quantise to 32 levels for speed)
        patch_q = (patch // 8).astype(np.uint8)
        try:
            glcm = graycomatrix(patch_q, [1], [0, np.pi / 2],
                                levels=32, symmetric=True, normed=True)
            contrast = float(np.mean(graycoprops(glcm, "contrast")))
        except Exception:
            contrast = 0.0

        # 3. Local color variance (only from gray patch here)
        local_std = float(np.std(patch.astype(np.float32)))

        # Weighted combination
        importance = edge_density * 40 + contrast * 0.8 + local_std * 0.5
        return float(importance)
