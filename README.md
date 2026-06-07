# Inspectra AI

**AI-Powered Fabric & Textile Intelligence Platform**

> Proprietary Software — Copyright © 2026 Inspectra AI. All rights reserved.  
> This repository is private. Unauthorized use, copying, or distribution is strictly prohibited.

---

## Overview

Inspectra AI is a professional fabric and textile analysis platform built for gin operators, cotton traders, textile laboratories, and quality managers. It combines classical computer-vision algorithms with in-house trained machine-learning models to deliver lab-grade results directly in the browser — with no image data stored on the server.

**Key principles:**
- **In-memory processing** — images are analyzed and immediately discarded
- **No training data stored** — uploaded images are never used for model retraining
- **Standards-compliant** — USDA AMS-COTTON-1, BIS IS:1117, IJFTR, ASTM D1578, IS 1671
- **Privacy-first** — all report history is stored locally in the user's browser only

---

## Features

| Module | Description |
|---|---|
| **AI Fabric Analyzer** | Full ML pipeline — fiber composition, CSP prediction, contamination detection, dimensional stability, attention heatmap |
| **Cotton Grade Finder** | USDA grades 11–71, BIS grades A–D, leaf grades L1–L8; deterministic classical CV |
| **Compare** | Upload 2–10 samples for side-by-side comparison with radar chart and ranked results |
| **CSP Report** | Count (Ne), Strength (cN/tex), Penalty scoring with PDF export |
| **CSP Compare** | Batch CSP analysis across multiple lots with statistical summary |
| **Dashboard** | Local report history — no account required |

---

## Tech Stack

### Frontend
- React 18 + TypeScript + Vite 5
- Tailwind CSS + shadcn/ui (Radix UI)
- TanStack Query v5, Wouter routing
- Recharts, html2canvas, jsPDF

### Backend
- Python FastAPI + Uvicorn
- OpenCV 4.9, NumPy, SciPy
- scikit-learn 1.4 (Gradient Boosting, Random Forest, Ridge Regression)
- Custom ML models: Fabric ML, CSP ML Predictor (R² ≈ 0.862)

### Infrastructure
- pnpm monorepo (frontend + Node.js API proxy + shared libs)
- Docker + docker-compose (local & AWS)
- GitHub Actions CI/CD (Vercel frontend + AWS ECS backend)

---

## ML Models

| Model | Algorithm | Task |
|---|---|---|
| Fabric ML | GradientBoostingClassifier | Fiber composition estimation (GLCM + LBP + Hu features) |
| CSP ML Predictor | Ridge + Random Forest ensemble | Count/Strength/Penalty prediction (R² ≈ 0.862, IJFTR-calibrated) |
| Contamination Detector | Classical CV (HSV + morphology) | Foreign-matter detection & classification |
| Image Quality Assessor | Laplacian + luminance metrics | Pre-analysis quality gating |
| Stability Tester | FFT thread-spacing analysis | Dimensional stability & color fastness |
| Attention Map | GradCAM-style (Sobel + Gaussian) | Visual explanation heatmap |

---

## Deployment

| Platform | Method |
|---|---|
| Local | `python3 backend/main.py` + `pnpm dev` |
| Docker | `docker-compose up --build` |
| AWS | ECS Fargate (backend) + S3/CloudFront (frontend) |
| Vercel | `vercel deploy` (frontend) + separate backend service |

See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for full step-by-step instructions.  
See [`DOCUMENTATION.md`](./DOCUMENTATION.md) for complete technical documentation.

---

## Environment Variables

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend URL for production frontend build |
| `PORT` | Python backend port (default: `8000`) |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins |
| `ALLOWED_ORIGIN_REGEX` | Regex for wildcard CORS (e.g. `.*\.vercel\.app`) |

---

## Disclaimer

> ⚠️ AI results may contain errors. Always verify critical measurements with certified laboratory equipment before commercial use. Inspectra AI is a decision-support tool, not a substitute for accredited laboratory analysis.

---

## License

Copyright © 2026 Inspectra AI. All rights reserved.

This software and its source code are proprietary and confidential.  
See [`LICENSE`](./LICENSE) for full terms.

---

*Inspectra AI v0.002 · Built on Replit · June 2026*
