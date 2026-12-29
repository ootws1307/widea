import Link from "next/link";

export function Pager({
  page,
  hasMore,
  href,
}: {
  page: number;
  hasMore: boolean;
  href: (page: number) => string;
}) {
  if (page === 1 && !hasMore) return null;
  return (
    <nav aria-label="Pages" className="mt-12 flex gap-3">
      {page > 1 && (
        <Link href={href(page - 1)} className="button">
          Previous
        </Link>
      )}
      {hasMore && (
        <Link href={href(page + 1)} className="button">
          Next
        </Link>
      )}
    </nav>
  );
}

export function parsePage(value: string | string[] | undefined) {
  return Math.min(Math.max(Math.trunc(Number(value)) || 1, 1), 1000);
}
