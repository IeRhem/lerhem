import { renderMarkdownToHtml } from "@/lib/markdown";
import MarkdownArticleEnhancer from "./MarkdownArticleEnhancer";

export default async function MarkdownArticle({
  markdown,
}: {
  markdown: string;
}) {
  const html = await renderMarkdownToHtml(markdown);

  return (
    <MarkdownArticleEnhancer>
      <div
        className="max-w-none space-y-6 text-lg leading-relaxed text-foreground [&_a]:text-secondary [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:border-l-4 [&_blockquote]:border-secondary [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground [&_code]:rounded-md [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-sm [&_h1]:mt-10 [&_h1]:font-heading [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:mt-10 [&_h2]:font-heading [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:mt-8 [&_h3]:font-heading [&_h3]:text-xl [&_h3]:font-semibold [&_li]:ml-6 [&_li]:list-disc [&_ol>li]:list-decimal [&_pre]:overflow-x-auto [&_pre]:rounded-2xl [&_pre]:p-5 [&_pre_code]:bg-transparent [&_pre_code]:p-0"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </MarkdownArticleEnhancer>
  );
}
