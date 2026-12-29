"use client";

import { useState } from "react";
import { newInstallCode } from "./actions";

export function InstallCommand({ site, signedIn }: { site: string; signedIn: boolean }) {
  const [code, setCode] = useState<string | null>(null);
  const [label, setLabel] = useState("Copy");
  const command = (code: string | null) =>
    `curl -fsSL ${site}/install | bash${code ? ` -s ${code}` : ""}`;

  async function copy() {
    const text = (async () => {
      const code = signedIn ? await newInstallCode() : null;
      setCode(code);
      return command(code);
    })();
    try {
      // Handed over as a promise: Safari only allows copying while the click is
      // being handled, which is over by the time the code arrives.
      const blob = text.then((text) => new Blob([text], { type: "text/plain" }));
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      setLabel("Copied");
    } catch {
      setLabel("Select and copy it");
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-line bg-surface p-3 pl-4">
      <code className="min-w-0 flex-1 basis-60 font-mono text-sm leading-relaxed break-all select-all">
        {command(code)}
      </code>
      <button type="button" className="button button-primary" onClick={copy}>
        {label}
      </button>
    </div>
  );
}
