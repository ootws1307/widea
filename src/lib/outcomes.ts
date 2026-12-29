/**
 * How an idea turned out for its author. Shared with the browser, so this file
 * must stay free of server imports.
 */
export const OUTCOMES = {
  worked: "It worked",
  partly: "It partly worked",
  failed: "It did not work",
  untried: "Not tried yet",
} as const;

export type Outcome = keyof typeof OUTCOMES;
export const OUTCOME_KEYS = Object.keys(OUTCOMES) as [Outcome, ...Outcome[]];
