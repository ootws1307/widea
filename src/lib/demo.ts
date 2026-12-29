/**
 * Demos are untrusted HTML from members. The `sandbox` directive gives them an
 * origin of their own, so they cannot reach cookies, storage or the site, and
 * everything that would touch the network is blocked.
 */
const POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "media-src data: blob:",
  "font-src data:",
  "form-action 'none'",
  "base-uri 'none'",
].join("; ");

export const DEMO_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": `sandbox allow-scripts; ${POLICY}; frame-ancestors 'self'`,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "private, no-cache",
};

/** The policy is repeated inside so that `srcdoc` previews are confined too. */
export function demoDocument(html: string) {
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${POLICY}"><meta name="viewport" content="width=device-width, initial-scale=1">${html}`;
}
