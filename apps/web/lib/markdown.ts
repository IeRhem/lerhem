import "server-only";
import { Marked } from "marked";
import { codeToHtml } from "shiki";

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function renderMarkdownToHtml(markdown: string): Promise<string> {
  const codeBlocks: Array<{ placeholder: string; html: string }> = [];
  let blockIndex = 0;

  const instance = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      html(token) {
        return escapeHtml(token.text);
      },
      code(token) {
        const placeholder = `<!--SHIKI_BLOCK_${blockIndex++}-->`;
        codeBlocks.push({
          placeholder,
          html: JSON.stringify({
            code: token.text,
            lang: (token.lang || "text").trim().split(/\s+/)[0] || "text",
          }),
        });
        return placeholder;
      },
    },
  });

  let rendered = await instance.parse(markdown);

  for (const block of codeBlocks) {
    const { code, lang } = JSON.parse(block.html) as {
      code: string;
      lang: string;
    };
    let highlighted: string;
    try {
      highlighted = await codeToHtml(code, {
        lang,
        theme: "github-dark",
      });
    } catch {
      highlighted = `<pre><code>${escapeHtml(code)}</code></pre>`;
    }
    rendered = rendered.replace(block.placeholder, highlighted);
  }

  return rendered;
}
