# Inspectra AI — Deployment Guide

## Architecture

```
Browser  ──►  Vercel (React frontend)
               │
               └──► /api/* ──► AWS ECS / EC2 (Python FastAPI backend)
                                    │
                                    └── Port 8000 (FastAPI + uvicorn)
```

---

## 1. Local Development

```bash
# Install all dependencies
pnpm install
pip install -r backend/requirements.txt

# Start all services (3 terminals or tmux)
cd backend && python3 main.py            # Backend on :8000
pnpm --filter @workspace/api-server run dev   # Node proxy on :8080
pnpm --filter @workspace/inspectra run dev    # Vite frontend on :20195
```

Open http://localhost:20195 in your browser.

---

## 2. Docker / Local AWS Simulation

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- Nginx (unified): http://localhost:80

---

## 3. Deploy Frontend to Vercel

### One-time setup
```bash
npx vercel login
npx vercel link          # Links repo to a Vercel project
```

### Add environment variable in Vercel dashboard
- `VITE_API_URL` = your AWS backend URL (e.g. `https://api.inspectra.ai`)

### Deploy
```bash
npx vercel --prod
```

### GitHub Actions (auto-deploy on push to main)
Add these secrets in GitHub → Settings → Secrets → Actions:
- `VERCEL_TOKEN` — from vercel.com/account/tokens
- `VERCEL_ORG_ID` — from `.vercel/project.json` after `vercel link`
- `VERCEL_PROJECT_ID` — from `.vercel/project.json` after `vercel link`

---

## 4. Deploy Backend to AWS

### Option A: EC2 (simplest)
```bash
# On your EC2 instance (Ubuntu 22.04, t3.small or larger)
git clone https://github.com/vvsrinath/Inspectra-AI-Version-0.002-privet--Replit-co-develop.git
cd Inspectra-AI-Version-0.002-privet--Replit-co-develop
pip install -r backend/requirements.txt
nohup python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 &
```

EC2 Security Group: open port 8000 (or 443 if using HTTPS).

### Option B: ECS Fargate (scalable)
```bash
# Build and push Docker image to ECR
aws ecr create-repository --repository-name inspectra-ai-backend --region ap-south-1
docker build -t inspectra-ai-backend .
docker tag inspectra-ai-backend:latest <account>.dkr.ecr.ap-south-1.amazonaws.com/inspectra-ai-backend:latest
aws ecr get-login-password | docker login --username AWS --password-stdin <account>.dkr.ecr.ap-south-1.amazonaws.com
docker push <account>.dkr.ecr.ap-south-1.amazonaws.com/inspectra-ai-backend:latest
```

Then create ECS cluster + Fargate service pointing to that image.

### Option C: GitHub Actions (auto-deploy on push to main)
Add these secrets in GitHub → Settings → Secrets → Actions:
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION` (e.g. `ap-south-1`)

---

## 5. Connect Frontend → Backend

After deploying the backend, set the API URL:

**Vercel:** Add env var `VITE_API_URL = https://<your-backend-domain>/api`

**Local Docker:** Already set via `docker-compose.yml`

---

## Environment Variables Reference

| Variable | Where | Description |
|---|---|---|
| `VITE_API_URL` | Frontend (Vercel) | Full URL to backend API, e.g. `https://api.inspectra.ai` |
| `PORT` | Backend | Port to listen on (default 8000) |
| `VERCEL_TOKEN` | GitHub Secret | Vercel deploy token |
| `AWS_ACCESS_KEY_ID` | GitHub Secret | AWS IAM key for ECR/ECS push |
| `AWS_SECRET_ACCESS_KEY` | GitHub Secret | AWS IAM secret |
| `AWS_REGION` | GitHub Secret | AWS region, e.g. `ap-south-1` |
