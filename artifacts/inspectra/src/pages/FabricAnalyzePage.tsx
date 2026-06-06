import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { saveReport } from "@/lib/report-store";
import {
  UploadCloud, FileImage, Loader2, ArrowRight, Cpu, Zap,
  ShieldCheck, Activity, Microscope,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useLocation } from "wouter";
import { FiberCompositionChart } from "@/components/FiberCompositionChart";
import { BlendPercentageBar } from "@/components/BlendPercentageBar";
import { ContaminationPanel } from "@/components/ContaminationPanel";
import { StabilityScore } from "@/components/StabilityScore";
import { AttentionHeatmap } from "@/components/AttentionHeatmap";
import { ImageQualityBadge } from "@/components/ImageQualityBadge";

export type FabricAnalysisResult = {
  analysis_id: string;
  version: string;
  timestamp: string;
  workspace_id?: string;
  report_meta: { lot_id: string; mill_name: string; operator: string; serial_no: string };
  image_quality: {
    score: number; status: string; issues: string[];
    blur_score: number; brightness_score: number; saturation_score: number;
    resolution_ok: boolean; dimensions: string;
  };
  fiber_composition: {
    primary_type: string; confidence: number;
    probabilities: Record<string, number>; method: string;
  };
  blend_percentage: {
    cotton: number; polyester: number; lycra: number;
    confidence: number; is_estimate: boolean; note?: string;
  };
  quality_grade: { grade: string; score: number; confidence: number; label: string };
  contamination: {
    level: string; overall_area_percent: number; trash_percent: number;
    detections: { type: string; count: number; area_percent: number; severity: string }[];
    clean: boolean; types_found: string[];
  };
  stability: {
    stability_score: number; status: string; flag_manual_review: boolean;
    augmentation_count: number; cotton_pct_mean: number; cotton_pct_cv: number;
    cotton_pct_range: [number, number]; polyester_pct_mean: number;
    grade_consistency: number; consensus_type: string;
    runs: { run: number; augmentation: string; cotton_pct: number; polyester_pct: number; lycra_pct: number; type: string }[];
    note: string;
  };
  attention_heatmap_b64: string;
  report_text: string;
  verdict: string;
  grade: string;
  quality_score: number;
  findings: string[];
  processing_ms: number;
};

const PIPELINE_STEPS = [
  { id: "iq",      label: "Image quality check",       icon: Zap },
  { id: "fiber",   label: "Fiber classification",       icon: Microscope },
  { id: "contam",  label: "Contamination detection",    icon: ShieldCheck },
  { id: "stab",    label: "Prediction stability (×10)", icon: Activity },
  { id: "heatmap", label: "Attention heatmap",          icon: Cpu },
];

