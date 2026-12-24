"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usd } from "@/lib/format";
import { CountUp } from "./effects";
import { prefersReduced } from "./motion";

type Shard = { clip: string; cx: number; cy: number };

/** Break a box into shards around an impact point (fractions 0..1). Fan of rays, split once along each ray. */
function makeShards(ix: number, iy: number, rays: number): Shard[] {
  // Points around the edge, ordered by angle from the impact point.
  const edge: [number, number][] = [];
  for (let i = 0; i < rays; i++) {
    const a = ((i + 0.3 + Math.random() * 0.4) / rays) * Math.PI * 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    // Walk the ray to the box edge (box is 0..1 in both axes).
    const tx = dx > 0 ? (1 - ix) / dx : dx < 0 ? -ix / dx : Infinity;
    const ty = dy > 0 ? (1 - iy) / dy : dy < 0 ? -iy / dy : Infinity;
    const t = Math.min(tx, ty) * 1.02;
    edge.push([ix + dx * t, iy + dy * t]);
  }
  const mid = edge.map(([x, y]) => {
    const k = 0.28 + Math.random() * 0.22;
    return [ix + (x - ix) * k, iy + (y - iy) * k] as [number, number];
  });
  const p = (pts: [number, number][]) => `polygon(${pts.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`).join(",")})`;
  const centre = (pts: [number, number][]) => [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length];
  const out: Shard[] = [];
  for (let i = 0; i < rays; i++) {
    const j = (i + 1) % rays;
    const inner: [number, number][] = [[ix, iy], mid[i], mid[j]];
    const outer: [number, number][] = [mid[i], edge[i], edge[j], mid[j]];
    for (const pts of [inner, outer]) {
      const [cx, cy] = centre(pts);
      out.push({ clip: p(pts), cx, cy });
    }
  }
  return out;
}

/**
 * The offer's sticker price hangs on a paper tag over the real price.
 * When `armed`, the tag shatters and falls away. Tap the real price to break it again.
 */
export function PriceTag({ sticker, real, armed, delay = 0 }: { sticker: number; real: number; armed: boolean; delay?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"whole" | "breaking" | "gone">("whole");
  const [shards, setShards] = useState<Shard[]>([]);
  const impact = useRef<[number, number]>([0.5, 0.45]);

  const breakAt = useCallback((ix: number, iy: number) => {
    impact.current = [ix, iy];
    if (prefersReduced()) {
      setPhase("gone");
      return;
    }
    const rays = window.innerWidth < 640 ? 7 : 14; // 14 shards on phones, 28 on laptops
    setShards(makeShards(ix, iy, rays));
    setPhase("breaking");
  }, []);

  // Break on its own once the comparison is ready.
  useEffect(() => {
    if (!armed || phase !== "whole") return;
    const t = setTimeout(() => breakAt(0.3 + Math.random() * 0.4, 0.35 + Math.random() * 0.3), 650 + delay);
    return () => clearTimeout(t);
  }, [armed, phase, delay, breakAt]);

  // Run the shard animation.
  useLayoutEffect(() => {
    if (phase !== "breaking" || !box.current) return;
    const els = [...box.current.querySelectorAll<HTMLElement>("[data-shard]")];
    const [ix, iy] = impact.current;
    const { width: w, height: h } = box.current.getBoundingClientRect();
    let longest = 0;
    const anims = els.map((el, i) => {
      const s = shards[i];
      const dx = (s.cx - ix) * w;
      const dy = (s.cy - iy) * h;
      const dist = Math.hypot(dx, dy) || 1;
      const push = 18 + Math.random() * 30;
      const tx = (dx / dist) * push + (Math.random() - 0.5) * 20;
      const fall = 90 + Math.random() * 110;
      const rot = (Math.random() - 0.5) * 70;
      const d = Math.min(90, (dist / Math.max(w, h)) * 120);
      const dur = 620 + Math.random() * 180;
      longest = Math.max(longest, d + dur);
      el.style.transformOrigin = `${s.cx * 100}% ${s.cy * 100}%`;
      return el.animate(
        [
          { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
          { transform: `translate(${tx * 0.6}px, ${(dy / dist) * push * 0.6}px) rotate(${rot * 0.2}deg)`, opacity: 1, offset: 0.18 },
          { transform: `translate(${tx}px, ${fall}px) rotate(${rot}deg)`, opacity: 0 },
        ],
        { duration: dur, delay: d, easing: "cubic-bezier(0.45, 0, 0.75, 0.6)", fill: "forwards" },
      );
    });
    const t = setTimeout(() => setPhase("gone"), longest + 30);
    return () => {
      clearTimeout(t);
      anims.forEach((a) => a.cancel());
    };
  }, [phase, shards]);

  const replay = (e: React.PointerEvent) => {
    if (phase !== "gone" || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const ix = (e.clientX - r.left) / r.width;
    const iy = (e.clientY - r.top) / r.height;
    setPhase("whole");
    requestAnimationFrame(() => setTimeout(() => breakAt(ix, iy), 260));
  };

  const saved = Math.max(0, sticker - real);
  const tag = (
    <div className="price-tag flex h-full items-center justify-between gap-3 rounded-xl px-4">
      <div className="flex items-center gap-3">
        <span className="tag-hole" aria-hidden />
        <div>
          <div className="text-[13px] font-medium text-ink/70">Sticker price</div>
          <div className="num text-2xl font-medium">{usd(sticker)}</div>
        </div>
      </div>
      <span className="text-xs text-ink/60">a year</span>
    </div>
  );

  return (
    <div ref={box} className="relative select-none" onPointerUp={replay} style={{ touchAction: "pan-y" }}>
      {/* What's under the tag */}
      <div
        className={`flex min-h-[76px] items-center justify-between gap-3 rounded-xl bg-win-soft px-4 py-3 transition-opacity duration-300 ${
          phase === "whole" ? "opacity-0" : "opacity-100"
        }`}
        aria-hidden={phase === "whole"}
      >
        <div>
          <div className="text-[13px] font-medium text-win">You pay</div>
          <CountUp key={phase === "whole" ? "hidden" : "shown"} value={real} format={usd} className="text-2xl font-medium text-ink" />
          <div className="text-xs text-muted">a year, after grants</div>
        </div>
        <div className="text-right text-xs text-muted">
          <div className="num line-through decoration-debt/70">{usd(sticker)}</div>
          {saved > 0 && <div className="num mt-0.5 text-win">−{usd(saved)}</div>}
        </div>
      </div>

      {/* The tag itself */}
      {phase === "whole" && <div className="tag-swing absolute inset-0">{tag}</div>}
      {phase === "breaking" && (
        <div className="pointer-events-none absolute inset-0 z-10" aria-hidden>
          {shards.map((s, i) => (
            <div key={i} data-shard className="absolute inset-0 will-change-transform" style={{ clipPath: s.clip }}>
              {tag}
            </div>
          ))}
        </div>
      )}
      <span className="sr-only">
        Sticker price {usd(sticker)} a year. You pay {usd(real)} a year after grants.
      </span>
    </div>
  );
}
