"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatQuantity, scaleQuantity } from "@/lib/units";
import { formatDuration, parseStepSegments } from "@/lib/timers";
import { logCookAction } from "@/lib/cookLog";

type Ingredient = {
  id: string;
  position: number;
  quantity: number | null;
  unit: string | null;
  item: string;
  note: string | null;
};

type Step = { id: string; position: number; text: string };

type ActiveTimer = {
  id: string;
  label: string;
  totalSeconds: number;
  endsAt: number;
  remaining: number;
  status: "running" | "done";
};

type Props = {
  recipeId: string;
  recipeTitle: string;
  baseServings: number;
  ingredients: Ingredient[];
  steps: Step[];
};

function useWakeLock(active: boolean) {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  const acquire = useCallback(async () => {
    if (typeof navigator === "undefined") return;
    const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinel> } };
    if (!nav.wakeLock) return;
    try {
      sentinelRef.current = await nav.wakeLock.request("screen");
    } catch {
      // permission denied or unavailable; safe to ignore
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    acquire();
    const onVis = () => {
      if (document.visibilityState === "visible") acquire();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      sentinelRef.current?.release().catch(() => {});
      sentinelRef.current = null;
    };
  }, [active, acquire]);
}

function beep() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const blip = (freq: number, when: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = "sine";
      gain.gain.setValueAtTime(0, ctx.currentTime + when);
      gain.gain.linearRampToValueAtTime(0.25, ctx.currentTime + when + 0.02);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + when + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + when);
      osc.stop(ctx.currentTime + when + dur + 0.05);
    };
    blip(880, 0, 0.25);
    blip(1320, 0.3, 0.35);
    setTimeout(() => ctx.close().catch(() => {}), 1000);
  } catch {
    // ignore audio errors
  }
}