export default function FabricAnalyzePage() {
  const [, navigate] = useLocation();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FabricAnalysisResult | null>(null);
  const [lotId, setLotId] = useState("");
  const [millName, setMillName] = useState("");
  const [operator, setOperator] = useState("MMN");
  const stepTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setFile(acceptedFiles[0]);
      setPreview(URL.createObjectURL(acceptedFiles[0]));
      setError(null);
      setResult(null);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpeg", ".jpg", ".png", ".webp"] },
    maxFiles: 1,
  });

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const handleAnalyze = async () => {
    if (!file) return;
    setAnalyzing(true);
    setError(null);
    setResult(null);
    setCurrentStep(0);

    // Animate through steps while awaiting
    let step = 0;
    stepTimer.current = setInterval(() => {
      step = Math.min(step + 1, PIPELINE_STEPS.length - 1);
      setCurrentStep(step);
    }, 600);

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (lotId) formData.append("lot_id", lotId);
      if (millName) formData.append("mill_name", millName);
      formData.append("operator", operator);

      const res = await apiFetch("/analyze-fabric", { method: "POST", body: formData });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { detail?: string }).detail ?? `Analysis failed (${res.status})`);
      }

      const data = (await res.json()) as FabricAnalysisResult;
      setResult(data);
      sessionStorage.setItem("inspectra_fabric_analysis", JSON.stringify(data));

      await saveReport({
        id: data.analysis_id,
        workspace_id: data.workspace_id ?? "",
        type: "single",
        created_at: Date.now(),
        label: lotId || undefined,
        payload: data as unknown as Parameters<typeof saveReport>[0]["payload"],
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      if (stepTimer.current) clearInterval(stepTimer.current);
      setAnalyzing(false);
      setCurrentStep(-1);
    }
  };

  return (
    <div className="flex flex-col min-h-full bg-secondary/10 p-4 md:p-8 max-w-4xl mx-auto w-full space-y-6">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400 text-xs font-semibold mb-4">
          <Cpu className="w-3 h-3" />
          AI-Powered · v0.002 · Physics-based ML
        </div>
        <h1 className="text-3xl font-bold mb-2">AI Fabric Analyzer</h1>
        <p className="text-muted-foreground">
          Fiber composition · Blend % · Contamination · CSP stability · Attention heatmap
        </p>
      </div>

      {/* Metadata */}
      <Card>
        <CardContent className="pt-6 grid md:grid-cols-3 gap-4">
          {[
            { label: "Lot ID", value: lotId, set: setLotId, placeholder: "e.g. C:05465" },
            { label: "Mill name", value: millName, set: setMillName, placeholder: "" },
            { label: "Operator", value: operator, set: setOperator, placeholder: "MMN" },
          ].map(({ label, value, set, placeholder }) => (
            <label key={label} className="text-sm">
              {label}
              <input
                className="mt-1 w-full rounded-md border px-3 py-2 bg-background"
                value={value}
                onChange={(e) => set(e.target.value)}
                placeholder={placeholder}
              />
            </label>
          ))}
        </CardContent>
      </Card>

      {/* Upload */}
      <Card className="border-dashed border-2">
        <CardContent className="p-0">
          <div
            {...getRootProps()}
            className={`p-6 sm:p-10 flex flex-col items-center cursor-pointer transition-colors ${
              isDragActive ? "bg-primary/5" : "hover:bg-secondary/30"
            }`}
          >
            <input {...getInputProps()} />
            <UploadCloud className="h-10 w-10 text-primary mb-3" />
            <p className="font-medium">
              {isDragActive ? "Drop image here" : "Drop fabric image or click to upload"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">JPEG, PNG, WebP</p>
          </div>
          {preview && (
            <div className="px-4 pb-4">
              <img src={preview} alt="Preview" className="max-h-48 rounded-lg object-contain mx-auto border" />
              <p className="text-xs text-center text-muted-foreground mt-2 flex items-center justify-center gap-1">
                <FileImage className="h-3 w-3" /> {file?.name}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pipeline progress */}
      {analyzing && (
        <Card>
          <CardContent className="pt-5 pb-5">
            <p className="text-sm font-medium mb-4 text-center">Running AI pipeline…</p>
            <div className="space-y-2">
              {PIPELINE_STEPS.map((step, i) => {
                const done = i < currentStep;
                const active = i === currentStep;
                const Icon = step.icon;
                return (
                  <div key={step.id} className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      done ? "bg-emerald-500" : active ? "bg-primary animate-pulse" : "bg-secondary"
                    }`}>
                      {done ? (
                        <span className="text-white text-xs">✓</span>
                      ) : (
                        <Icon className={`w-3 h-3 ${active ? "text-primary-foreground" : "text-muted-foreground"}`} />
                      )}
                    </div>
                    <span className={`text-sm transition-colors ${done ? "text-emerald-600 dark:text-emerald-400" : active ? "font-medium" : "text-muted-foreground"}`}>
                      {step.label}
                    </span>
                    {active && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground ml-auto" />}
                    {done && <span className="text-xs text-emerald-500 ml-auto">Done</span>}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {error && (
        <div role="alert" className="text-sm text-destructive border border-destructive/30 rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      <Button
        size="lg"
        className="w-full sm:w-auto min-h-12"
        onClick={handleAnalyze}
        disabled={!file || analyzing}
      >
        {analyzing ? (
          <><Loader2 className="h-5 w-5 animate-spin mr-2" />Running AI pipeline…</>
        ) : (
          <>Run AI analysis <ArrowRight className="ml-2 h-4 w-4" /></>
        )}
      </Button>

      {/* ── Results ──────────────────────────────────────────────── */}
      {result && <AnalysisResults result={result} previewSrc={preview} />}
    </div>
  );
}

function AnalysisResults({ result, previewSrc }: { result: FabricAnalysisResult; previewSrc: string | null }) {
  const { quality_grade, fiber_composition, blend_percentage, contamination, stability, image_quality, attention_heatmap_b64, report_text, processing_ms, analysis_id, timestamp } = result;

  const gradeColor = quality_grade.grade === "A" ? "text-emerald-600" :
                     quality_grade.grade === "B" ? "text-blue-600" :
                     quality_grade.grade === "C" ? "text-amber-600" : "text-red-600";

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Hero summary */}
      <div className="flex items-center gap-3 p-4 rounded-xl bg-gradient-to-r from-violet-500/10 to-transparent border border-violet-200 dark:border-violet-800">
        <div className={`text-5xl font-black ${gradeColor}`}>{quality_grade.grade}</div>
        <div>
          <p className="font-semibold text-lg">{quality_grade.label} · {quality_grade.score.toFixed(1)}/100</p>
          <p className="text-sm text-muted-foreground">
            {fiber_composition.primary_type} · {analysis_id} · {timestamp}
          </p>
          <p className="text-xs text-muted-foreground">{processing_ms} ms · v0.002 AI pipeline</p>
        </div>
      </div>

      {/* Image quality */}
      <ImageQualityBadge iq={image_quality} />

      {/* 2-col grid: fiber + blend */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Fiber Classification</CardTitle></CardHeader>
          <CardContent>
            <FiberCompositionChart
              primaryType={fiber_composition.primary_type}
              confidence={fiber_composition.confidence}
              probabilities={fiber_composition.probabilities}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Blend Composition</CardTitle></CardHeader>
          <CardContent>
            <BlendPercentageBar blend={blend_percentage} />
          </CardContent>
        </Card>
      </div>

      {/* 2-col grid: contamination + stability */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Contamination Analysis</CardTitle></CardHeader>
          <CardContent>
            <ContaminationPanel contamination={contamination} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">CSP Prediction Stability</CardTitle>
          </CardHeader>
          <CardContent>
            <StabilityScore stability={stability} collapsed />
          </CardContent>
        </Card>
      </div>

      {/* Attention heatmap */}
      {attention_heatmap_b64 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Attention Heatmap</CardTitle></CardHeader>
          <CardContent>
            <AttentionHeatmap heatmapB64={attention_heatmap_b64} originalSrc={previewSrc ?? undefined} />
          </CardContent>
        </Card>
      )}

      {/* AI Report */}
      <Card className="border-l-4 border-l-violet-500">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Cpu className="w-4 h-4 text-violet-500" />
            AI Inspection Report
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground leading-relaxed">{report_text}</p>
        </CardContent>
      </Card>

      {/* Stability detail table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Activity className="w-4 h-4" />
            Stability Test — 10 Augmentation Runs
          </CardTitle>
        </CardHeader>
        <CardContent>
          <StabilityScore stability={stability} />
        </CardContent>
      </Card>

      {/* CV findings */}
      {result.findings?.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">CV Analysis Findings</CardTitle></CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              {result.findings.map((f, i) => <li key={i}>{f}</li>)}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
