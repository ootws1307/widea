import { z } from "zod";
import { LIMITS } from "./limits";

/** "Navigation Bar" and "#navigation_bar" both become "navigation-bar". */
export function normalizeTag(tag: string) {
  return tag
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

const text = (min: number, max: number) => {
  const message = `Use ${min} to ${max.toLocaleString("en")} characters.`;
  return z.string(message).trim().min(min, message).max(max, message);
};
const tagCount = `Add 1 to ${LIMITS.tags} tags.`;

export const ideaInput = z.object({
  title: text(5, LIMITS.title),
  summary: text(10, LIMITS.summary),
  body: text(20, LIMITS.body),
  tags: z
    .array(z.string(), tagCount)
    .transform((tags) => [...new Set(tags.map(normalizeTag).filter(Boolean))])
    .pipe(
      z
        .array(z.string().max(LIMITS.tag, `Keep each tag under ${LIMITS.tag} characters.`))
        .min(1, tagCount)
        .max(LIMITS.tags, tagCount),
    ),
  demoHtml: z
    .string()
    .max(LIMITS.demoHtml, "Keep the demo under 100,000 characters.")
    .nullish()
    .transform((html) => html?.trim() || null),
});

export type IdeaInput = z.infer<typeof ideaInput>;

/** One readable message per field, for forms and API responses alike. */
export function fieldErrors(error: z.ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    fields[String(issue.path[0] ?? "body")] ??= issue.message;
  }
  return fields;
}
