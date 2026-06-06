import { ShieldCheck, ShieldAlert, ShieldX } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Detection {
  type: string;
  count: number;
  area_percent: number;
  severity: "Low" | "Moderate" | "High";
}

interface ContaminationData {
  level: string;
  overall_area_percent: number;
  trash_percent: number;
  detections: Detection[];
  clean: boolean;
  types_found: string[];
}

interface Props {
  contamination: ContaminationData;
}

const SEVERITY_COLORS = {
  Low:      "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  Moderate: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  High:     "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

const LEVEL_CONFIG = {
  None:     { icon: ShieldCheck, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
  Low:      { icon: ShieldCheck, color: "text-yellow-500",  bg: "bg-yellow-50 dark:bg-yellow-900/20" },
  Moderate: { icon: ShieldAlert, color: "text-orange-500",  bg: "bg-orange-50 dark:bg-orange-900/20" },
  High:     { icon: ShieldX,     color: "text-red-500",     bg: "bg-red-50 dark:bg-red-900/20" },
  Unknown:  { icon: ShieldAlert, color: "text-gray-400",    bg: "bg-gray-50 dark:bg-gray-900/20" },
};

export function ContaminationPanel({ contamination }: Props) {
  const cfg = LEVEL_CONFIG[contamination.level as keyof typeof LEVEL_CONFIG] ?? LEVEL_CONFIG.Unknown;
  const Icon = cfg.icon;

  return (
    <div className="space-y-3">
      {/* Level badge */}
      <div className={`flex items-center gap-2 p-3 rounded-lg ${cfg.bg}`}>
        <Icon className={`w-5 h-5 shrink-0 ${cfg.color}`} />
        <div>
          <p className={`font-semibold text-sm ${cfg.color}`}>
            {contamination.level} Contamination
          </p>
          <p className="text-xs text-muted-foreground">
            {contamination.overall_area_percent.toFixed(2)}% affected area
            {contamination.trash_percent > 0 ? ` · ${contamination.trash_percent}% trash` : ""}
          </p>
        </div>
      </div>

      {/* Per-type detections */}
      {contamination.detections.length > 0 ? (
        <div className="space-y-1.5">
          {contamination.detections.map((d, i) => (
            <div key={i} className="flex items-center justify-between text-sm px-1">
              <span className="text-muted-foreground">{d.type}</span>
              <div className="flex items-center gap-2">
                <span className="text-xs">{d.count} found · {d.area_percent.toFixed(2)}%</span>
                <span className={`text-xs px-1.5 py-0.5 rounded ${SEVERITY_COLORS[d.severity] ?? ""}`}>
                  {d.severity}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No contamination types detected.</p>
      )}
    </div>
  );
}
