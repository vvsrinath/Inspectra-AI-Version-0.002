interface BlendData {
  cotton: number;
  polyester: number;
  lycra: number;
  confidence: number;
  is_estimate: boolean;
  note?: string;
}

interface Props {
  blend: BlendData;
}

const SEGMENTS = [
  { key: "cotton" as const,    label: "Cotton",    color: "#10b981", bgColor: "bg-emerald-500" },
  { key: "polyester" as const, label: "Polyester", color: "#3b82f6", bgColor: "bg-blue-500" },
  { key: "lycra" as const,     label: "Lycra",     color: "#8b5cf6", bgColor: "bg-violet-500" },
];

export function BlendPercentageBar({ blend }: Props) {
  return (
    <div className="space-y-3">
      {/* Stacked bar */}
      <div className="h-5 w-full rounded-full overflow-hidden flex">
        {SEGMENTS.map((seg) => {
          const pct = blend[seg.key];
          if (pct < 0.5) return null;
          return (
            <div
              key={seg.key}
              className={`${seg.bgColor} transition-all`}
              style={{ width: `${pct}%` }}
              title={`${seg.label}: ${pct}%`}
            />
          );
        })}
      </div>

      {/* Legend with values */}
      <div className="grid grid-cols-3 gap-2">
        {SEGMENTS.map((seg) => (
          <div key={seg.key} className="flex flex-col items-center p-2 rounded-lg bg-secondary/40">
            <div className="flex items-center gap-1.5 mb-1">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: seg.color }}
              />
              <span className="text-xs text-muted-foreground">{seg.label}</span>
            </div>
            <span className="text-lg font-bold">{blend[seg.key].toFixed(1)}%</span>
          </div>
        ))}
      </div>

      {blend.is_estimate && (
        <p className="text-[11px] text-muted-foreground italic leading-tight">
          * Visual estimate — confidence {blend.confidence}%.{" "}
          {blend.note ?? "Laboratory testing required for certified composition."}
        </p>
      )}
    </div>
  );
}
