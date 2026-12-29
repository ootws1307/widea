import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">There is nothing here</h1>
      <p className="mt-3 text-muted">
        The page may have been removed.{" "}
        <Link href="/ideas" className="text-ink underline">
          Browse all ideas
        </Link>
      </p>
    </>
  );
}
