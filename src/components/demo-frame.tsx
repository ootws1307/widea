/**
 * Shows a member's demo. Without `interactive` its scripts stay off, which is
 * what the small previews in lists use.
 */
export function DemoFrame({
  slug,
  title,
  interactive = false,
  className,
}: {
  slug: string;
  title: string;
  interactive?: boolean;
  className?: string;
}) {
  return (
    <iframe
      src={`/demos/${slug}`}
      title={`Demo of ${title}`}
      sandbox={interactive ? "allow-scripts" : ""}
      loading="lazy"
      tabIndex={interactive ? undefined : -1}
      className={`bg-white ${className ?? ""}`}
    />
  );
}
