import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { logger } from "./lib/logger";
import { createProxyMiddleware } from "http-proxy-middleware";

const PYTHON_BACKEND_URL = process.env.PYTHON_BACKEND_URL || "http://localhost:8000";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());

app.get("/api/healthz", (_req, res) => {
  res.json({ status: "ok", message: "Inspectra AI API is running", version: "v0.002" });
});

app.use(
  "/api",
  createProxyMiddleware({
    target: PYTHON_BACKEND_URL,
    changeOrigin: true,
    pathRewrite: (path, _req) => `/api${path}`,
    on: {
      error: (err, _req, res) => {
        logger.error({ err }, "Proxy error");
        if (typeof (res as any).status === "function") {
          (res as any).status(502).json({ error: "Backend unavailable" });
        }
      },
    },
  }),
);

export default app;
