import { METRIC_TEXT, METRICS } from "@/lib/metrics";
import type { Stats } from "@/lib/stats";

export function MetricBars({ stats }: { stats: Stats }) {
  return (
    <dl className="grid gap-3 text-sm">
      {METRICS.map((metric) => (
        <div key={metric}>
          <div className="flex justify-between">
            <dt>{METRIC_TEXT[metric].label}</dt>
            <dd className="font-medium tabular-nums">{stats[metric].toFixed(1)}</dd>
          </div>
          <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${(stats[metric] / 5) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </dl>
  );
}
