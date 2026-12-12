import type { Category } from "@/game/catalog";
import { CONTAIN_R, TRAIL } from "@/game/physics";
import { DECK_H, DECK_W, ROOMS, STORE_SPOT, WINDOW_SPOT } from "@/game/layout";

export interface DrawBody {
  id: number;
  preset: string;
  category: Category;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  color2: string;
  spin: number;
  flash: number;
  absorb: boolean;
  fixed: boolean;
  trail: Float32Array;
  trailN: number;
  trailH: number;
}

export interface DrawProp {
  prop: string;
  x: number;
  y: number;
  rot: number;
}

export interface StarDot {
  x: number;
  y: number;
  r: number;
  a: number;
}

function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function hash(n: number) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  b: DrawBody,
  time: number,
) {
  const R = b.radius;
  const speed = Math.hypot(b.vx, b.vy);
  if ((b.category === "crew" || b.category === "critter") && speed > 36) {
    ctx.save();
    ctx.rotate(Math.atan2(b.vy, b.vx));
    const flame = ctx.createLinearGradient(-R * 2.4, 0, -R * 0.8, 0);
    flame.addColorStop(0, "rgba(231,162,58,0)");
    flame.addColorStop(1, "rgba(243,239,230,0.85)");
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-R * 0.7, -R * 0.28);
    ctx.lineTo(-R * (1.5 + Math.min(1.2, speed / 280)), 0);
    ctx.lineTo(-R * 0.7, R * 0.28);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(b.spin);
  if (b.flash > 0) {
    const s = 1 + b.flash * 0.16;
    ctx.scale(s, 1 / s);
  }
  if (b.category === "crew") paintCrew(ctx, b, R);
  else if (b.category === "critter") paintCritter(ctx, b, R);
  else if (b.preset === "hole" || b.absorb) paintHole(ctx, R, time);
  else if (b.preset === "star" || b.preset === "rogue") paintStar(ctx, b, R, time);
  else if (b.preset === "asteroid") paintRock(ctx, b, R, true);
  else if (b.preset === "bumper") paintBumper(ctx, R, time);
  else if (b.preset === "pebble") paintRock(ctx, b, R, false);
  else paintPlanet(ctx, b, R);
  ctx.restore();
}

