import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  heatmapB64: string;
  originalSrc?: string;
}

export function AttentionHeatmap({ heatmapB64, originalSrc }: Props) {
  const [showHeatmap, setShowHeatmap] = useState(true);

  if (!heatmapB64) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Regions with higher texture complexity drive the fiber analysis.
        </p>
        {originalSrc && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={() => setShowHeatmap((v) => !v)}
          >
            {showHeatmap ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showHeatmap ? "Show original" : "Show heatmap"}
          </Button>
        )}
      </div>

      <div className="relative rounded-lg overflow-hidden border aspect-square max-w-xs mx-auto">
        {showHeatmap ? (
          <img
            src={`data:image/jpeg;base64,${heatmapB64}`}
            alt="Attention heatmap"
            className="w-full h-full object-cover"
          />
        ) : (
          originalSrc && (
            <img
              src={originalSrc}
              alt="Original fabric"
              className="w-full h-full object-cover"
            />
          )
        )}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
          <div className="flex justify-between items-end">
            <span className="text-white text-[10px]">Low attention</span>
            <div className="flex gap-0.5 items-center">
              {["#0d0887","#6a00a8","#b12a90","#e16462","#fca636","#f0f921"].map((c) => (
                <div key={c} className="w-3 h-2 rounded-sm" style={{ background: c }} />
              ))}
            </div>
            <span className="text-white text-[10px]">High</span>
          </div>
        </div>
      </div>
    </div>
  );
}
