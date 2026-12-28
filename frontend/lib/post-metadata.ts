import { z } from "zod";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";

const schema = z.object({
  title: z.string().min(1),
  date: z.union([
    z.iso.date(),
    z.iso.datetime({ offset: true }).transform(value => value.slice(0, 10)),
    z.date().transform(value => value.toISOString().slice(0, 10)),
  ]),
  kind: z.enum(["article", "study", "question", "reading"]).default("article"),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
  thumbnail: z.string().optional(),
  draft: z.boolean().optional(),
}).strict();

export type PostFields = z.infer<typeof schema> & { hasManualToc?: boolean };

const markdown = unified().use(remarkParse).use(remarkGfm);
const safeHtml = /^(?:<br\s*\/?>|<p style="text-align: center;">[^<>]*<\/p>)$/i;

export function parsePostMetadata(data: unknown, content: string): PostFields {
  const fields = schema.parse(data);
  const { kind } = fields;
  const tree = markdown.parse(content);
  if (kind !== "article") {
    visit(tree, node => {
      if (node.type === "html" && !safeHtml.test(node.value.trim())) {
        throw new Error("검토되지 않은 노트 HTML입니다.");
      }
      if (node.type === "link" || node.type === "definition" || node.type === "image") {
        const url = node.url.replace(/\s/g, "");
        if (/^[a-z][\w+.-]*:/i.test(url) && !/^(https?:|mailto:)/i.test(url)) {
          throw new Error("허용되지 않은 노트 링크입니다.");
        }
      }
    });
  }

  const hasManualToc = tree.children.some(block => block.type === "list" &&
    block.children.length >= 2 && block.children.every(item => {
      const first = item.children[0];
      const link = first?.type === "paragraph" && first.children[0];
      return link && link.type === "link" && link.url.startsWith("#");
    }));

  let description = fields.description?.trim();
  if (!description) {
    for (const block of tree.children) {
      if (block.type !== "paragraph") continue;
      const words: string[] = [];
      visit(block, node => {
        if (node.type === "text" || node.type === "inlineCode") words.push(node.value);
      });
      const text = words.join("").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
      if (text) {
        description = Array.from(text).slice(0, 160).join("");
        break;
      }
    }
  }
  return { ...fields, description, hasManualToc };
}
