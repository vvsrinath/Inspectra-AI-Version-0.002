import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";

interface IQData {
  score: number;
  status: string;
  issues: string[];
  blur_score: number;
  brightness_score: number;
  saturation_score: number;
  resolution_ok: boolean;
  dimensions?: string;
}

interface Props {
  iq: IQData;
}

export function ImageQualityBadge({ iq }: Props) {
  const isGood     = iq.score >= 80;
  const isWarning  = iq.score >= 50 && iq.score < 80;
  const isBad      = iq.score < 50;

  const Icon = isGood ? CheckCircle2 : isWarning ? AlertTriangle : XCircle;
  const color = isGood ? "text-emerald-600 dark:text-emerald-400"
              : isWarning ? "text-amber-600 dark:text-amber-400"
              : "text-red-600 dark:text-red-400";
  const bg = isGood ? "bg-emerald-50 dark:bg-emerald-900/20"
           : isWarning ? "bg-amber-50 dark:bg-amber-900/20"
           : "bg-red-50 dark:bg-red-900/20";

  const sub_metrics = [
    { label: "Sharpness", value: iq.blur_score },
    { label: "Brightness", value: iq.brightness_score },
    { label: "Saturation", value: iq.saturation_score },
  ];

  return (
    <div className={`rounded-lg p-3 ${bg} space-y-2`}>
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 ${color}`} />
        <span className={`text-sm font-semibold ${color}`}>
          Image Quality: {iq.score.toFixed(0)}/100 — {iq.status}
        </span>
        {iq.dimensions && (
          <span className="text-xs text-muted-foreground ml-auto">{iq.dimensions}</span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {sub_metrics.map(({ label, value }) => (
          <div key={label} className="text-center">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="text-sm font-medium">{value.toFixed(0)}</div>
            <div className="h-1 rounded-full bg-secondary mt-1 overflow-hidden">
              <div
                className={`h-full rounded-full ${value >= 70 ? "bg-emerald-500" : value >= 40 ? "bg-amber-500" : "bg-red-500"}`}
                style={{ width: `${value}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {iq.issues.length > 0 && (
        <ul className="space-y-0.5">
          {iq.issues.map((issue, i) => (
            <li key={i} className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              {issue}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
