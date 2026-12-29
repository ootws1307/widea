import type { Stats } from "@/lib/stats";

export function Score({ stats }: { stats: Stats | null }) {
  if (!stats) return <span className="text-muted">Not rated yet</span>;
  return (
    <span className="whitespace-nowrap">
      <span className="font-semibold tabular-nums">{stats.overall.toFixed(1)}</span>
      <span className="text-muted">
        {" "}
        from {stats.count} {stats.count === 1 ? "rating" : "ratings"}
      </span>
    </span>
  );
}
