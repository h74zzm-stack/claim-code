"use client";

function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
    p.length > 4 && p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p
  );
}

export default function AgentAnswer({ text }) {
  const out = [];
  let list = [];
  const flush = () => {
    if (!list.length) return;
    out.push(
      <ul key={`u${out.length}`} className="my-2 list-disc space-y-1 ps-6">
        {list.map((l, i) => <li key={i} dir="auto" className="leading-8">{inline(l)}</li>)}
      </ul>
    );
    list = [];
  };
  text.replace(/\r/g, "").split("\n").forEach((raw) => {
    const line = raw.trim();
    const item = line.match(/^[-*•]\s+(.*)/) || line.match(/^\d+[.)]\s+(.*)/);
    if (item) { list.push(item[1]); return; }
    flush();
    if (!line) return;
    const h = line.match(/^#{1,6}\s+(.*)/);
    out.push(
      h
        ? <h3 key={out.length} dir="auto" className="mt-4 text-lg font-bold">{inline(h[1])}</h3>
        : <p key={out.length} dir="auto" className="my-2 leading-8">{inline(line)}</p>
    );
  });
  flush();
  return <div>{out}</div>;
}
