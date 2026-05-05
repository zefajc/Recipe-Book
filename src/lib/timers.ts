// Find duration phrases in step text. Returns segments of plain text and
// timer-eligible spans, e.g. for "Bake for 25 to 30 minutes, then rest 5 min."
//   -> [text, timer("25 to 30 minutes", 1800s), text, timer("5 min", 300s), text]

export type Segment =
  | { kind: "text"; text: string }
  | { kind: "timer"; text: string; seconds: number };

const UNIT_SECONDS: Record<string, number> = {
  s: 1, sec: 1, secs: 1, second: 1, seconds: 1,
  m: 60, min: 60, mins: 60, minute: 60, minutes: 60,
  h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600,
};

// Match "<num>(- or "to" <num>)? <unit>" — uses long-form units only to avoid
// false positives like "5 m of dough".
const TIMER_RE =
  /(\d+)(?:\s*(?:-|–|—|to)\s*(\d+))?\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/gi;

export function parseStepSegments(text: string): Segment[] {
  const out: Segment[] = [];
  let lastIdx = 0;
  for (const m of text.matchAll(TIMER_RE)) {
    const start = m.index ?? 0;
    if (start > lastIdx) {
      out.push({ kind: "text", text: text.slice(lastIdx, start) });
    }
    const lo = Number(m[1]);
    const hi = m[2] ? Number(m[2]) : lo;
    const unit = UNIT_SECONDS[m[3].toLowerCase()] ?? 60;
    const seconds = Math.max(lo, hi) * unit;
    out.push({ kind: "timer", text: m[0], seconds });
    lastIdx = start + m[0].length;
  }
  if (lastIdx < text.length) {
    out.push({ kind: "text", text: text.slice(lastIdx) });
  }
  return out.length ? out : [{ kind: "text", text }];
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}
