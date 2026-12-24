"use client";

import { useEffect, useRef, useState } from "react";
import { prefersReduced, useCursorFx } from "./motion";

/* ---------- Scroll progress bar ---------- */
export function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      ref.current?.style.setProperty("transform", `scaleX(${max > 0 ? window.scrollY / max : 0})`);
    };
    const on = () => (raf ||= requestAnimationFrame(update));
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, []);
  return <div ref={ref} aria-hidden className="fixed inset-x-0 top-0 z-50 h-[2px] origin-left scale-x-0 bg-win" />;
}

/* ---------- Cursor ring that grows over clickable things ---------- */
export function CursorRing() {
  const on = useCursorFx();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const el = ref.current!;
    let x = -100,
      y = -100,
      cx = x,
      cy = y,
      big = false,
      raf = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      const t = e.target as Element | null;
      big = !!t?.closest?.("a,button,select,input,label,[role=option],[role=button]");
      el.style.opacity = "1";
    };
    const leave = () => (el.style.opacity = "0");
    const tick = () => {
      cx += (x - cx) * 0.25;
      cy += (y - cy) * 0.25;
      el.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -50%) scale(${big ? 1.8 : 1})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, [on]);
  if (!on) return null;
  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[60] h-7 w-7 rounded-full border border-ink/50 opacity-0 transition-[opacity,scale] duration-200"
      style={{ transition: "opacity 200ms ease-out" }}
    />
  );
}

