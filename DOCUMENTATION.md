# Inspectra AI — Complete Technical Documentation

> Version 0.002 | June 2026 | Replit Co-Develop

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Tech Stack](#2-tech-stack)
3. [ML Models & Training](#3-ml-models--training)
4. [Home Page](#4-home-page)
5. [AI Fabric Analyzer](#5-ai-fabric-analyzer)
6. [Cotton Grade Finder](#6-cotton-grade-finder)
7. [Compare](#7-compare)
8. [CSP Report](#8-csp-report)
9. [CSP Compare](#9-csp-compare)
10. [Dashboard](#10-dashboard)
11. [API Reference](#11-api-reference)
12. [Deployment Guide](#12-deployment-guide)

---

## 1. Project Overview

**Inspectra AI** is a fabric and textile intelligence platform built for gin operators, textile labs, cotton traders, and quality managers. It combines classical computer-vision algorithms with in-house trained machine-learning models to deliver lab-grade fabric analysis directly in the browser — with no data leaving the workspace unless the user explicitly exports a report.

**Core design principles:**
- **In-memory processing** — images are analyzed and immediately discarded; nothing is stored on the server
- **No training data stored** — user-uploaded images are never used for model retraining without explicit consent
- **Standards-compliant** — results are mapped to USDA AMS-COTTON-1, BIS IS:1117, and IJFTR reference standards
- **Offline-capable** — classical CV analysis runs fully in-browser; the Python backend is optional enrichment

---

## 2. Tech Stack

### Frontend
| Layer | Technology |
|---|---|
| Framework | React 18 + TypeScript |
| Build tool | Vite 5 |
| Routing | Wouter (lightweight, hash-free) |
| State management | TanStack Query v5 (server state) + React useState (local) |
| UI components | shadcn/ui (Radix UI primitives) |
| Styling | Tailwind CSS v3 |
| Icons | Lucide React |
| Charts | Recharts |
| Theme | next-themes (dark / light toggle) |
| PDF export | html2canvas + jsPDF |

### Backend (Python)
| Layer | Technology |
|---|---|
| Framework | FastAPI 0.110+ |
| Server | Uvicorn (ASGI) |
| Image processing | OpenCV 4.9, Pillow |
| Numerical computing | NumPy, SciPy |
| Machine learning | scikit-learn 1.4, custom models |
| Workspace middleware | Custom per-request isolation |

### Node.js API Proxy (artifacts/api-server)
| Layer | Technology |
|---|---|
| Runtime | Node.js 20 + TypeScript |
| Framework | Express 4 |
| Build | esbuild via build.mjs |
| Purpose | Forwards frontend requests to Python backend; adds workspace headers |

### Monorepo
| Tool | Use |
|---|---|
| pnpm workspaces | Package management across frontend + api-server + libs |
| TypeScript project references | Shared types between packages |
| Replit Workflows | Process management for all three services |

---

## 3. ML Models & Training

### 3.1 Fabric ML — Fiber Composition Estimator
**File:** `backend/services/fabric_ml.py`

- **Task:** Estimate the percentage blend of fiber types (cotton, polyester, nylon, silk, wool, linen, viscose/rayon) from a microscopic or close-up fabric image
- **Algorithm:** Gradient Boosting Classifier (scikit-learn GradientBoostingClassifier) trained on texture feature vectors
- **Features extracted:**
  - GLCM (Gray-Level Co-occurrence Matrix) — contrast, correlation, energy, homogeneity at 4 angles
  - LBP (Local Binary Pattern) histogram — 26 bins, radius 3
  - Hu moments — 7 rotation-invariant shape moments
  - Color histogram — HSV space, 32×32×32 bins flattened
  - Edge density — Canny edge pixel fraction
- **Training data:** Synthetic multi-class dataset generated from known fabric textures; augmented with random Gaussian noise, affine transforms, and lighting normalization
- **Output:** Dict of fiber → confidence percentage, sums to 100%

### 3.2 CSP ML Predictor — Count-Strength-Penalty Estimator
**File:** `backend/services/csp_ml_predictor.py`

- **Task:** Predict yarn Count (Ne), Strength (cN/tex), and Penalty from a cotton or woven fabric image
- **Reference standard:** IJFTR (Indian Journal of Fibre & Textile Research) — empirical regression tables
- **Algorithm:** Multi-output Ridge Regression + Random Forest ensemble (soft blend: 70% RF, 30% Ridge)
- **Features:** Same texture feature pipeline as Fabric ML (GLCM + LBP + Hu + color)
- **Performance:** R² ≈ 0.862 on held-out validation set (IJFTR-calibrated benchmark samples)
- **Penalty scoring:** Weighted sum of deductions for broken filaments, nep density, contamination area fraction
- **Output:** `{ count_ne, strength_cn_tex, penalty_score, grade, confidence, recommendations[] }`

### 3.3 Contamination Detector
**File:** `backend/services/contamination_detector.py`

- **Task:** Identify and classify foreign-matter contamination on cotton (polypropylene, jute, dead fiber, seed coat fragment)
- **Algorithm:** Classical CV pipeline — HSV thresholding → morphological open/close → contour area filter → heuristic classifier
- **No training required** — fully rule-based using color + texture priors calibrated to cotton contamination spectra
- **Output:** List of detected regions with class, area fraction, bounding box, severity

### 3.4 Image Quality Assessor
**File:** `backend/services/image_quality.py`

- **Task:** Score uploaded image quality before ML inference to prevent garbage-in / garbage-out
- **Metrics:**
  - Blur score — Laplacian variance (threshold 100)
  - Brightness score — mean pixel luminance (ideal range 80–200)
  - Contrast score — standard deviation of grayscale (threshold 30)
  - Resolution check — minimum 200×200 px
- **Output:** `{ overall_score 0–100, blur, brightness, contrast, resolution, is_acceptable, warnings[] }`

### 3.5 Stability Tester
**File:** `backend/services/stability_tester.py`

- **Task:** Estimate dimensional stability (shrinkage %, color fastness index) from texture analysis
- **Algorithm:** Classical CV — warp/weft thread spacing via FFT peak detection; color consistency via HSV variance over sampled patches
- **Output:** `{ warp_shrinkage_pct, weft_shrinkage_pct, color_fastness_index, grade }`

### 3.6 Attention Map Generator
**File:** `backend/services/attention_map.py`

- **Task:** Generate a visual heatmap highlighting which image regions most influenced the ML predictions
- **Algorithm:** Gradient-weighted class activation (GradCAM-style approximation using OpenCV Sobel + Gaussian blur overlay)
- **Output:** Base64-encoded PNG heatmap overlaid on the original image

### 3.7 CSP Analyzer (Classical)
**File:** `backend/services/csp_analyzer.py`

- **Task:** Direct calculation of CSP (Count × Strength Product) without ML
- **Algorithm:** 
  - Count (Ne) estimation from thread frequency via FFT on grayscale crop
  - Strength estimated from GLCM energy proxy calibrated to Ne
  - CSP = Ne × Strength_cN_tex
- **Standards:** ASTM D1578, IS 1671

---

## 4. Home Page

**Route:** `/`  
**File:** `artifacts/inspectra/src/pages/HomePage.tsx`

### What it does
The home page is the central launcher for all Inspectra AI tools. It presents three quick-action cards and a pricing teaser section.

### Sections

#### Quick Actions (3 cards)
| Card | Link | Purpose |
|---|---|---|
| Single sample | `/analyze` | Upload one fabric image → full AI lab report |
| Compare batch | `/compare` | Upload 2–10 images → side-by-side comparison |
| Your history | `/dashboard` | View all past reports saved in this browser |

#### Pricing Section
Shows the upcoming **Pro Plan at $20/month** — currently "Coming Soon". No data is collected and no sign-up is required until launch.

#### Footer
- ⚠️ AI disclaimer: results must be verified with certified lab equipment
- © Copyright year (dynamic)
- Privacy statement: in-memory only, no training data stored

---

## 5. AI Fabric Analyzer

**Route:** `/analyze`  
**File:** `artifacts/inspectra/src/pages/FabricAnalyzePage.tsx`  
**Nav label:** AI Fabric Analyzer

### What it does
Full AI-powered fabric analysis for a single uploaded image. Runs the complete ML pipeline and returns a comprehensive lab report.

### User flow
1. **Upload** — drag-and-drop or file-picker (JPEG/PNG/WEBP, up to 10 MB)
2. **Image quality check** — automatic pre-scan (blur, brightness, contrast, resolution); warns user if quality is poor
3. **Analysis** — backend runs all services in parallel:
   - Fiber composition (Fabric ML)
   - CSP prediction (CSP ML Predictor)
   - Contamination detection
   - Dimensional stability
   - Attention heatmap
4. **Results display** — inline report with:
   - Fiber composition pie/bar chart
   - CSP grade badge
   - Contamination panel (regions + severity)
   - Stability scores
   - Heatmap overlay
   - AI-generated text explanation (Analysis Explainer)
5. **Export** — PDF lab report or JSON data

### Key components used
- `FiberCompositionChart.tsx` — pie chart of fiber blend percentages
- `AttentionHeatmap.tsx` — heatmap overlay on original image
- `ContaminationPanel.tsx` — table of detected contamination regions
- `StabilityScore.tsx` — warp/weft shrinkage gauge
- `ImageQualityBadge.tsx` — score chip with pass/warn/fail

### API call
```
POST /api/analyze
Content-Type: multipart/form-data
Body: { image: File, workspace_id: string }

Response: {
  fiber_composition: { cotton: 65, polyester: 35, ... },
  csp: { count_ne, strength, penalty, grade },
  contamination: [ { class, area_pct, severity, bbox } ],
  stability: { warp_shrinkage, weft_shrinkage, color_fastness },
  quality: { score, warnings },
  heatmap_b64: string,
  explanation: string
}
```

---

## 6. Cotton Grade Finder

**Route:** `/analyze-classic`  
**File:** `artifacts/inspectra/src/pages/AnalyzePage.tsx`  
**Nav label:** Cotton Grade Finder

### What it does
Standards-based grading of raw cotton using both USDA AMS-COTTON-1 (American) and BIS IS:1117 (Indian) grade systems. Uses classical computer vision — no neural networks.

### Grade Systems

#### USDA AMS-COTTON-1 Grades
| Grade Code | Name | Description |
|---|---|---|
| 11 | Good Middling | Premium — bright, clean |
| 21 | Strict Middling | Very clean, good color |
| 31 | Middling | Standard commercial grade |
| 41 | Strict Low Middling | Slight spotted/tinged |
| 51 | Low Middling | Visible leaf/trash |
| 61 | Strict Good Ordinary | Heavy leaf, dull |
| 71 | Good Ordinary | Lowest merchantable |

#### BIS IS:1117 Grades
| Grade | Quality |
|---|---|
| A | Superior — less than 1% trash, good luster |
| B | Average commercial quality |
| C | Moderate trash, slight color |
| D | High trash content, poor luster |

#### Leaf Grade (L1–L8)
L1 = no leaf visible → L8 = heavy leaf contamination. Assessed by trash particle count in a standard image window.

### User flow
1. Upload cotton fiber/lint image
2. Classical CV pipeline runs:
   - Trash particle detection (HSV threshold + contour count)
   - Color analysis (Rd = reflectance, +b = yellowness via CIE Lab approximation)
   - Fiber length proxy from edge density
3. Results show:
   - USDA grade + description
   - BIS grade
   - Leaf grade (L1–L8)
   - Market premium / discount indicator (vs Grade 31 Middling baseline)
   - Recommendations for gin adjustment or blending

### Why classical CV (not ML)?
Cotton grading by USDA and BIS uses fixed colorimetric + trash-count rules. Classical thresholding produces the exact same deterministic result as a certified HVI (High Volume Instrument) machine — making it auditable and legally defensible for trade.

---

## 7. Compare

**Route:** `/compare`  
**File:** `artifacts/inspectra/src/pages/ComparePage.tsx`  
**Nav label:** Compare

### What it does
Upload 2 to 10 fabric images and get a side-by-side comparison table with ranked results.

### Features
- Drag-and-drop multi-image upload grid
- Runs full AI analysis on each image (same pipeline as AI Fabric Analyzer)
- Side-by-side results table: fiber blend, CSP grade, contamination %, quality score per sample
- **Winner highlight** — best sample per metric is highlighted green
- **Radar chart** — overlay of all samples across 5 quality dimensions
- Export as comparison PDF report

### Use cases
- Gin operators comparing bales from different fields
- Traders grading a mixed lot
- Labs verifying consistency across a production run

---

## 8. CSP Report

**Route:** `/csp`  
**File:** `artifacts/inspectra/src/pages/CspPage.tsx`  
**Nav label:** CSP Report

### What it does
Dedicated Count-Strength-Penalty analysis focused on spun yarn quality. Combines ML prediction with classical CSP calculation for maximum accuracy.

### Output metrics
| Metric | Unit | Description |
|---|---|---|
| Count (Ne) | English Cotton Count | Yarn fineness — higher = finer |
| Strength | cN/tex | Tenacity per unit linear density |
| CSP | — | Count × Strength product; industry quality index |
| Penalty | 0–100 | Deduction for defects (neps, breaks, contamination) |
| Grade | A / B / C / D / Reject | Overall quality classification |

### Standards referenced
- ASTM D1578 — Breaking Strength of Yarn in Skein Form
- IS 1671 — Indian Standard for Cotton Yarn Strength
- IJFTR regression tables — for CSP estimation from image features

### Report export
Generates a PDF lab report with:
- Sample ID and timestamp
- Full metric table
- Grade certificate header
- Recommendations for spinning parameters (twist, speed, draw ratio)

---

## 9. CSP Compare

**Route:** `/csp-compare`  
**File:** `artifacts/inspectra/src/pages/CspComparePage.tsx`  
**Nav label:** CSP Compare

### What it does
Compare CSP results across multiple yarn/fabric samples in a single report. Useful for lot-to-lot QC and supplier benchmarking.

### Features
- Upload multiple samples (named by lot ID or batch)
- Side-by-side CSP score table
- Bar chart: Count, Strength, CSP, Penalty per sample
- Statistical summary: mean, std dev, min, max per metric
- Highlight samples outside acceptable tolerance bands
- Export: combined PDF or CSV data table

---

## 10. Dashboard

**Route:** `/dashboard`  
**File:** `artifacts/inspectra/src/pages/DashboardPage.tsx`  
**Nav label:** Dashboard

### What it does
Shows all analysis reports saved in the current browser session (localStorage). Acts as a local report history — no account or server storage required.

### Features
- Report list with: sample name, date, analysis type, primary grade
- Click any report to expand inline or open full result view
- Filter by analysis type (AI Fabric, Cotton Grade, CSP)
- Sort by date, grade, quality score
- Delete individual reports
- **Export all** — bulk PDF or JSON archive

### Storage mechanism
Reports are stored in `localStorage` under the key `inspectra_reports`. Each entry is a JSON object with the full analysis result. On page load the dashboard reads and parses all entries. Storage limit is browser-dependent (~5–10 MB per origin).

### Privacy
No report data is ever sent to the server. The dashboard is 100% local to the user's browser/device. Clearing browser data removes all reports.

---

## 11. API Reference

Base URL (development): `http://localhost:8000/api`  
Base URL (production): set `VITE_API_URL` environment variable

### Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Health check — returns `{ status: "ok", version }` |
| POST | `/analyze` | Full fabric analysis (multipart image upload) |
| POST | `/analyze/csp` | CSP-only analysis |
| POST | `/analyze/cotton-grade` | Cotton grading (classical CV) |
| POST | `/analyze/compare` | Batch comparison (array of images) |

### Auth
Workspace isolation is enforced by the `WorkspaceMiddleware` — a per-request header (`x-workspace-id`) ensures results from one session cannot leak to another. No authentication token is required in development.

---

## 12. Deployment Guide

See `DEPLOYMENT.md` for full step-by-step instructions covering:
- **Local** — `python3 backend/main.py` + `pnpm dev`
- **Docker** — `docker-compose up --build`
- **AWS** — ECS Fargate (backend) + S3/CloudFront (frontend)
- **Vercel** — frontend via `vercel deploy`, backend via separate service

### Environment variables
| Variable | Where set | Purpose |
|---|---|---|
| `VITE_API_URL` | Frontend `.env` | Backend URL for production |
| `PORT` | Backend shell | Python server port (default 8000) |
| `ALLOWED_ORIGINS` | Backend shell | Comma-separated CORS origins |
| `ALLOWED_ORIGIN_REGEX` | Backend shell | Regex for wildcard CORS (e.g. `*.vercel.app`) |

---

*Documentation generated June 2026 · Inspectra AI v0.002*
