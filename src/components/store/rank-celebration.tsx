"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/lyra/icon";
import { useToast } from "@/components/providers/toast-provider";
import { BadgedAppLogo } from "./app-logo";
import { Stars } from "./reviews";
import { hueFor, initials, isSafeHttpsUrl } from "@/lib/utils";
import type { EnrichedApp, ReviewStats } from "@/lib/types";

const CONFETTI_COLORS = ["#d4af37", "#e8cd7a", "#ec4899", "#3b82f6", "#2f9e63", "#f8fafc"];
const HOLO_STOPS = ["#d4af37", "#ec4899", "#3b82f6", "#2f9e63", "#d4af37"];

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.classList.contains("reduce-motion")
  );
}

/* ------------------------------------------------------------------ */
/* Downloadable card (canvas, 1080×1080)                               */
/* ------------------------------------------------------------------ */

/** Deterministic RNG so confetti/sparkle placement is stable per download. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Four-point sparkle star. */
function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x, y, x + size, y);
  ctx.quadraticCurveTo(x, y, x, y + size);
  ctx.quadraticCurveTo(x, y, x - size, y);
  ctx.quadraticCurveTo(x, y, x, y - size);
  ctx.closePath();
  ctx.fill();
}

/**
 * Load the app logo for the card. `crossOrigin="anonymous"` means either
 * the host allows CORS (image usable, canvas stays clean) or the load
 * fails outright and the caller draws the monogram fallback — the canvas
 * is never tainted.
 */
function loadCardIcon(url: string | null): Promise<HTMLImageElement | null> {
  if (!url || !isSafeHttpsUrl(url)) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(null), 3500);
    img.crossOrigin = "anonymous";
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function setLetterSpacing(ctx: CanvasRenderingContext2D, value: string): void {
  try {
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = value;
  } catch {
    // Older canvas implementations — text simply renders unspaced.
  }
}

