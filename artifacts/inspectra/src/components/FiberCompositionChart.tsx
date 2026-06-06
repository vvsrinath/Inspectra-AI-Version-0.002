import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";

interface Props {
  primaryType: string;
  confidence: number;
  probabilities: Record<string, number>;
}

const COLORS: Record<string, string> = {
  "Pure Cotton":      "#10b981",
  "Cotton-Polyester": "#3b82f6",
  "Cotton-Lycra":     "#8b5cf6",
  "Pure Polyester":   "#f59e0b",
  "Polyester-Lycra":  "#ef4444",
};

const DEFAULT_COLOR = "#6b7280";

export function FiberCompositionChart({ primaryType, confidence, probabilities }: Props) {
  const entries = Object.entries(probabilities)
    .filter(([, v]) => v > 0.005)
    .sort(([, a], [, b]) => b - a);

  const data = entries.map(([name, value]) => ({
    name,
    value: Math.round(value * 100),
  }));

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-semibold text-sm">{primaryType}</p>
          <p className="text-xs text-muted-foreground">{confidence}% confidence</p>
        </div>
        <span
          className="text-xs px-2 py-0.5 rounded-full font-medium"
          style={{
            background: `${COLORS[primaryType] ?? DEFAULT_COLOR}20`,
            color: COLORS[primaryType] ?? DEFAULT_COLOR,
          }}
        >
          ML
        </span>
      </div>

      <ResponsiveContainer width="100%" height={160}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={40}
            outerRadius={65}
            paddingAngle={2}
            dataKey="value"
          >
            {data.map((entry) => (
              <Cell
                key={entry.name}
                fill={COLORS[entry.name] ?? DEFAULT_COLOR}
                opacity={entry.name === primaryType ? 1 : 0.55}
              />
            ))}
          </Pie>
          <Tooltip
            formatter={(val: number) => [`${val}%`, ""]}
            contentStyle={{ fontSize: 12 }}
          />
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 11 }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