export function CookMode({ recipeId, recipeTitle, baseServings, ingredients, steps }: Props) {
  const [stepIndex, setStepIndex] = useState(0);
  const [target, setTarget] = useState(baseServings);
  const [showIngredients, setShowIngredients] = useState(false);
  const [timers, setTimers] = useState<ActiveTimer[]>([]);
  const [finished, setFinished] = useState(false);

  useWakeLock(!finished);

  const factor = baseServings > 0 ? target / baseServings : 1;
  const onLastStep = stepIndex >= steps.length - 1;
  const currentStep = steps[stepIndex];
  const segments = useMemo(
    () => (currentStep ? parseStepSegments(currentStep.text) : []),
    [currentStep],
  );

  // Timer ticking
  useEffect(() => {
    if (timers.length === 0) return;
    const id = window.setInterval(() => {
      setTimers((prev) => {
        let changed = false;
        const next = prev.map((t) => {
          if (t.status !== "running") return t;
          const remaining = Math.max(0, Math.round((t.endsAt - Date.now()) / 1000));
          if (remaining !== t.remaining) changed = true;
          if (remaining === 0) {
            beep();
            if (typeof Notification !== "undefined" && Notification.permission === "granted") {
              try {
                new Notification(`${t.label} done`, { body: recipeTitle });
              } catch {
                // ignore
              }
            }
            return { ...t, remaining, status: "done" as const };
          }
          return { ...t, remaining };
        });
        return changed ? next : prev;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [timers.length, recipeTitle]);

  // Ask for notification permission on first timer start.
  const requestNotifyPerm = () => {
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  };

  const startTimer = (label: string, seconds: number) => {
    requestNotifyPerm();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setTimers((prev) => [
      ...prev,
      {
        id,
        label,
        totalSeconds: seconds,
        endsAt: Date.now() + seconds * 1000,
        remaining: seconds,
        status: "running",
      },
    ]);
  };

  const dismissTimer = (id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  };

  const goNext = () => setStepIndex((i) => Math.min(steps.length - 1, i + 1));
  const goPrev = () => setStepIndex((i) => Math.max(0, i - 1));

  if (finished) {
    return <FinishPanel recipeId={recipeId} servings={target} onCancel={() => setFinished(false)} />;
  }

  return (
    <div className="space-y-6">
      {/* Active timers */}
      {timers.length > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap gap-2">
          {timers.map((t) => {
            const isDone = t.status === "done";
            return (
              <div
                key={t.id}
                className={`flex items-center gap-3 rounded-md border px-3 py-2 text-sm shadow-sm ${
                  isDone
                    ? "animate-pulse border-accent bg-accent/10 text-accent"
                    : "border-ink/15 bg-white"
                }`}
              >
                <span className="font-semibold">{t.label}</span>
                <span className="font-mono tabular-nums">
                  {isDone ? "DONE" : formatDuration(t.remaining)}
                </span>
                <button
                  type="button"
                  className="text-xs underline"
                  onClick={() => dismissTimer(t.id)}
                >
                  {isDone ? "dismiss" : "cancel"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{recipeTitle}</h1>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-ink/60">Step</span>
          <span className="font-mono tabular-nums">
            {stepIndex + 1} / {steps.length || 1}
          </span>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-md border border-ink/10 bg-ink/5 p-3 text-sm">
        <span className="font-semibold">Servings</span>
        <button
          type="button"
          className="btn-ghost h-9 w-9 p-0 text-lg"
          onClick={() => setTarget((s) => Math.max(1, s - 1))}
          aria-label="Decrease servings"
        >
          −
        </button>
        <span className="font-mono w-8 text-center text-base">{target}</span>
        <button
          type="button"
          className="btn-ghost h-9 w-9 p-0 text-lg"
          onClick={() => setTarget((s) => s + 1)}
          aria-label="Increase servings"
        >
          +
        </button>
        <button
          type="button"
          className="ml-auto btn-ghost"
          onClick={() => setShowIngredients((s) => !s)}
        >
          {showIngredients ? "Hide" : "Show"} ingredients
        </button>
      </div>

      {showIngredients && (
        <ul className="card space-y-1.5">
          {ingredients.map((ing) => {
            const scaled = scaleQuantity(ing.quantity, factor);
            const qty = formatQuantity(scaled);
            return (
              <li key={ing.id} className="flex gap-2 text-base">
                <span className="min-w-[5rem] font-semibold tabular-nums">
                  {qty}
                  {qty && ing.unit ? " " : ""}
                  {ing.unit ?? ""}
                </span>
                <span>
                  {ing.item}
                  {ing.note ? <span className="text-ink/60">, {ing.note}</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <section className="card min-h-[10rem]">
        {currentStep ? (
          <p className="text-xl leading-relaxed md:text-2xl">
            {segments.map((seg, i) =>
              seg.kind === "timer" ? (
                <button
                  key={i}
                  type="button"
                  onClick={() => startTimer(`Step ${stepIndex + 1}: ${seg.text}`, seg.seconds)}
                  className="mx-1 inline-flex items-center gap-1 rounded-full border border-accent bg-accent/10 px-3 py-1 text-base font-semibold text-accent hover:bg-accent/20"
                  title={`Start a ${formatDuration(seg.seconds)} timer`}
                >
                  ⏱ {seg.text}
                </button>
              ) : (
                <span key={i}>{seg.text}</span>
              ),
            )}
          </p>
        ) : (
          <p className="text-ink/60">No steps for this recipe yet.</p>
        )}
      </section>

      <nav className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="btn-ghost px-5 py-3 text-base"
          onClick={goPrev}
          disabled={stepIndex === 0}
        >
          ← Previous
        </button>

        {onLastStep ? (
          <button
            type="button"
            className="btn-primary px-5 py-3 text-base"
            onClick={() => setFinished(true)}
          >
            Finish & log this cook
          </button>
        ) : (
          <button type="button" className="btn-primary px-5 py-3 text-base" onClick={goNext}>
            Next step →
          </button>
        )}
      </nav>
    </div>
  );
}

function FinishPanel({
  recipeId,
  servings,
  onCancel,
}: {
  recipeId: string;
  servings: number;
  onCancel: () => void;
}) {
  const [rating, setRating] = useState<number | null>(null);
  const action = logCookAction.bind(null, recipeId);

  return (
    <form action={action} className="card space-y-5">
      <div>
        <h2 className="text-xl font-semibold">How did it go?</h2>
        <p className="mt-1 text-sm text-ink/60">
          Log this cook to keep track of what you've made and what worked.
        </p>
      </div>

      <input type="hidden" name="rating" value={rating ?? ""} />
      <input type="hidden" name="servings" value={servings} />
      <input type="hidden" name="next" value={`/recipes/${recipeId}`} />

      <div>
        <span className="label">Rating</span>
        <div className="flex gap-1 text-3xl">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className={`transition ${
                rating != null && n <= rating ? "text-accent" : "text-ink/20 hover:text-ink/40"
              }`}
              onClick={() => setRating(n === rating ? null : n)}
              aria-label={`${n} star${n === 1 ? "" : "s"}`}
            >
              ★
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="notes">Notes (optional)</label>
        <textarea
          id="notes"
          name="notes"
          rows={4}
          className="input"
          placeholder="What you'd do differently next time, what worked, who liked it…"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Back to cooking
        </button>
        <div className="flex gap-2">
          <a href={`/recipes/${recipeId}`} className="btn-ghost">Skip</a>
          <button type="submit" className="btn-primary">Save log</button>
        </div>
      </div>
    </form>
  );
}