/* ---------- Buttons that drift toward the cursor ---------- */
export function useMagnetic<T extends HTMLElement>(strength = 0.25) {
  const ref = useRef<T>(null);
  const on = useCursorFx();
  useEffect(() => {
    const el = ref.current;
    if (!on || !el) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate(${dx * strength}px, ${dy * strength}px)`;
    };
    const leave = () => {
      el.style.transform = "";
    };
    el.style.transition = "transform 250ms cubic-bezier(0.2, 0.8, 0.2, 1)";
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.style.transform = "";
    };
  }, [on, strength]);
  return ref;
}

/* ---------- 3D tilt with glare ---------- */
export function useTilt<T extends HTMLElement>(max = 5) {
  const ref = useRef<T>(null);
  const on = useCursorFx();
  useEffect(() => {
    const el = ref.current;
    if (!on || !el) return;
    const glare = document.createElement("div");
    glare.setAttribute("aria-hidden", "true");
    glare.className = "tilt-glare";
    el.appendChild(glare);
    const move = (e: PointerEvent) => {
      // Hold still while the student is typing in this card.
      if (el.contains(document.activeElement) && document.activeElement !== document.body) {
        reset();
        return;
      }
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      el.style.transform = `perspective(800px) rotateX(${(0.5 - py) * max * 2}deg) rotateY(${(px - 0.5) * max * 2}deg)`;
      glare.style.opacity = "1";
      glare.style.background = `radial-gradient(400px circle at ${px * 100}% ${py * 100}%, rgba(255,255,255,0.45), transparent 60%)`;
    };
    const reset = () => {
      el.style.transform = "";
      glare.style.opacity = "0";
    };
    el.style.transition = "transform 400ms cubic-bezier(0.2, 0.8, 0.2, 1)";
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", reset);
    el.addEventListener("focusin", reset);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", reset);
      el.removeEventListener("focusin", reset);
      glare.remove();
      el.style.transform = "";
    };
  }, [on, max]);
  return ref;
}

/* ---------- Numbers that count to their value ---------- */
export function CountUp({ value, format, className }: { value: number; format: (v: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const seen = useRef(false);

  useEffect(() => {
    const el = ref.current!;
    const animate = (from: number, ms: number) => {
      if (prefersReduced()) {
        shown.current = value;
        el.textContent = format(value);
        return () => {};
      }
      const start = performance.now();
      let raf = 0;
      const step = (t: number) => {
        const k = Math.min(1, (t - start) / ms);
        const eased = 1 - Math.pow(1 - k, 3);
        shown.current = from + (value - from) * eased;
        el.textContent = format(shown.current);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      return () => cancelAnimationFrame(raf);
    };

    if (seen.current) return animate(shown.current, 250);
    // First time: wait until it scrolls into view, then count up from 0.
    let stop = () => {};
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.current = true;
      io.disconnect();
      stop = animate(0, 900);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, [value, format]);

  return (
    <span ref={ref} className={`num ${className ?? ""}`}>
      {format(value)}
    </span>
  );
}

/* ---------- Headline: words rise in, letters lift under the cursor ---------- */
export function Headline({ lines, className }: { lines: string[]; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const on = useCursorFx();
  useEffect(() => {
    const h = ref.current;
    if (!on || !h) return;
    const letters = [...h.querySelectorAll<HTMLElement>("[data-l]")];
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        for (const l of letters) {
          const r = l.getBoundingClientRect();
          const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
          const lift = Math.max(0, 1 - d / 90);
          l.style.transform = lift ? `translateY(${-lift * 10}px)` : "";
        }
      });
    };
    const leave = () => letters.forEach((l) => (l.style.transform = ""));
    h.addEventListener("pointermove", move);
    h.addEventListener("pointerleave", leave);
    return () => {
      h.removeEventListener("pointermove", move);
      h.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, [on]);

  let w = 0;
  return (
    <h1 ref={ref} className={className} aria-label={lines.join(" ")}>
      {lines.map((line, li) => (
        <span key={li} className="block" aria-hidden>
          {line.split(" ").map((word, wi) => (
            <span key={wi} className="inline-block overflow-hidden pb-[0.12em] align-bottom">
              <span className="word-in inline-block" style={{ animationDelay: `${w++ * 50}ms` }}>
                {[...word].map((ch, ci) => (
                  <span key={ci} data-l className="inline-block transition-transform duration-200 ease-out">
                    {ch}
                  </span>
                ))}
                {wi < line.split(" ").length - 1 && "\u00a0"}
              </span>
            </span>
          ))}
        </span>
      ))}
    </h1>
  );
}

/* ---------- Soft light that follows the mouse in the header ---------- */
export function useHeroLight<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const on = useCursorFx();
  useEffect(() => {
    const el = ref.current;
    if (!on || !el) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--lx", `${e.clientX - r.left}px`);
      el.style.setProperty("--ly", `${e.clientY - r.top}px`);
      el.style.setProperty("--lo", "1");
    };
    const leave = () => el.style.setProperty("--lo", "0");
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [on]);
  return ref;
}

/* ---------- Confetti from an element (only for real wins) ---------- */
const CONFETTI = ["#1f6b47", "#b7862c", "#1c1b18", "#8fd1a8", "#f5f1e8"];
export function confetti(from: HTMLElement | null) {
  if (!from || prefersReduced()) return;
  const r = from.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:70;overflow:hidden";
  document.body.appendChild(layer);
  const count = window.innerWidth < 640 ? 36 : 54;
  for (let i = 0; i < count; i++) {
    const p = document.createElement("span");
    const size = 5 + Math.random() * 6;
    p.style.cssText = `position:absolute;left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;width:${size}px;height:${size * (Math.random() < 0.5 ? 1 : 0.45)}px;background:${CONFETTI[i % CONFETTI.length]};border-radius:${Math.random() < 0.3 ? "50%" : "1px"}`;
    layer.appendChild(p);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
    const speed = 140 + Math.random() * 220;
    const dx = Math.cos(angle) * speed;
    const dy = Math.sin(angle) * speed;
    p.animate(
      [
        { transform: "translate(-50%,-50%) rotate(0deg)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx * 1.2}px), calc(-50% + ${dy + 260}px)) rotate(${Math.random() * 900}deg)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 200, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)", fill: "forwards" },
    );
  }
  setTimeout(() => layer.remove(), 1500);
}

/* ---------- Liquid glass surface ---------- */
export function GlassFilter() {
  // Bend filter used by .glass on desktop Chromium. Phones get blur and edge only.
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <filter id="lg-bend" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="n" />
        <feGaussianBlur in="n" stdDeviation="2" result="nb" />
        <feDisplacementMap in="SourceGraphic" in2="nb" scale="38" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

export function GlassBadge({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="glass shine press relative inline-flex items-center gap-2 overflow-hidden rounded-full px-3.5 py-1.5 text-[13px]">
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-win" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M2 12.5 6 8.5l2.5 2.5L14 5.5M10 5.5h4v4" />
      </svg>
      <span className="gradient-text font-medium">{children}</span>
    </a>
  );
}

/* ---------- Mounted-only helper ---------- */
export function useMounted() {
  const [m, setM] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setM(true), []);
  return m;
}
