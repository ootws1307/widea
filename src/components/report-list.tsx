import { formatDate } from "@/lib/format";
import type { OpenReport } from "@/lib/moderation";
import { REPORT_REASONS } from "@/lib/report-reasons";

export function ReportList({ reports }: { reports: OpenReport[] }) {
  return (
    <ul className="grid gap-3 text-sm">
      {reports.map((report) => (
        <li key={report.reporter}>
          <p>
            <span className="font-medium">{REPORT_REASONS[report.reason]}</span>{" "}
            <span className="text-muted">
              {report.reporter}, {formatDate(report.createdAt)}
            </span>
          </p>
          {report.note && <p className="mt-0.5 break-words whitespace-pre-line">{report.note}</p>}
        </li>
      ))}
    </ul>
  );
}
