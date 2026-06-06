import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import {
  UploadCloud, FileImage, Loader2, Award, ChevronDown, ChevronUp,
  Leaf, Microscope, ShieldCheck, Activity, Zap, Cpu,
  CheckCircle2, XCircle, AlertTriangle, TrendingUp, BarChart3,
  Info, Camera, Sun, Focus, Move, Star,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import type { FabricAnalysisResult } from "@/pages/FabricAnalyzePage";

/* ─── USDA / ISI grade tables (AMS-COTTON-1 & BIS IS:1117) ─────────────── */
const USDA_GRADES = [
  { code: "11", name: "Good Middling",       short: "GM",  minRd: 75, maxPb: 8.5,  color: "#22c55e",  premium: "+8–12%"  },
  { code: "21", name: "Strict Middling",      short: "SM",  minRd: 75, maxPb: 10.5, color: "#22c55e",  premium: "+4–7%"   },
  { code: "31", name: "Middling",             short: "M",   minRd: 73, maxPb: 12.0, color: "#3b82f6",  premium: "Base"    },
  { code: "41", name: "Strict Low Middling",  short: "SLM", minRd: 69, maxPb: 13.5, color: "#f59e0b",  premium: "−3–5%"   },
  { code: "51", name: "Low Middling",         short: "LM",  minRd: 63, maxPb: 99,   color: "#f59e0b",  premium: "−6–10%"  },
  { code: "61", name: "Strict Good Ordinary", short: "SGO", minRd: 56, maxPb: 99,   color: "#ef4444",  premium: "−11–16%" },
  { code: "71", name: "Good Ordinary",        short: "GO",  minRd: 48, maxPb: 99,   color: "#ef4444",  premium: "−17–25%" },
];
const LEAF_GRADES = [
  { grade: 1, range: "< 0.03%",  label: "Leaf Free",  color: "#22c55e" },
  { grade: 2, range: "0.03–0.09%", label: "Very Low", color: "#22c55e" },
  { grade: 3, range: "0.09–0.20%", label: "Low",      color: "#84cc16" },
  { grade: 4, range: "0.20–0.40%", label: "Moderate", color: "#f59e0b" },
  { grade: 5, range: "0.40–0.75%", label: "Fair",     color: "#f59e0b" },
  { grade: 6, range: "0.75–1.5%",  label: "High",     color: "#ef4444" },
  { grade: 7, range: "1.5–3.0%",   label: "Very High",color: "#ef4444" },
  { grade: 8, range: "> 3.0%",     label: "Extreme",  color: "#7f1d1d" },
];
const ISI_GRADES = [
  { grade: "A", label: "Superfine",  minCsp: 2800, maxTrash: 0.2,  color: "#22c55e",  export: true  },
  { grade: "B", label: "Fine",       minCsp: 2200, maxTrash: 0.5,  color: "#3b82f6",  export: true  },
  { grade: "C", label: "Standard",   minCsp: 1800, maxTrash: 1.0,  color: "#f59e0b",  export: false },
  { grade: "D", label: "Substandard",minCsp: 0,    maxTrash: 99,   color: "#ef4444",  export: false },
];

/* ─── Grade mapping helpers ─────────────────────────────────────────────── */
function leafGradeFor(trash: number) {
  return trash < 0.03 ? 1 : trash < 0.09 ? 2 : trash < 0.20 ? 3 :
         trash < 0.40 ? 4 : trash < 0.75 ? 5 : trash < 1.5  ? 6 :
         trash < 3.0  ? 7 : 8;
}

function usdaGradeFor(isiGrade: string, leafGrade: number) {
  if (isiGrade === "A") return leafGrade <= 2 ? USDA_GRADES[0] : leafGrade <= 3 ? USDA_GRADES[1] : USDA_GRADES[2];
  if (isiGrade === "B") return leafGrade <= 3 ? USDA_GRADES[2] : USDA_GRADES[3];
  if (isiGrade === "C") return leafGrade <= 5 ? USDA_GRADES[4] : USDA_GRADES[5];
  return USDA_GRADES[6];
}

/* ─── Pipeline steps ─────────────────────────────────────────────────────── */
const STEPS = [
  { id: "iq",      label: "Image quality check",       icon: Zap },
  { id: "fiber",   label: "Fiber type identification", icon: Microscope },
  { id: "leaf",    label: "Leaf / trash grading",      icon: Leaf },
  { id: "color",   label: "Color & reflectance",       icon: Activity },
  { id: "grade",   label: "Cotton grade classification",icon: Award },
];

/* ─── Page ─────────────────────────────────────────────────────────────── */
export default function AnalyzePage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FabricAnalysisResult | null>(null);
  const [lotId, setLotId] = useState("");
  const [millName, setMillName] = useState("");
  const [operator, setOperator] = useState("MMN");
  const [showRef, setShowRef] = useState(false);
  const [showTips, setShowTips] = useState(false);

  const onDrop = useCallback((files: File[]) => {
    if (!files[0]) return;
    setFile(files[0]);
    setPreview(URL.createObjectURL(files[0]));
    setError(null); setResult(null);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] }, maxFiles: 1,
  });

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const handleAnalyze = async () => {
    if (!file) return;
    setLoading(true); setError(null); setResult(null); setStep(0);

    const timer = setInterval(() => setStep(s => Math.min(s + 1, STEPS.length - 1)), 1400);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (lotId) fd.append("lot_id", lotId);
      if (millName) fd.append("mill_name", millName);
      fd.append("operator", operator);

      const res = await apiFetch("/analyze-fabric", { method: "POST", body: fd });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))).detail) ?? `Failed (${res.status})`);
      setResult(await res.json() as FabricAnalysisResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      clearInterval(timer);
      setStep(STEPS.length);
      setLoading(false);
    }
  };

  /* derived grade data */
  const isi = result ? (ISI_GRADES.find(g => g.grade === result.quality_grade?.grade) ?? ISI_GRADES[3]) : null;
  const leafGrade = result ? leafGradeFor(result.contamination?.trash_percent ?? 0) : null;
  const leafInfo  = leafGrade ? (LEAF_GRADES.find(l => l.grade === leafGrade) ?? LEAF_GRADES[7]) : null;
  const usda = (isi && leafGrade) ? usdaGradeFor(isi.grade, leafGrade) : null;

  return (
    <div className="flex flex-col min-h-full bg-secondary/10 p-4 md:p-8 max-w-5xl mx-auto w-full space-y-5">

      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-green-500/10 text-green-700 dark:text-green-400 text-xs font-medium mb-3">
          <Award className="h-3 w-3" />
          USDA AMS-COTTON-1 · BIS IS:1117 · ICE Futures benchmarks
        </div>
        <h1 className="text-3xl font-bold flex items-center gap-3 mb-1">
          <Leaf className="h-8 w-8 text-green-600" />
          Cotton Grade Finder
        </h1>
        <p className="text-muted-foreground text-sm">
          Upload a cotton fabric or raw cotton image to receive an instant USDA grade classification,
          ISI quality grade, leaf/trash grade, and market premium estimate — powered by computer vision
          trained on USDA AMS, NCC, and BIS grading standards.
        </p>
      </div>

      {/* Grade reference guide */}
      <Card className="border-green-500/25 bg-green-500/5">
        <CardHeader className="pb-2 pt-4 px-5 cursor-pointer select-none" onClick={() => setShowRef(v => !v)}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
              <BarChart3 className="h-4 w-4" />
              <span className="text-sm font-semibold">Cotton Grading Reference (USDA / BIS IS:1117)</span>
            </div>
            {showRef ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </div>
        </CardHeader>
        {showRef && (
          <CardContent className="pb-4 px-5 pt-0 space-y-4">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">USDA Universal HVI Color Grades</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th className="text-left py-1 pr-3 font-medium">Code</th>
                      <th className="text-left py-1 pr-3 font-medium">Grade Name</th>
                      <th className="text-left py-1 pr-3 font-medium">Abbr.</th>
                      <th className="text-left py-1 pr-3 font-medium">Min Rd</th>
                      <th className="text-left py-1 pr-3 font-medium">Max +b</th>
                      <th className="text-left py-1 font-medium">ICE Premium</th>
                    </tr>
                  </thead>
                  <tbody>
                    {USDA_GRADES.map(g => (
                      <tr key={g.code} className="border-b border-border/30">
                        <td className="py-1 pr-3 font-mono font-bold" style={{ color: g.color }}>{g.code}</td>
                        <td className="py-1 pr-3">{g.name}</td>
                        <td className="py-1 pr-3 font-bold" style={{ color: g.color }}>{g.short}</td>
                        <td className="py-1 pr-3 font-mono">{g.minRd}</td>
                        <td className="py-1 pr-3 font-mono">{g.maxPb < 99 ? g.maxPb : "—"}</td>
                        <td className="py-1 font-semibold" style={{ color: g.color }}>{g.premium}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Leaf Grades (Trash Content)</p>
              <div className="flex flex-wrap gap-2">
                {LEAF_GRADES.map(l => (
                  <div key={l.grade} className="rounded-md px-2.5 py-1.5 border text-xs" style={{ borderColor: l.color + "50", background: l.color + "12" }}>
                    <span className="font-bold" style={{ color: l.color }}>L{l.grade}</span>
                    <span className="text-muted-foreground ml-1.5">{l.range} · {l.label}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">ISI Grades (BIS IS:1117 — India)</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ISI_GRADES.map(g => (
                  <div key={g.grade} className="rounded-lg p-2.5 border text-xs" style={{ borderColor: g.color + "40", background: g.color + "10" }}>
                    <div className="font-black text-lg" style={{ color: g.color }}>Grade {g.grade}</div>
                    <div className="font-semibold">{g.label}</div>
                    <div className="text-muted-foreground mt-1">CSP ≥{g.minCsp} · Trash ≤{g.maxTrash}%</div>
                    <div className="mt-1">{g.export ? "✓ Export eligible" : "Domestic use"}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-blue-500/10 border border-blue-500/20 px-3 py-2">
              <Info className="h-3.5 w-3.5 text-blue-500 mt-0.5 shrink-0" />
              <p className="text-[11px] text-muted-foreground">
                <span className="font-semibold text-foreground">Sources:</span> USDA AMS-COTTON-1 (Universal HVI Standards), National Cotton Council (NCC) grading guidelines, BIS IS:1117 (Indian cotton quality standards), ICE futures daily cotton grade differentials, FAO cotton quality assessment manual.
              </p>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Metadata */}
      <Card>
        <CardContent className="pt-5 pb-5 grid md:grid-cols-3 gap-4">
          {[
            { label: "Lot ID", val: lotId, set: setLotId, ph: "e.g. CTN-2025-001" },
            { label: "Mill / Gin name", val: millName, set: setMillName, ph: "" },
            { label: "Operator", val: operator, set: setOperator, ph: "MMN" },
          ].map(f => (
            <label key={f.label} className="text-sm font-medium">
              {f.label}
              <input className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm font-normal"
                value={f.val} onChange={e => f.set(e.target.value)} placeholder={f.ph} />
            </label>
          ))}
        </CardContent>
      </Card>

      {/* Capture tips */}
      <Card className="border-blue-500/25 bg-blue-500/5">
        <CardHeader className="pb-2 pt-4 px-5 cursor-pointer select-none" onClick={() => setShowTips(v => !v)}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
              <Camera className="h-4 w-4" />
              <span className="text-sm font-semibold">How to photograph cotton for accurate grading</span>
            </div>
            {showTips ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </div>
        </CardHeader>
        {showTips && (
          <CardContent className="pb-4 px-5 pt-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { icon: <Move className="h-4 w-4 text-green-600" />, title: "Flat, neutral background",
                  desc: "Spread cotton on a clean dark mat. For raw cotton, press loosely flat to expose fiber structure." },
                { icon: <Sun className="h-4 w-4 text-yellow-500" />, title: "Natural daylight — no flash",
                  desc: "USDA Rd (reflectance) and +b (yellowness) values are only accurate under neutral white light. Flash causes +b overread." },
                { icon: <Focus className="h-4 w-4 text-blue-500" />, title: "Top-down view",
                  desc: "Camera parallel to surface. Angled shots alter apparent color and distort leaf/trash area measurements." },
                { icon: <Star className="h-4 w-4 text-amber-500" />, title: "Sharp, in-focus image",
                  desc: "Tap the cotton sample to lock auto-focus. Blurry images cannot produce reliable leaf grade counts." },
              ].map(t => (
                <div key={t.title} className="flex gap-2.5 p-2.5 rounded-lg bg-background/60 border border-border/50">
                  <div className="mt-0.5 shrink-0">{t.icon}</div>
                  <div>
                    <p className="text-xs font-semibold">{t.title}</p>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">{t.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Upload */}
      <Card className="border-dashed border-2">
        <CardContent className="p-0">
          <div {...getRootProps()} className={`p-8 flex flex-col items-center cursor-pointer transition-colors ${isDragActive ? "bg-green-500/5" : "hover:bg-secondary/30"}`}>
            <input {...getInputProps()} />
            <UploadCloud className="h-10 w-10 text-green-600 mb-3" />
            <p className="font-medium">{isDragActive ? "Drop here" : "Drop cotton image or click to browse"}</p>
            <p className="text-xs text-muted-foreground mt-1">Raw cotton, yarn, or woven fabric · JPEG · PNG · WebP</p>
          </div>
          {preview && (
            <div className="px-4 pb-4 flex flex-col items-center gap-2">
              <img src={preview} alt="preview" className="max-h-48 rounded-lg border object-contain" />
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <FileImage className="h-3 w-3" />{file?.name}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive border border-destructive/30 rounded-lg px-4 py-3">{error}</p>}

      {/* Pipeline progress */}
      {loading && (
        <Card>
          <CardContent className="pt-4 pb-4 px-5 space-y-2">
            {STEPS.map((s, i) => {
              const done = step > i;
              const active = step === i;
              return (
                <div key={s.id} className={`flex items-center gap-3 text-sm transition-opacity ${i > step + 1 ? "opacity-30" : ""}`}>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${done ? "bg-green-500" : active ? "bg-green-500/20" : "bg-secondary"}`}>
                    {done ? <CheckCircle2 className="h-3.5 w-3.5 text-white" /> :
                     active ? <Loader2 className="h-3 w-3 animate-spin text-green-600" /> :
                     <s.icon className="h-3 w-3 text-muted-foreground" />}
                  </div>
                  <span className={done ? "line-through text-muted-foreground/50" : active ? "font-medium text-green-700 dark:text-green-400" : "text-muted-foreground"}>{s.label}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <Button size="lg" className="w-full sm:w-auto min-h-12 bg-green-700 hover:bg-green-800 text-white"
        onClick={handleAnalyze} disabled={!file || loading}>
        {loading
          ? <><Loader2 className="h-5 w-5 animate-spin mr-2" />Grading cotton sample…</>
          : <><Award className="mr-2 h-4 w-4" />Find Cotton Grade</>}
      </Button>

      {/* ─── Inline Results ──────────────────────────────────────────────── */}
      {result && usda && isi && leafInfo && (
        <div className="space-y-5">

          {/* Hero grade banner */}
          <Card className="border-2" style={{ borderColor: isi.color + "55", background: isi.color + "08" }}>
            <CardContent className="pt-6 pb-6">
              <div className="flex flex-col md:flex-row gap-6 items-center">
                {/* ISI Grade badge */}
                <div className="flex flex-col items-center shrink-0">
                  <div className="w-28 h-28 rounded-2xl flex items-center justify-center border-4 shadow-lg"
                    style={{ borderColor: isi.color, background: isi.color + "18" }}>
                    <div>
                      <div className="text-xs font-semibold text-center" style={{ color: isi.color }}>ISI GRADE</div>
                      <div className="text-5xl font-black text-center" style={{ color: isi.color }}>{isi.grade}</div>
                      <div className="text-xs font-semibold text-center" style={{ color: isi.color }}>{isi.label}</div>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {isi.export ? "✓ Export eligible" : "Domestic grade"}
                  </div>
                </div>

                {/* Grade breakdown */}
                <div className="flex-1 space-y-2.5 w-full">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-2xl font-black">{usda.name}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
                      style={{ background: usda.color }}>USDA {usda.code} · {usda.short}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold border"
                      style={{ borderColor: usda.color, color: usda.color }}>ICE: {usda.premium}</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
                    {[
                      { label: "Cotton purity", val: `${Math.round(result.blend_percentage?.cotton ?? 100)}%`,
                        sub: result.fiber_composition?.primary_type ?? "Cotton", ok: (result.blend_percentage?.cotton ?? 0) >= 90 },
                      { label: "Leaf grade", val: `L${leafInfo.grade}`,
                        sub: leafInfo.label, ok: leafInfo.grade <= 3 },
                      { label: "Trash",
                        val: `${(result.contamination?.trash_percent ?? 0).toFixed(2)}%`,
                        sub: leafInfo.range, ok: (result.contamination?.trash_percent ?? 0) < 0.4 },
                      { label: "Image quality",
                        val: `${result.image_quality?.score ?? 0}/100`,
                        sub: result.image_quality?.status ?? "", ok: (result.image_quality?.score ?? 0) >= 65 },
                    ].map(m => (
                      <div key={m.label} className="rounded-xl border bg-background p-3 text-center">
                        <div className="text-xs text-muted-foreground mb-1">{m.label}</div>
                        <div className={`text-xl font-black ${m.ok ? "text-green-600" : "text-amber-600"}`}>{m.val}</div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">{m.sub}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* USDA Grade scale */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="h-4 w-4 text-green-600" />
                USDA Grade Scale — Your Position
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {USDA_GRADES.map(g => {
                const isThis = g.code === usda.code;
                return (
                  <div key={g.code} className={`flex items-center gap-3 rounded-lg px-3 py-2 transition-all ${isThis ? "border-2 shadow-sm" : "border border-border/30 opacity-60"}`}
                    style={isThis ? { borderColor: g.color, background: g.color + "10" } : {}}>
                    <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0"
                      style={{ background: g.color }}>{g.short}</div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{g.name}</span>
                        <span className="text-xs text-muted-foreground">#{g.code}</span>
                        {isThis && <span className="text-xs font-bold px-1.5 py-0.5 rounded" style={{ background: g.color + "25", color: g.color }}>← Your sample</span>}
                      </div>
                      <div className="text-[11px] text-muted-foreground">Rd ≥{g.minRd}{g.maxPb < 99 ? ` · +b ≤${g.maxPb}` : ""}</div>
                    </div>
                    <div className="text-sm font-bold shrink-0" style={{ color: g.color }}>{g.premium}</div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Leaf grade detail + contamination */}
          <div className="grid md:grid-cols-2 gap-5">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Leaf className="h-4 w-4 text-amber-600" />
                  Leaf & Contamination Grade
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl flex items-center justify-center border-2 text-3xl font-black shrink-0"
                    style={{ borderColor: leafInfo.color, color: leafInfo.color, background: leafInfo.color + "12" }}>
                    L{leafInfo.grade}
                  </div>
                  <div>
                    <div className="text-lg font-bold">{leafInfo.label}</div>
                    <div className="text-sm text-muted-foreground">Trash content: {leafInfo.range}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Measured: {(result.contamination?.trash_percent ?? 0).toFixed(3)}%
                    </div>
                  </div>
                </div>
                <div className="space-y-2 pt-2 border-t">
                  {(result.contamination?.detections ?? []).length > 0 ? (
                    result.contamination.detections.slice(0, 4).map((d, i) => (
                      <div key={i} className="flex justify-between text-xs">
                        <span className="text-muted-foreground capitalize">{d.type}</span>
                        <span className="font-mono font-semibold">{d.area_percent.toFixed(2)}% · {d.count} spots</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-green-600 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" />No significant contamination detected
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-green-600" />
                  Market & Processing
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-lg border p-3 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">ICE price differential</span>
                    <span className="font-bold" style={{ color: usda.color }}>{usda.premium}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Export eligibility (ISI)</span>
                    <span className={`font-bold ${isi.export ? "text-green-600" : "text-red-500"}`}>
                      {isi.export ? "✓ Eligible" : "✗ Not eligible"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Recommended spinning</span>
                    <span className="font-semibold text-xs">
                      {isi.grade === "A" ? "Ne 60–120s (fine count)" :
                       isi.grade === "B" ? "Ne 30–60s (medium count)" :
                       isi.grade === "C" ? "Ne 10–30s (coarse count)" : "Blending / waste"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Ginning ratio est.</span>
                    <span className="font-semibold">
                      {isi.grade === "A" ? "36–40%" : isi.grade === "B" ? "33–36%" : "28–33%"} lint
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Fiber composition */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Microscope className="h-4 w-4 text-violet-500" />
                Fiber Composition & Findings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {Object.entries(result.blend_percentage ?? {})
                  .filter(([k]) => ["cotton","polyester","lycra"].includes(k))
                  .map(([k, v]) => (
                    <div key={k} className="rounded-lg border bg-secondary/30 p-3">
                      <div className="text-xs text-muted-foreground capitalize mb-0.5">{k}</div>
                      <div className="text-2xl font-black font-mono">{Math.round(v as number)}%</div>
                      <div className="h-1.5 rounded-full bg-secondary overflow-hidden mt-1.5">
                        <div className="h-full rounded-full bg-green-500" style={{ width: `${v}%` }} />
                      </div>
                    </div>
                  ))}
              </div>
              {result.findings?.length > 0 && (
                <div className="pt-2 border-t space-y-1.5">
                  {result.findings.slice(0, 5).map((f, i) => (
                    <div key={i} className="text-xs text-muted-foreground flex gap-2 items-start">
                      <span className="text-green-500 mt-0.5 shrink-0">•</span>{f}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Grading note */}
          <div className="flex items-start gap-2.5 rounded-lg bg-secondary/50 border border-border px-4 py-3">
            <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              <span className="font-semibold text-foreground">Grading methodology:</span> Image-based classification per USDA AMS-COTTON-1 universal HVI color standards. Rd (reflectance) and +b (yellowness) proxies extracted from LAB color space. Leaf grade computed from morphological trash detection. ISI grades per BIS IS:1117. For certified trading purposes, official USDA Classing Office or ISI laboratory testing is required. ID: {result.analysis_id}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
