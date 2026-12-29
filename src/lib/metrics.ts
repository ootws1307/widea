/** Shared with the browser, so this file must stay free of server imports. */
export const METRICS = ["creativity", "practicality", "result"] as const;
export type Metric = (typeof METRICS)[number];
export type RankBy = Metric | "overall";

export const METRIC_TEXT: Record<Metric, { label: string; question: string }> = {
  creativity: { label: "Creativity", question: "How fresh does it feel?" },
  practicality: { label: "Practicality", question: "How easily does it fit and get built?" },
  result: { label: "Result", question: "How well does it solve the problem?" },
};

/** `top` ranks by the overall score, a metric by that metric alone. */
export const SORTS = ["relevance", "new", "top", ...METRICS] as const;
export type Sort = (typeof SORTS)[number];
