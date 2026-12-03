"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function MarkdownArticleEnhancer({
  children,
}: {
  children: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const cleanups: Array<() => void> = [];
    const blocks = root.querySelectorAll("pre");

    blocks.forEach((pre) => {
      if (pre.dataset.copyAttached === "1") return;
      pre.dataset.copyAttached = "1";
      pre.style.position = "relative";

      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Copy";
      button.setAttribute("aria-label", "Copy code block to clipboard");
      button.className =
        "absolute top-3 right-3 rounded-lg border border-border bg-card/90 px-2.5 py-1 font-sans text-xs font-medium text-foreground backdrop-blur-xs transition-opacity hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

      let resetTimer: ReturnType<typeof setTimeout> | null = null;
      const handleClick = async () => {
        const codeText = pre.querySelector("code")?.textContent ?? pre.textContent ?? "";
        try {
          await navigator.clipboard.writeText(codeText);
          button.textContent = "Copied";
          button.setAttribute("aria-label", "Code copied to clipboard");
          if (resetTimer) clearTimeout(resetTimer);
          resetTimer = setTimeout(() => {
            button.textContent = "Copy";
            button.setAttribute("aria-label", "Copy code block to clipboard");
          }, 2000);
        } catch {
          button.textContent = "Copy failed";
        }
      };

      button.addEventListener("click", handleClick);
      pre.appendChild(button);

      cleanups.push(() => {
        if (resetTimer) clearTimeout(resetTimer);
        button.removeEventListener("click", handleClick);
        button.remove();
        delete pre.dataset.copyAttached;
      });
    });

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return <div ref={containerRef}>{children}</div>;
}
