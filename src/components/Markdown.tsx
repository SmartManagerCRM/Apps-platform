import React from "react";

/** Tiny, safe markdown subset → React elements (no raw HTML is ever injected). */
function inline(text: string, key: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\[[^\]]+\]\((?:https?:\/\/|\/|mailto:)[^)\s]+\))/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("**")) out.push(<strong key={`${key}${i++}`}>{tok.slice(2, -2)}</strong>);
    else {
      const [, label, href] = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/)!;
      out.push(<a key={`${key}${i++}`} href={href} className="text-brand underline underline-offset-2" {...(href.startsWith("http") ? { rel: "noopener noreferrer" } : {})}>{label}</a>);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function Markdown({ source }: { source: string }) {
  const blocks = source.replace(/\r/g, "").split(/\n{2,}/);
  return (
    <div className="prose-sm space-y-4 text-[15px] leading-7 text-ink">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (/^###\s/.test(b)) return <h3 key={i} className="mt-6 text-lg font-semibold">{inline(b.replace(/^###\s/, ""), `h${i}`)}</h3>;
        if (/^##\s/.test(b)) return <h2 key={i} className="mt-8 text-xl font-bold text-navy">{inline(b.replace(/^##\s/, ""), `h${i}`)}</h2>;
        if (/^#\s/.test(b)) return <h2 key={i} className="mt-8 text-2xl font-bold text-navy">{inline(b.replace(/^#\s/, ""), `h${i}`)}</h2>;
        if (lines.every((l) => /^-\s/.test(l)))
          return <ul key={i} className="list-disc space-y-2 ps-6">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^-\s/, ""), `l${i}${j}`)}</li>)}</ul>;
        // heading directly followed by paragraph in same block
        if (/^##\s/.test(lines[0])) return <div key={i}><h2 className="text-xl font-bold text-navy">{lines[0].slice(3)}</h2><p>{inline(lines.slice(1).join(" "), `p${i}`)}</p></div>;
        return <p key={i}>{inline(lines.join(" "), `p${i}`)}</p>;
      })}
    </div>
  );
}
