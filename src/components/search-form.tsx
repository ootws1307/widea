import Form from "next/form";

export function SearchForm({ q }: { q?: string }) {
  return (
    <Form action="/ideas" role="search" className="mt-8 flex max-w-xl gap-2">
      <input
        key={q}
        type="search"
        name="q"
        defaultValue={q}
        aria-label="Search ideas"
        placeholder="Navigation bar, game menu, empty state…"
        className="field min-h-12 px-4 text-base"
      />
      <button className="button button-primary min-h-12 px-5">Search</button>
    </Form>
  );
}
