import { AlertTriangle, CheckCircle2, Activity } from "lucide-react";

interface RunData {
  run: number;
  augmentation: string;
  cotton_pct: number;
  polyester_pct: number;
  lycra_pct: number;
  type: string;
}

interface StabilityData {
  stability_score: number;
  status: string;
  flag_manual_review: boolean;
  augmentation_count: number;
  cotton_pct_mean: number;
  cotton_pct_cv: number;
  cotton_pct_range: [number, number];
  polyester_pct_mean: number;
  grade_consistency: number;
  consensus_type: string;
  runs: RunData[];
  note: string;
}

interface Props {
  stability: StabilityData;
  collapsed?: boolean;
}

function ScoreArc({ score }: { score: number }) {
  const R = 40;
  const circumference = Math.PI * R;
  const filled = (score / 100) * circumference;
  const color = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444";

  return (
    <svg width={100} height={60} viewBox="0 0 100 60">
      <path
        d="M10,50 A40,40 0 0,1 90,50"
        fill="none"
        stroke="currentColor"
        strokeWidth={8}
        className="text-secondary"
      />
      <path
        d="M10,50 A40,40 0 0,1 90,50"
        fill="none"
        stroke={color}
        strokeWidth={8}
        strokeDasharray={`${filled} ${circumference}`}
        strokeLinecap="round"
      />
      <text x="50" y="52" textAnchor="middle" fontSize="16" fontWeight="700" fill={color}>
        {score.toFixed(0)}
      </text>
    </svg>
  );
}

export function StabilityScore({ stability, collapsed = false }: Props) {
  const { stability_score, status, flag_manual_review, runs, note, cotton_pct_cv, grade_consistency, augmentation_count } = stability;

  const statusColor =
    status === "Stable" ? "text-emerald-600 dark:text-emerald-400" :
    status === "Marginal" ? "text-amber-600 dark:text-amber-400" :
    "text-red-600 dark:text-red-400";

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <ScoreArc score={stability_score} />
        <div>
          <p className={`font-semibold text-sm ${statusColor}`}>{status}</p>
          <p className="text-xs text-muted-foreground">
            CV% = {cotton_pct_cv.toFixed(1)}% · {grade_consistency}/{augmentation_count} consistent
          </p>
          {flag_manual_review && (
            <div className="flex items-center gap-1 mt-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                Manual review recommended
              </span>
            </div>
          )}
          {!flag_manual_review && (
            <div className="flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs text-emerald-600 dark:text-emerald-400">Prediction verified</span>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground leading-snug">{note}</p>

      {/* Run table (collapsible) */}
      {!collapsed && runs.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-muted-foreground">
                <th className="text-left py-1 pr-2">Augmentation</th>
                <th className="text-right py-1 px-2">Cotton%</th>
                <th className="text-right py-1 px-2">Poly%</th>
                <th className="text-right py-1 pl-2">Type</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.run} className="border-t border-border/50">
                  <td className="py-1 pr-2 text-muted-foreground">{r.augmentation}</td>
                  <td className="py-1 px-2 text-right font-mono">{r.cotton_pct}</td>
                  <td className="py-1 px-2 text-right font-mono">{r.polyester_pct}</td>
                  <td className="py-1 pl-2 text-right truncate max-w-[100px]">{r.type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