function drawCelebrationCard(
  ctx: CanvasRenderingContext2D,
  size: number,
  app: EnrichedApp,
  rank: number,
  reviewStats: ReviewStats | undefined,
  connectCount: number | undefined,
  icon: HTMLImageElement | null,
): void {
  const cx = size / 2;
  const rng = mulberry32(20261214 + rank * 131);

  // Background: crimson cascade + warm glow up top.
  const bg = ctx.createLinearGradient(0, 0, size * 0.35, size);
  bg.addColorStop(0, "#9b2230");
  bg.addColorStop(0.5, "#5a1017");
  bg.addColorStop(1, "#160408");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  const glow = ctx.createRadialGradient(cx, 180, 40, cx, 180, 620);
  glow.addColorStop(0, "rgba(232,205,122,0.28)");
  glow.addColorStop(1, "rgba(232,205,122,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Holographic sheen: soft diagonal rainbow bands across the foil.
  ctx.save();
  ctx.translate(cx, size / 2);
  ctx.rotate(-0.42);
  const sheen = ctx.createLinearGradient(-size, 0, size, 0);
  sheen.addColorStop(0, "rgba(59,130,246,0)");
  sheen.addColorStop(0.32, "rgba(59,130,246,0.10)");
  sheen.addColorStop(0.48, "rgba(236,72,153,0.10)");
  sheen.addColorStop(0.62, "rgba(212,175,55,0.12)");
  sheen.addColorStop(0.78, "rgba(47,158,99,0.08)");
  sheen.addColorStop(1, "rgba(47,158,99,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(-size, -size, size * 2, size * 2);
  ctx.restore();

  // Confetti aftermath: rotated pieces — denser in a burst ring around
  // the icon, scattered elsewhere. Deterministic per rank.
  const iconCx = cx;
  const iconCy = 320;
  for (let i = 0; i < 150; i++) {
    let x = rng() * size;
    let y = rng() * size;
    if (rng() < 0.45) {
      const angle = rng() * Math.PI * 2;
      const radius = 200 + rng() * 360;
      x = iconCx + Math.cos(angle) * radius;
      y = iconCy + Math.sin(angle) * radius * 0.8;
    }
    const pieceSize = 6 + rng() * 14;
    const shape = rng();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI);
    ctx.globalAlpha = 0.45 + rng() * 0.5;
    ctx.fillStyle = CONFETTI_COLORS[Math.floor(rng() * CONFETTI_COLORS.length)];
    if (shape < 0.45) {
      ctx.fillRect(-pieceSize / 2, -pieceSize / 4, pieceSize, pieceSize / 2);
    } else if (shape < 0.75) {
      ctx.beginPath();
      ctx.arc(0, 0, pieceSize / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-pieceSize / 6, -pieceSize * 0.9, pieceSize / 3, pieceSize * 1.8);
    }
    ctx.restore();
  }

  // Sparkles.
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 16; i++) {
    ctx.globalAlpha = 0.35 + rng() * 0.55;
    drawSparkle(ctx, 70 + rng() * (size - 140), 70 + rng() * (size - 140), 7 + rng() * 15);
  }
  ctx.globalAlpha = 1;

  // Foil border: rainbow gradient outer line + hairline inner line.
  const borderGradient = ctx.createLinearGradient(0, 0, size, size);
  HOLO_STOPS.forEach((color, index) => borderGradient.addColorStop(index / (HOLO_STOPS.length - 1), color));
  ctx.strokeStyle = borderGradient;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 5;
  roundedRectPath(ctx, 34, 34, size - 68, size - 68, 36);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  roundedRectPath(ctx, 52, 52, size - 104, size - 104, 28);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // Eyebrow.
  setLetterSpacing(ctx, "8px");
  ctx.fillStyle = "#e8cd7a";
  ctx.font = "700 42px sans-serif";
  ctx.fillText("ICS APP CENTER", cx, 168);
  setLetterSpacing(ctx, "0px");

  // Icon with holographic halo ring.
  const iconSize = 230;
  const iconX = cx - iconSize / 2;
  const iconY = 205;
  const halo = ctx.createRadialGradient(cx, iconCy, 60, cx, iconCy, 230);
  halo.addColorStop(0, "rgba(232,205,122,0.35)");
  halo.addColorStop(1, "rgba(232,205,122,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(cx - 240, iconY - 60, 480, 480);
  const conic = (ctx as CanvasRenderingContext2D & { createConicGradient?: (a: number, x: number, y: number) => CanvasGradient }).createConicGradient;
  if (typeof conic === "function") {
    const ring = conic.call(ctx, -0.6, cx, iconCy);
    HOLO_STOPS.forEach((color, index) => ring.addColorStop(index / (HOLO_STOPS.length - 1), color));
    ctx.strokeStyle = ring;
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, iconCy, iconSize / 2 + 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  roundedRectPath(ctx, iconX, iconY, iconSize, iconSize, 44);
  ctx.clip();
  if (icon && icon.naturalWidth > 0) {
    const scale = Math.max(iconSize / icon.naturalWidth, iconSize / icon.naturalHeight);
    const drawnW = icon.naturalWidth * scale;
    const drawnH = icon.naturalHeight * scale;
    ctx.drawImage(icon, cx - drawnW / 2, iconCy - drawnH / 2, drawnW, drawnH);
  } else {
    const hue = hueFor(app.id);
    ctx.fillStyle = `hsl(${hue} 55% 88%)`;
    ctx.fillRect(iconX, iconY, iconSize, iconSize);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = `hsl(${hue} 62% 32%)`;
    ctx.font = "700 96px sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(initials(app.name), cx, iconCy + 6);
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 5;
  roundedRectPath(ctx, iconX, iconY, iconSize, iconSize, 44);
  ctx.stroke();

  // Rank + label.
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 178px sans-serif";
  ctx.fillText(`#${rank}`, cx, 638);
  ctx.restore();
  setLetterSpacing(ctx, "12px");
  ctx.fillStyle = "#e8cd7a";
  ctx.font = "800 64px sans-serif";
  ctx.fillText("TOP APP", cx, 716);
  setLetterSpacing(ctx, "0px");

  // Divider ornament: hairlines + gold diamond.
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 150, 752);
  ctx.lineTo(cx - 24, 752);
  ctx.moveTo(cx + 24, 752);
  ctx.lineTo(cx + 150, 752);
  ctx.stroke();
  ctx.save();
  ctx.translate(cx, 752);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "#d4af37";
  ctx.fillRect(-8, -8, 16, 16);
  ctx.restore();

  // App name (shrinks before it ever needs a third line).
  let nameFontSize = 58;
  ctx.font = `600 ${nameFontSize}px sans-serif`;
  let nameLines = wrapText(ctx, app.name, size - 240);
  while (nameLines.length > 2 && nameFontSize > 40) {
    nameFontSize -= 6;
    ctx.font = `600 ${nameFontSize}px sans-serif`;
    nameLines = wrapText(ctx, app.name, size - 240);
  }
  ctx.fillStyle = "#ffffff";
  const nameStartY = 832;
  nameLines.slice(0, 2).forEach((line, i) => ctx.fillText(line, cx, nameStartY + i * 66));

  const statsLine = [
    reviewStats && reviewStats.count > 0 ? `Rated ${reviewStats.average.toFixed(1)}/5 (${reviewStats.count} reviews)` : null,
    connectCount && connectCount > 0 ? `${connectCount} connected` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (statsLine) {
    const statsY = nameStartY + Math.min(nameLines.length, 2) * 66 + 6;
    if (statsY < size - 130) {
      ctx.font = "500 38px sans-serif";
      ctx.fillStyle = "#e9d5d8";
      ctx.fillText(statsLine, cx, statsY);
    }
  }

  ctx.font = "500 34px sans-serif";
  ctx.fillStyle = "rgba(216,183,188,0.9)";
  ctx.fillText(typeof window !== "undefined" ? window.location.host : "icsapp-center.vercel.app", cx, size - 66);
}

/* ------------------------------------------------------------------ */
/* Shockwave confetti burst (dialog hero canvas)                       */
/* ------------------------------------------------------------------ */

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 0 | 1 | 2;
  rot: number;
  vr: number;
}

interface ShockRing {
  ox: number;
  oy: number;
  r: number;
  alpha: number;
  width: number;
  speed: number;
  rgb: string;
}

/**
 * Top-10 celebration for student developers: a confetti shockwave burst,
 * rank headline, and a shareable PNG card (canvas-drawn, no external
 * assets). Shown once per rank (dismissal persisted by the parent);
 * sharing is the primary action.
 */
export function RankCelebration({
  app,
  rank,
  reviewStats,
  connectCount,
  onDismiss,
}: {
  app: EnrichedApp;
  rank: number;
  reviewStats?: ReviewStats;
  connectCount?: number;
  onDismiss: (rank: number) => void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(true);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const iconRef = React.useRef<HTMLDivElement | null>(null);
  const particlesRef = React.useRef<BurstParticle[]>([]);
  const ringsRef = React.useRef<ShockRing[]>([]);
  const rafRef = React.useRef<number | null>(null);
  const lastTsRef = React.useRef(0);
  const burstRef = React.useRef<(() => void) | null>(null);

  const shareText = `${app.name} just ranked #${rank} on the ICS App Center Top Apps chart.`;
  const shareUrl = `${window.location.origin}/apps/${encodeURIComponent(app.id)}`;
  const hasStats = (Boolean(reviewStats && reviewStats.count > 0) || Boolean(connectCount && connectCount > 0));

  // Canvas shockwave: radial particle burst + expanding rings from the
  // app icon. Runs on open and again on Share/Download clicks.
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let cssW = 0;
    let cssH = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = rect.width;
      cssH = rect.height;
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const tick = (ts: number) => {
      const dt = lastTsRef.current ? Math.min(Math.max((ts - lastTsRef.current) / 16.7, 0.1), 3) : 1;
      lastTsRef.current = ts;
      ctx.clearRect(0, 0, cssW, cssH);

      ringsRef.current = ringsRef.current.filter((ring) => ring.alpha > 0.02);
      for (const ring of ringsRef.current) {
        ring.r += ring.speed * 2.2 * dt;
        ring.alpha *= Math.pow(0.96, dt);
        ctx.beginPath();
        ctx.arc(ring.ox, ring.oy, ring.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${ring.rgb},${ring.alpha.toFixed(3)})`;
        ctx.lineWidth = ring.width;
        ctx.stroke();
      }

      particlesRef.current = particlesRef.current.filter((p) => p.life < p.maxLife);
      const drag = Math.pow(0.985, dt);
      for (const p of particlesRef.current) {
        p.vx *= drag;
        p.vy = p.vy * drag + p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.life += dt;
        const fadeStart = p.maxLife * 0.55;
        const alpha = p.life <= fadeStart ? 1 : Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.shape === 0) {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, (p.size * 2) / 3);
        } else if (p.shape === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 6, -p.size * 0.9, p.size / 3, p.size * 1.8);
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      if (particlesRef.current.length > 0 || ringsRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        lastTsRef.current = 0;
        ctx.clearRect(0, 0, cssW, cssH);
      }
    };

    const burst = () => {
      if (prefersReducedMotion()) return;
      const crect = canvas.getBoundingClientRect();
      const irect = iconRef.current?.getBoundingClientRect();
      const ox = irect ? irect.left + irect.width / 2 - crect.left : crect.width / 2;
      const oy = irect ? irect.top + irect.height / 2 - crect.top : crect.height / 2;
      for (let i = 0; i < 90; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * 5.6;
        particlesRef.current.push({
          x: ox,
          y: oy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.4,
          g: 0.09 + Math.random() * 0.05,
          life: 0,
          maxLife: 105 + Math.random() * 70,
          size: 4 + Math.random() * 7,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          shape: (i % 3) as 0 | 1 | 2,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.35,
        });
      }
      ringsRef.current.push(
        { ox, oy, r: 10, alpha: 0.85, width: 3, speed: 3.4, rgb: "232,205,122" },
        { ox, oy, r: 4, alpha: 0.55, width: 2, speed: 2.3, rgb: "255,255,255" },
      );
      if (rafRef.current === null) {
        lastTsRef.current = 0;
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    burstRef.current = burst;
    const timer = window.setTimeout(burst, 180);

    return () => {
      window.clearTimeout(timer);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      burstRef.current = null;
      particlesRef.current = [];
      ringsRef.current = [];
      observer.disconnect();
    };
  }, []);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) onDismiss(rank);
  }

  async function handleShare() {
    burstRef.current?.();
    try {
      if (navigator.share) {
        await navigator.share({ title: `ICS App Center — #${rank} Top App`, text: shareText, url: shareUrl });
        return;
      }
      throw new Error("no native share");
    } catch {
      try {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        toast("Share text + link copied — paste it anywhere to brag.");
      } catch {
        toast("Sharing isn't available here — use Download card instead.", "info");
      }
    }
  }

  async function handleDownloadCard() {
    burstRef.current?.();
    const icon = await loadCardIcon(app.logo_url);
    const size = 1080;
    const render = (withIcon: HTMLImageElement | null) => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      drawCelebrationCard(ctx, size, app, rank, reviewStats, connectCount, withIcon);
      return canvas;
    };
    const save = (canvas: HTMLCanvasElement) =>
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `ics-app-center-top-${rank}.png`;
        anchor.click();
        URL.revokeObjectURL(url);
      }, "image/png");
    try {
      const canvas = render(icon);
      if (canvas) save(canvas);
    } catch {
      // Tainted-canvas fallback: redraw with the monogram icon.
      try {
        const canvas = render(null);
        if (canvas) save(canvas);
      } catch {
        toast("Could not render the card image — please try again.", "error");
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="overflow-hidden p-0 max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:left-0 max-sm:right-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-3xl max-sm:animate-sheet-pop sm:max-w-md sm:rounded-2xl"
        aria-describedby="rank-celebration-desc"
      >
        {/* Holographic hero: crimson cascade, gold glow, sheen, burst canvas */}
        <div className="relative overflow-hidden">
          <div
            className="absolute inset-0"
            aria-hidden="true"
            style={{ backgroundImage: "radial-gradient(120% 95% at 50% 0%, #a52632 0%, #6d1420 48%, #2a0a10 100%)" }}
          />
          <div
            className="absolute inset-0"
            aria-hidden="true"
            style={{
              backgroundImage:
                "linear-gradient(115deg, transparent 28%, rgba(140,220,255,0.14) 44%, rgba(236,72,153,0.12) 56%, rgba(212,175,55,0.10) 66%, transparent 78%)",
            }}
          />
          <div className="absolute -top-24 left-1/2 size-64 -translate-x-1/2 rounded-full bg-[#d4af37]/25 blur-3xl" aria-hidden="true" />
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />

          <div className="relative flex flex-col items-center px-6 pb-6 pt-8 text-center max-sm:pt-10">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[#e8cd7a]">
              <Icon name="star" size={14} weight="fill" aria-hidden />
              ICS App Center · Top 10
            </p>

            <div ref={iconRef} className="relative mt-6">
              <span
                className="absolute -inset-4 rounded-full bg-[conic-gradient(from_0deg,transparent,rgba(212,175,55,0.5),transparent_40%,rgba(236,72,153,0.35),transparent_65%,rgba(59,130,246,0.35),transparent)] opacity-80 blur-md motion-safe:animate-[spin_9s_linear_infinite]"
                aria-hidden="true"
              />
              <div className="relative rounded-[24px] bg-[conic-gradient(from_180deg,#d4af37,#ec4899,#3b82f6,#2f9e63,#d4af37)] p-[3px] shadow-2xl">
                <BadgedAppLogo app={app} className="size-20 rounded-[21px]" textClassName="text-2xl" />
              </div>
              <span className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#d4af37] px-3 py-0.5 font-display text-sm font-bold text-[#2a0a10] shadow-lg">
                #{rank}
              </span>
            </div>

            <DialogTitle className="mt-7 font-display text-2xl font-bold tracking-tight text-white">
              Your app ranks #{rank}!
            </DialogTitle>
            <DialogDescription id="rank-celebration-desc" className="mt-1.5 max-w-sm text-sm text-white/75">
              Congratulations — <span className="font-semibold text-white">{app.name}</span> is in the Top 10 on the
              ICS App Center chart, ranked by member ratings and connections.
            </DialogDescription>

            {hasStats ? (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {reviewStats && reviewStats.count > 0 ? (
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[13px] font-medium text-white/90 ring-1 ring-white/20 backdrop-blur-sm">
                    <Stars value={reviewStats.average} size={13} />
                    {reviewStats.average.toFixed(1)} · {reviewStats.count} review{reviewStats.count === 1 ? "" : "s"}
                  </span>
                ) : null}
                {connectCount && connectCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[13px] font-medium text-white/90 ring-1 ring-white/20 backdrop-blur-sm">
                    <Icon name="users" size={14} aria-hidden />
                    {connectCount} connected
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <DialogFooter className="relative flex-col gap-2 px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:flex-col">
          <Button type="button" className="w-full" onClick={() => void handleShare()}>
            <Icon name="external" size={16} />
            Share this win
          </Button>
          <div className="flex w-full gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => void handleDownloadCard()}>
              <Icon name="download" size={15} />
              Download card
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <Link href={`/apps/${encodeURIComponent(app.id)}`} onClick={() => handleOpenChange(false)}>
                View listing
              </Link>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