function paintCrew(ctx: CanvasRenderingContext2D, b: DrawBody, R: number) {
  const vis = R * 1.65;
  ctx.fillStyle = b.color;
  round(ctx, -vis * 0.42, -vis * 0.05, vis * 0.84, vis * 0.7, vis * 0.28);
  ctx.fill();
  ctx.fillStyle = b.color2;
  round(ctx, -vis * 0.42, vis * 0.22, vis * 0.84, vis * 0.16, vis * 0.08);
  ctx.fill();
  ctx.fillStyle = "#1a1206";
  round(ctx, vis * 0.28, -vis * 0.02, vis * 0.28, vis * 0.42, vis * 0.08);
  ctx.fill();
  bubble(ctx, vis * 0.72, -vis * 0.42);
  ctx.fillStyle = b.color2;
  ctx.beginPath();
  ctx.ellipse(0, -vis * 0.42, vis * 0.34, vis * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  if (b.preset === "captain") {
    ctx.strokeStyle = b.color2;
    ctx.lineWidth = Math.max(1.2, vis * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, -vis * 0.95);
    ctx.lineTo(0, -vis * 0.72);
    ctx.stroke();
  }
}

function paintCritter(ctx: CanvasRenderingContext2D, b: DrawBody, R: number) {
  const vis = R * 1.7;
  bubble(ctx, vis, 0);
  ctx.save();
  ctx.scale(vis, vis);
  const id = b.preset;
  ctx.fillStyle = b.color;
  if (id === "whale") {
    ctx.beginPath();
    ctx.ellipse(-0.05, 0.05, 0.48, 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.color2;
    ctx.beginPath();
    ctx.ellipse(-0.02, 0.16, 0.28, 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.moveTo(0.4, 0);
    ctx.lineTo(0.62, -0.16);
    ctx.lineTo(0.62, 0.16);
    ctx.fill();
  } else if (id === "fish") {
    ctx.beginPath();
    ctx.ellipse(-0.05, 0, 0.32, 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.22, 0);
    ctx.lineTo(0.48, -0.16);
    ctx.lineTo(0.48, 0.16);
    ctx.fill();
  } else if (id === "penguin") {
    ctx.beginPath();
    ctx.ellipse(0, 0.05, 0.28, 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.color2;
    ctx.beginPath();
    ctx.ellipse(0, 0.12, 0.16, 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e7a23a";
    ctx.beginPath();
    ctx.moveTo(0.18, -0.08);
    ctx.lineTo(0.36, -0.02);
    ctx.lineTo(0.18, 0.04);
    ctx.fill();
  } else if (id === "hen") {
    ctx.beginPath();
    ctx.ellipse(0, 0.08, 0.32, 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0.12, -0.12, 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.color2;
    ctx.beginPath();
    ctx.moveTo(-0.02, -0.28);
    ctx.lineTo(0.08, -0.42);
    ctx.lineTo(0.16, -0.26);
    ctx.fill();
    ctx.fillStyle = "#e7a23a";
    ctx.beginPath();
    ctx.moveTo(0.24, -0.1);
    ctx.lineTo(0.4, -0.06);
    ctx.lineTo(0.24, -0.02);
    ctx.fill();
  } else if (id === "cow") {
    ctx.beginPath();
    ctx.ellipse(0, 0.06, 0.42, 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.color2;
    for (const [x, y, r] of [
      [-0.16, 0.02, 0.08],
      [0.12, 0.1, 0.07],
      [0.02, -0.06, 0.05],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = b.color2;
    ctx.fillRect(-0.22, -0.28, 0.06, 0.14);
    ctx.fillRect(0.12, -0.28, 0.06, 0.14);
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0.06, id === "rabbit" ? 0.26 : 0.32, 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    if (id === "cat" || id === "goat") {
      ctx.beginPath();
      ctx.moveTo(-0.18, -0.12);
      ctx.lineTo(-0.28, -0.38);
      ctx.lineTo(-0.04, -0.16);
      ctx.moveTo(0.18, -0.12);
      ctx.lineTo(0.28, -0.38);
      ctx.lineTo(0.04, -0.16);
      ctx.fill();
    } else if (id === "rabbit") {
      ctx.beginPath();
      ctx.ellipse(-0.1, -0.28, 0.06, 0.2, 0, 0, Math.PI * 2);
      ctx.ellipse(0.1, -0.28, 0.06, 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = b.color2;
      ctx.beginPath();
      ctx.ellipse(-0.1, -0.28, 0.03, 0.12, 0, 0, Math.PI * 2);
      ctx.ellipse(0.1, -0.28, 0.03, 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === "dog") {
      ctx.beginPath();
      ctx.ellipse(-0.22, -0.08, 0.1, 0.14, -0.4, 0, Math.PI * 2);
      ctx.ellipse(0.22, -0.08, 0.1, 0.14, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (id === "cat") {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 0.06;
      ctx.beginPath();
      ctx.moveTo(-0.28, 0.12);
      ctx.quadraticCurveTo(-0.1, -0.2, 0.16, 0.18);
      ctx.stroke();
    }
    if (id === "goat") {
      ctx.fillStyle = "#f3efe6";
      ctx.fillRect(-0.04, 0.12, 0.08, 0.12);
    }
  }
  ctx.fillStyle = "#1a1206";
  ctx.beginPath();
  ctx.arc(0.12, -0.02, 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function bubble(ctx: CanvasRenderingContext2D, r: number, y: number) {
  ctx.beginPath();
  ctx.arc(0, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(214, 232, 242, 0.16)";
  ctx.fill();
  ctx.lineWidth = Math.max(1.25, r * 0.08);
  ctx.strokeStyle = "rgba(243, 239, 230, 0.88)";
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, y - r * 0.32, r * 0.28, r * 0.14, -0.7, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fill();
}

function paintStar(ctx: CanvasRenderingContext2D, b: DrawBody, R: number, time: number) {
  const glow = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 2.4);
  glow.addColorStop(0, rgba(b.color, 0.95));
  glow.addColorStop(0.35, rgba(b.color2, 0.55));
  glow.addColorStop(1, rgba(b.color2, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, R * 2.4, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(-R * 0.2, -R * 0.25, R * 0.1, 0, 0, R);
  core.addColorStop(0, "#fffaf0");
  core.addColorStop(0.45, b.color);
  core.addColorStop(1, b.color2);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba("#fffaf0", 0.4);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, R * (1.15 + Math.sin(time * 2 + b.id) * 0.04), 0, Math.PI * 2);
  ctx.stroke();
}

function paintHole(ctx: CanvasRenderingContext2D, R: number, time: number) {
  ctx.save();
  ctx.rotate(time * 1.4);
  ctx.scale(1, 0.38);
  ctx.strokeStyle = "#e7a23a";
  ctx.lineWidth = R * 0.18;
  ctx.beginPath();
  ctx.arc(0, 0, R * 2.1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(243,239,230,0.45)";
  ctx.lineWidth = R * 0.06;
  ctx.beginPath();
  ctx.arc(0, 0, R * 2.5, 0.4, 2.4);
  ctx.stroke();
  ctx.restore();
  const g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 1.15);
  g.addColorStop(0, "#000");
  g.addColorStop(0.72, "#05060a");
  g.addColorStop(1, "rgba(231,162,58,0.0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f3efe6";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();
}

function paintBumper(ctx: CanvasRenderingContext2D, R: number, time: number) {
  ctx.fillStyle = "#1a1206";
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = R * 0.28;
  ctx.strokeStyle = "#e7a23a";
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.62, time, time + Math.PI * 0.7);
  ctx.stroke();
  ctx.strokeStyle = "#f3efe6";
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.62, time + Math.PI, time + Math.PI * 1.7);
  ctx.stroke();
}

function paintRock(ctx: CanvasRenderingContext2D, b: DrawBody, R: number, chunky: boolean) {
  ctx.beginPath();
  const n = chunky ? 9 : 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const j = 0.78 + hash(b.id * 17 + i) * 0.28;
    const x = Math.cos(a) * R * j;
    const y = Math.sin(a) * R * j;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = b.color;
  ctx.fill();
  ctx.fillStyle = b.color2;
  ctx.beginPath();
  ctx.arc(-R * 0.2, -R * 0.15, R * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function paintPlanet(ctx: CanvasRenderingContext2D, b: DrawBody, R: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.clip();
  const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.15, 0, 0, R);
  g.addColorStop(0, "#f7f4ee");
  g.addColorStop(0.18, b.color);
  g.addColorStop(1, b.color2);
  ctx.fillStyle = g;
  ctx.fillRect(-R, -R, R * 2, R * 2);
  if (b.preset === "earth") {
    ctx.fillStyle = b.color2;
    for (let i = 0; i < 5; i++) {
      const a = hash(b.id + i * 3);
      const c = hash(b.id + i * 9 + 1);
      ctx.beginPath();
      ctx.ellipse(
        (a - 0.5) * R * 1.2,
        (c - 0.5) * R * 1.2,
        R * (0.18 + a * 0.28),
        R * (0.12 + c * 0.2),
        a * 3,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.ellipse(-R * 0.1, -R * 0.35, R * 0.45, R * 0.14, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.preset === "giant") {
    for (let i = -3; i <= 3; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(90, 42, 18, 0.35)" : "rgba(255, 236, 200, 0.28)";
      ctx.fillRect(-R, i * R * 0.18, R * 2, R * 0.12);
    }
    ctx.fillStyle = "rgba(160, 50, 36, 0.85)";
    ctx.beginPath();
    ctx.ellipse(R * 0.25, R * 0.15, R * 0.18, R * 0.12, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.preset === "ice") {
    ctx.strokeStyle = "rgba(40, 70, 90, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-R * 0.2, -R);
    ctx.lineTo(R * 0.05, -R * 0.1);
    ctx.lineTo(-R * 0.15, R);
    ctx.moveTo(-R, R * 0.1);
    ctx.lineTo(R * 0.2, -R * 0.05);
    ctx.lineTo(R, R * 0.3);
    ctx.stroke();
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(
        (hash(b.id + i) - 0.5) * R,
        (hash(b.id + i + 4) - 0.5) * R,
        R * (0.08 + hash(b.id + i + 8) * 0.12),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.ellipse(-R * 0.28, -R * 0.32, R * 0.36, R * 0.18, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (b.preset === "giant") {
    ctx.save();
    ctx.scale(1, 0.28);
    ctx.strokeStyle = "rgba(243, 214, 170, 0.75)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawSpace(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  camX: number,
  camY: number,
  zoom: number,
  time: number,
  trails: boolean,
  contain: boolean,
  bodies: DrawBody[],
  stars: StarDot[],
  particles: { x: number; y: number; life: number; max: number; color: string; size: number }[],
  floaters: { x: number; y: number; life: number; max: number; text: string }[],
  ghost: { x: number; y: number; vx: number; vy: number; body: DrawBody } | null,
) {
  ctx.fillStyle = "#070b12";
  ctx.fillRect(0, 0, w, h);
  const parallax = 0.12 * zoom;
  for (const s of stars) {
    const ox = (((camX * parallax) % w) + w) % w;
    const oy = (((camY * parallax) % h) + h) % h;
    const x = (s.x * w - ox + w) % w;
    const y = (s.y * h - oy + h) % h;
    ctx.globalAlpha = s.a;
    ctx.fillStyle = "#f3efe6";
    ctx.fillRect(x, y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  const toX = (x: number) => (x - camX) * zoom + w / 2;
  const toY = (y: number) => (y - camY) * zoom + h / 2;

  if (contain) {
    ctx.beginPath();
    ctx.arc(toX(0), toY(0), CONTAIN_R * zoom, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(231,162,58,0.28)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (trails) {
    for (const b of bodies) {
      if (b.fixed || b.trailN < 2) continue;
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(1, 2.2 * zoom);
      for (let i = 1; i < b.trailN; i++) {
        const i0 = (b.trailH - b.trailN + i - 1 + TRAIL) % TRAIL;
        const i1 = (b.trailH - b.trailN + i + TRAIL) % TRAIL;
        const t = i / b.trailN;
        ctx.strokeStyle = rgba(b.color, t * 0.72);
        ctx.beginPath();
        ctx.moveTo(toX(b.trail[i0 * 2]), toY(b.trail[i0 * 2 + 1]));
        ctx.lineTo(toX(b.trail[i1 * 2]), toY(b.trail[i1 * 2 + 1]));
        ctx.stroke();
      }
    }
  }

  const ordered = bodies.slice().sort((a, b) => a.radius - b.radius);
  for (const b of ordered) {
    const sx = toX(b.x);
    const sy = toY(b.y);
    if (sx < -80 || sy < -80 || sx > w + 80 || sy > h + 80) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(zoom, zoom);
    drawSprite(ctx, b, time);
    ctx.restore();
  }

  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(toX(p.x), toY(p.y), p.size * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.font = "600 13px IBM Plex Mono, ui-monospace, monospace";
  ctx.textAlign = "center";
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = "#f3efe6";
    ctx.fillText(f.text, toX(f.x), toY(f.y) - (1 - f.life / f.max) * 28);
  }
  ctx.globalAlpha = 1;

  if (ghost) {
    ctx.save();
    ctx.translate(toX(ghost.x), toY(ghost.y));
    ctx.scale(zoom, zoom);
    ctx.globalAlpha = 0.8;
    drawSprite(ctx, ghost.body, time);
    ctx.restore();
    ctx.strokeStyle = "#e7a23a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toX(ghost.x), toY(ghost.y));
    ctx.lineTo(toX(ghost.x + ghost.vx * 0.28), toY(ghost.y + ghost.vy * 0.28));
    ctx.stroke();
  }

  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.min(w, h) * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "rgba(7,11,18,0.72)";
  ctx.fillRect(0, h - 28, w, 28);
  ctx.fillStyle = "#e7a23a";
  for (let i = 0; i < 3; i++) ctx.fillRect(16 + i * 14, h - 16, 6, 6);
  ctx.fillStyle = "#93a0b5";
  ctx.font = "500 11px IBM Plex Mono, ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillText("PORT GLASS", 64, h - 11);
  ctx.textAlign = "right";
  ctx.fillText("WATCH OFFICER", w - 14, h - 11);
}

export function drawDeck(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  camX: number,
  camY: number,
  px: number,
  py: number,
  facing: number,
  time: number,
  placed: DrawProp[],
  ghost: { x: number; y: number; prop: string; rot: number; ok: boolean } | null,
  near: "store" | "window" | null,
) {
  ctx.fillStyle = "#070b12";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2 - camX, h / 2 - camY);

  ctx.fillStyle = "#1c2633";
  for (const r of ROOMS) {
    round(ctx, r.x - 18, r.y - 18, r.w + 36, r.h + 36, 22);
    ctx.fill();
  }
  for (const r of ROOMS) {
    ctx.fillStyle = r.floor;
    round(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(243,239,230,0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = r.x + 24; x < r.x + r.w; x += 48) {
      ctx.moveTo(x, r.y + 8);
      ctx.lineTo(x, r.y + r.h - 8);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(147,160,181,0.7)";
    ctx.font = "600 12px IBM Plex Mono, ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(r.name.toUpperCase(), r.x + 16, r.y + 24);
  }

  paintWindowMural(ctx, time);
  paintCounter(ctx);

  if (near === "window" || near === "store") {
    const s = near === "window" ? WINDOW_SPOT : STORE_SPOT;
    ctx.strokeStyle = "rgba(231,162,58,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 46 + Math.sin(time * 3) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const p of placed) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((p.rot * Math.PI) / 2);
    paintProp(ctx, p.prop);
    ctx.restore();
  }

  if (ghost) {
    ctx.save();
    ctx.translate(ghost.x, ghost.y);
    ctx.rotate((ghost.rot * Math.PI) / 2);
    ctx.globalAlpha = ghost.ok ? 0.85 : 0.35;
    paintProp(ctx, ghost.prop);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-facing);
  paintOfficer(ctx, time);
  ctx.restore();

  ctx.restore();
}

function paintWindowMural(ctx: CanvasRenderingContext2D, time: number) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(800, 128, 210, 72, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#070b12";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#f3efe6";
  for (let i = 0; i < 18; i++) {
    const a = hash(i + 4);
    ctx.globalAlpha = 0.4 + hash(i + 20) * 0.6;
    ctx.fillRect(640 + a * 320, 78 + hash(i + 9) * 100, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#e7a23a";
  ctx.beginPath();
  ctx.arc(760 + Math.sin(time * 0.4) * 8, 130, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#2a384c";
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#e7a23a";
  ctx.stroke();
  ctx.restore();
}

function paintCounter(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#2a241c";
  round(ctx, 150, 900, 260, 48, 8);
  ctx.fill();
  ctx.fillStyle = "#e7a23a";
  ctx.fillRect(168, 912, 36, 8);
  ctx.fillStyle = "#93a0b5";
  ctx.font = "600 11px IBM Plex Mono, ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillText("COMMISSARY", 214, 922);
}

function paintOfficer(ctx: CanvasRenderingContext2D, time: number) {
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 16, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e7a23a";
  round(ctx, -8, -6, 16, 20, 6);
  ctx.fill();
  ctx.fillStyle = "#1a1206";
  ctx.fillRect(-8, 6, 16, 4);
  bubble(ctx, 9, -12);
  ctx.fillStyle = "#1a1206";
  ctx.beginPath();
  ctx.arc(0, -12, 3.5, 0, Math.PI * 2);
  ctx.fill();
  void time;
}

function paintProp(ctx: CanvasRenderingContext2D, id: string) {
  const ink = "#f3efe6";
  const amber = "#e7a23a";
  const wood = "#6a4c32";
  if (id === "chair") {
    ctx.fillStyle = wood;
    round(ctx, -16, -8, 32, 22, 6);
    ctx.fill();
    ctx.fillStyle = "#8c3a32";
    round(ctx, -14, -18, 28, 14, 4);
    ctx.fill();
  } else if (id === "scope") {
    ctx.strokeStyle = amber;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-20, 8);
    ctx.lineTo(6, -16);
    ctx.stroke();
    ctx.fillStyle = "#c4a56e";
    ctx.beginPath();
    ctx.arc(10, -18, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "bonsai") {
    ctx.fillStyle = "#3d3428";
    round(ctx, -12, 6, 24, 10, 3);
    ctx.fill();
    ctx.fillStyle = "#2d6848";
    ctx.beginPath();
    ctx.arc(-6, -2, 10, 0, Math.PI * 2);
    ctx.arc(8, -6, 12, 0, Math.PI * 2);
    ctx.arc(0, -12, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "lava") {
    ctx.fillStyle = "#1a1206";
    round(ctx, -8, -18, 16, 36, 8);
    ctx.fill();
    ctx.fillStyle = amber;
    ctx.beginPath();
    ctx.arc(0, 4, 5, 0, Math.PI * 2);
    ctx.arc(0, -6, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "rug") {
    ctx.fillStyle = "#8c3a32";
    round(ctx, -28, -16, 56, 32, 4);
    ctx.fill();
    ctx.strokeStyle = amber;
    ctx.lineWidth = 2;
    ctx.strokeRect(-22, -10, 44, 20);
  } else if (id === "books") {
    ctx.fillStyle = wood;
    round(ctx, -18, -16, 36, 32, 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = ["#2d6eae", "#e7a23a", "#2d6848", "#f3efe6"][i];
      ctx.fillRect(-14, -12 + i * 7, 28, 5);
    }
  } else if (id === "tank") {
    ctx.fillStyle = "rgba(80, 150, 180, 0.45)";
    round(ctx, -20, -12, 40, 26, 4);
    ctx.fill();
    ctx.strokeStyle = "#9fd0e0";
    ctx.stroke();
    ctx.fillStyle = "#f08a28";
    ctx.beginPath();
    ctx.ellipse(-2, 0, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "bean") {
    ctx.fillStyle = "#2a4f78";
    ctx.beginPath();
    ctx.ellipse(0, 2, 18, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "globe") {
    ctx.fillStyle = wood;
    ctx.fillRect(-2, 4, 4, 14);
    ctx.fillStyle = "#2d6eae";
    ctx.beginPath();
    ctx.arc(0, -6, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d7eaf2";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -6, 12, 0, Math.PI * 2);
    ctx.moveTo(-12, -6);
    ctx.lineTo(12, -6);
    ctx.stroke();
  } else if (id === "juke") {
    ctx.fillStyle = "#1a1206";
    round(ctx, -16, -20, 32, 40, 4);
    ctx.fill();
    ctx.fillStyle = amber;
    round(ctx, -10, -14, 20, 14, 2);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.fillRect(-8, 6, 16, 3);
  } else if (id === "espresso") {
    ctx.fillStyle = "#c0c4c8";
    round(ctx, -14, -6, 22, 16, 3);
    ctx.fill();
    ctx.fillStyle = "#1a1206";
    ctx.fillRect(-6, -16, 8, 10);
    ctx.strokeStyle = "#1a1206";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(10, 2, 5, -1, 1);
    ctx.stroke();
  } else if (id === "disco") {
    ctx.strokeStyle = "#93a0b5";
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(0, -6);
    ctx.stroke();
    ctx.fillStyle = "#d7e4ff";
    ctx.beginPath();
    ctx.arc(0, 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = amber;
    ctx.fillRect(-2, 2, 3, 3);
  } else if (id === "piano") {
    ctx.fillStyle = "#1a1206";
    round(ctx, -26, -14, 52, 28, 3);
    ctx.fill();
    ctx.fillStyle = ink;
    for (let i = 0; i < 8; i++) ctx.fillRect(-20 + i * 5, -8, 3, 14);
  } else if (id === "cattree") {
    ctx.fillStyle = "#c4a56e";
    ctx.fillRect(-2, -16, 4, 32);
    ctx.fillStyle = "#8c3a32";
    ctx.beginPath();
    ctx.ellipse(0, -16, 14, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(-12, 0, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "arcade") {
    ctx.fillStyle = "#121a27";
    round(ctx, -16, -22, 32, 44, 4);
    ctx.fill();
    ctx.fillStyle = "#2d6eae";
    round(ctx, -12, -18, 24, 18, 2);
    ctx.fill();
    ctx.fillStyle = amber;
    ctx.beginPath();
    ctx.arc(0, 10, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "wheel") {
    ctx.strokeStyle = wood;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, 16);
    ctx.stroke();
    ctx.fillStyle = amber;
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "cactus") {
    ctx.strokeStyle = "#7CFFB2";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -14);
    ctx.moveTo(0, -2);
    ctx.lineTo(-10, -10);
    ctx.moveTo(0, 2);
    ctx.lineTo(10, -6);
    ctx.stroke();
  } else if (id === "trophy") {
    ctx.fillStyle = amber;
    ctx.beginPath();
    ctx.moveTo(-10, -12);
    ctx.lineTo(10, -12);
    ctx.lineTo(6, 4);
    ctx.lineTo(-6, 4);
    ctx.fill();
    ctx.fillRect(-2, 4, 4, 8);
    ctx.fillRect(-8, 12, 16, 3);
  } else if (id === "rocket") {
    ctx.fillStyle = "#f3efe6";
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(8, 10);
    ctx.lineTo(-8, 10);
    ctx.fill();
    ctx.fillStyle = amber;
    ctx.fillRect(-3, 10, 6, 6);
    ctx.fillStyle = "#2d6eae";
    ctx.beginPath();
    ctx.arc(0, -4, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "drums") {
    ctx.fillStyle = "#f3efe6";
    ctx.beginPath();
    ctx.ellipse(-6, 0, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = amber;
    ctx.beginPath();
    ctx.ellipse(10, 6, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#c0c4c8";
    ctx.beginPath();
    ctx.moveTo(14, 8);
    ctx.lineTo(22, -10);
    ctx.stroke();
  } else {
    ctx.fillStyle = amber;
    ctx.fillRect(-8, -8, 16, 16);
  }
}
