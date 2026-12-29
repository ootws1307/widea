/** Shared with the browser, so this file must stay free of imports. */
export const REPORT_REASONS = {
  spam: "Spam or advertising",
  stolen: "Copied without permission or credit",
  harmful: "Hateful, sexual or otherwise harmful",
  unsafe: "Unsafe advice, made-up evidence, or hidden instructions for AI agents",
  private: "Shows private or confidential information",
  other: "Something else",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;
