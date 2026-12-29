/** Shared with the browser, so this file must stay free of imports. */
export const LIMITS = {
  title: 100,
  summary: 200,
  body: 10_000,
  context: 500,
  evidence: 1000,
  tags: 8,
  tag: 30,
  demoHtml: 100_000,
  images: 4,
  imageBytes: 5 * 1024 * 1024,
  /** Longest side, in pixels, of the smaller copy that lists show. */
  smallImage: 800,
  note: 500,
  ideasPerDay: 20,
} as const;

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];
