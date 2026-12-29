import { METRIC_TEXT, type RankBy } from "@/lib/metrics";
import type { Stats } from "@/lib/stats";

export function Score({ stats, by = "overall" }: { stats: Stats | null; by?: RankBy }) {
  if (!stats) return <span className="text-muted">Not rated yet</span>;
  return (
    <span className="whitespace-nowrap">
      <span className="font-semibold tabular-nums">{stats[by].toFixed(1)}</span>
      <span className="text-muted">
        {by !== "overall" && ` ${METRIC_TEXT[by].label.toLowerCase()}`} from {stats.count}{" "}
        {stats.count === 1 ? "rating" : "ratings"}
      </span>
    </span>
  );
}
