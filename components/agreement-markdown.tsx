import type { ReactNode } from "react";

// Renders the small markdown subset used by FinNova agreements: headings,
// paragraphs, **bold**, "- " bullets, numbered lines, and pipe tables.
// No raw HTML is ever interpreted, so the agreement body cannot inject markup.

function inline(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={`${keyPrefix}-${index}`}>{part.slice(2, -2)}</strong>;
    }
    return <span key={`${keyPrefix}-${index}`}>{part}</span>;
  });
}

function isTableRow(line: string) {
  return line.trim().startsWith("|") && line.trim().endsWith("|");
}

function isDividerRow(line: string) {
  return /^\|\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|$/.test(line.trim());
}

function splitRow(line: string) {
  return line.trim().slice(1, -1).split("|").map((cell) => cell.trim());
}

export function AgreementMarkdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      const text = paragraph.join(" ");
      blocks.push(
        <p key={`p-${blocks.length}`} className="leading-relaxed">
          {inline(text, `p-${blocks.length}`)}
        </p>,
      );
      paragraph = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      flushParagraph();
      i += 1;
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      const level = heading[1].length;
      const text = heading[2];
      const key = `h-${blocks.length}`;
      if (level === 1) blocks.push(<h2 key={key} className="text-xl font-semibold text-ink">{inline(text, key)}</h2>);
      else if (level === 2) blocks.push(<h3 key={key} className="text-lg font-semibold text-ink">{inline(text, key)}</h3>);
      else blocks.push(<h4 key={key} className="mt-2 font-semibold text-ink">{inline(text, key)}</h4>);
      i += 1;
      continue;
    }

    if (isTableRow(trimmed)) {
      flushParagraph();
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i].trim())) {
        if (!isDividerRow(lines[i])) rows.push(splitRow(lines[i]));
        i += 1;
      }
      const [head, ...body] = rows;
      const key = `t-${blocks.length}`;
      blocks.push(
        <div key={key} className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            {head ? (
              <thead>
                <tr>
                  {head.map((cell, c) => (
                    <th key={`${key}-h-${c}`} className="border-b border-line py-1 pr-3 font-semibold">{inline(cell, `${key}-h-${c}`)}</th>
                  ))}
                </tr>
              </thead>
            ) : null}
            <tbody>
              {body.map((row, r) => (
                <tr key={`${key}-r-${r}`}>
                  {row.map((cell, c) => (
                    <td key={`${key}-r-${r}-${c}`} className="border-b border-line py-1 pr-3 align-top">{inline(cell, `${key}-r-${r}-${c}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    const bullet = /^[-*]\s+(.*)$/.exec(trimmed);
    if (bullet) {
      flushParagraph();
      const items: string[] = [];
      while (i < lines.length) {
        const m = /^[-*]\s+(.*)$/.exec(lines[i].trim());
        if (!m) break;
        items.push(m[1]);
        i += 1;
      }
      const key = `ul-${blocks.length}`;
      blocks.push(
        <ul key={key} className="list-disc space-y-1 pl-5">
          {items.map((item, n) => <li key={`${key}-${n}`}>{inline(item, `${key}-${n}`)}</li>)}
        </ul>,
      );
      continue;
    }

    const numbered = /^\d+[.)]\s+(.*)$/.exec(trimmed);
    if (numbered) {
      flushParagraph();
      const items: string[] = [];
      while (i < lines.length) {
        const m = /^\d+[.)]\s+(.*)$/.exec(lines[i].trim());
        if (!m) break;
        items.push(m[1]);
        i += 1;
      }
      const key = `ol-${blocks.length}`;
      blocks.push(
        <ol key={key} className="list-decimal space-y-1 pl-5">
          {items.map((item, n) => <li key={`${key}-${n}`}>{inline(item, `${key}-${n}`)}</li>)}
        </ol>,
      );
      continue;
    }

    paragraph.push(trimmed);
    i += 1;
  }
  flushParagraph();

  return <div className="space-y-3 text-sm text-ink">{blocks}</div>;
}
