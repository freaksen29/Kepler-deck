import { sfx, unlockAudio, type Sfx } from "@/game/audio";
import { PRESETS, presetById, propById, PROPS } from "@/game/catalog";
import { drawDeck, drawSpace, type DrawBody } from "@/game/draw";
import {
  DECK_H,
  DECK_W,
  insideDeck,
  NEAR,
  PLAYER_START,
  roomAt,
  STORE_SPOT,
  WINDOW_SPOT,
} from "@/game/layout";
import {
  circularSpeed,
  CONTAIN_R,
  G,
  MAX_BODIES,
  MAX_SPEED,
  RESTOCK_COST,
  SOFT,
  STEP,
  TRAIL,
} from "@/game/physics";

const SAVE_KEY = "kepler-deck-v1";

export interface Snapshot {
  started: boolean;
  mode: "window" | "deck";
  points: number;
  presetId: string;
  timeScale: number;
  trails: boolean;
  contain: boolean;
  shake: boolean;
  muted: boolean;
  paused: boolean;
  pan: boolean;
  bodies: number;
  launches: number;
  log: string[];
  inventory: { uid: string; prop: string }[];
  holding: string | null;
  holdRot: number;
  stock: { prop: string; price: number; sold: boolean }[];
  storeOpen: boolean;
  near: "store" | "window" | null;
  room: string;
}

export const BOOT: Snapshot = {
  started: false,
  mode: "window",
  points: 0,
  presetId: "earth",
  timeScale: 1,
  trails: true,
  contain: true,
  shake: true,
  muted: false,
  paused: false,
  pan: false,
  bodies: 0,
  launches: 0,
  log: [],
  inventory: [],
  holding: null,
  holdRot: 0,
  stock: [],
  storeOpen: false,
  near: null,
  room: "Observation",
};

interface Body extends DrawBody {
  mass: number;
  restitution: number;
  merge: boolean;
  alive: boolean;
  ax: number;
  ay: number;
  spinV: number;
  trackId: number;
  trackMin: number;
  trackVin: number;
  orbitT: number;
  age: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
}

interface Stock {
  prop: string;
  price: number;
  sold: boolean;
}

interface Inv {
  uid: string;
  prop: string;
}

interface Place {
  uid: string;
  prop: string;
  x: number;
  y: number;
  rot: number;
}

interface SaveData {
  version: 1;
  points: number;
  inventory: Inv[];
  placed: Place[];
  stock: Stock[];
  timeScale: number;
  trails: boolean;
  contain: boolean;
  shake: boolean;
  muted: boolean;
}

const SFX_RANK: Record<Sfx, number> = {
  ui: 0,
  place: 1,
  fling: 2,
  hit: 3,
  buy: 3,
  sling: 4,
  merge: 5,
  big: 6,
  swallow: 7,
};

export class World {
  started = false;
  mode: "window" | "deck" = "window";
  points = 0;
  presetId = "earth";
  timeScale = 1;
  trails = true;
  contain = true;
  shake = true;
  muted = false;
  paused = false;
  pan = false;
  launches = 0;
  log: string[] = ["Port glass open"];
  inventory: Inv[] = [];
  holding: string | null = null;
  holdRot = 0;
  stock: Stock[] = [];
  storeOpen = false;
  near: "store" | "window" | null = null;
  room = "Observation";

  bodies: Body[] = [];
  particles: Particle[] = [];
  floaters: Floater[] = [];
  placed: Place[] = [];

  camX = 0;
  camY = 0;
  zoom = 1;
  userZoom = false;
  fitW = 0;
  fitH = 0;
  viewW = 0;
  viewH = 0;
  shipCamX = PLAYER_START.x;
  shipCamY = PLAYER_START.y;
  px = PLAYER_START.x;
  py = PLAYER_START.y;
  pvx = 0;
  pvy = 0;
  facing = 0;
  stickX = 0;
  stickY = 0;
  aimX = PLAYER_START.x;
  aimY = PLAYER_START.y + 48;

  clock = 0;
  trauma = 0;
  hitstop = 0;
  acc = 0;
  private stepN = 0;
  private reduce = false;
  private nextId = 1;
  private seq = 1;
  private keys = new Set<string>();
  private prevKeys = new Set<string>();
  private qaOverride = false;
  private qaKeys = new Set<string>();
  qaSteer = 0;
  private drag: {
    pointerId: number;
    x: number;
    y: number;
    sx: number;
    sy: number;
    vx: number;
    vy: number;
  } | null = null;
  private down: { pointerId: number; x: number; y: number; sx: number; sy: number } | null = null;
  private panning = -1;
  private panLast = { sx: 0, sy: 0 };
  private listeners = new Set<() => void>();
  private snap: Snapshot = BOOT;
  private pendingPoke = false;
  private saveTimer = 0;
  private queueSfx: Sfx | null = null;
  private ballet = 0;
  private padPrev = [false, false];
  private stars = Array.from({ length: 150 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: Math.random() < 0.12 ? 1.8 : 1,
    a: 0.28 + Math.random() * 0.65,
  }));
  private emptyTrail = new Float32Array(0);

  constructor() {
    this.reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (this.reduce) this.shake = false;
    this.load();
    if (this.stock.length === 0) this.rollStock();
    this.spawnSystem();
    this.computeAccels();
    this.snap = this.build();
    this.installProbe();
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.snap;

  start() {
    unlockAudio();
    if (this.started) return;
    this.started = true;
    this.pushLog("Watch is yours");
    this.poke();
  }

  setMode(mode: "window" | "deck") {
    unlockAudio();
    const first = !this.started;
    this.started = true;
    this.mode = mode;
    this.storeOpen = false;
    this.stickX = 0;
    this.stickY = 0;
    this.drag = null;
    this.down = null;
    this.panning = -1;
    if (first) this.pushLog("Watch is yours");
    else this.pushLog(mode === "deck" ? "Walking the deck" : "Back at the glass");
    this.poke();
  }

  setPreset(id: string) {
    this.presetId = id;
    this.poke(false);
  }

  setTimeScale(n: number) {
    this.timeScale = Math.min(4, Math.max(0.25, n));
    this.poke();
  }

  setTrails(v: boolean) {
    this.trails = v;
    this.poke();
  }

  setContain(v: boolean) {
    this.contain = v;
    this.poke();
  }

  setShake(v: boolean) {
    this.shake = v;
    this.poke();
  }

  setMuted(v: boolean) {
    this.muted = v;
    this.poke();
  }

  setPan(v: boolean) {
    this.pan = v;
    this.poke(false);
  }

  togglePause() {
    this.paused = !this.paused;
    this.poke(false);
  }

  setStick(x: number, y: number) {
    this.stickX = x;
    this.stickY = y;
  }

  zoomBy(factor: number) {
    this.userZoom = true;
    this.zoom = Math.min(2.4, Math.max(0.34, this.zoom * factor));
  }

  wheel(deltaY: number) {
    this.zoomBy(Math.exp(-deltaY * 0.0012));
  }

  clearBodies() {
    this.bodies = [];
    this.drag = null;
    this.pushLog("Glass cleared");
    this.poke();
  }

  seedSystem() {
    this.bodies = [];
    this.spawnSystem();
    this.computeAccels();
    this.pushLog("Orbits seeded");
    this.noteSfx("ui");
    this.poke();
  }

  openStore() {
    this.storeOpen = true;
    this.poke(false);
  }

  closeStore() {
    this.storeOpen = false;
    this.poke(false);
  }

  buy(index: number) {
    const s = this.stock[index];
    const def = s ? propById(s.prop) : null;
    if (!s || s.sold || !def) return;
    if (this.points < s.price) {
      this.pushLog("Not enough deck points");
      this.poke();
      return;
    }
    this.points -= s.price;
    s.sold = true;
    const uid = this.mint();
    this.inventory.push({ uid, prop: s.prop });
    this.holding = uid;
    this.pushLog(`Stowed ${def.name}`);
    this.noteSfx("buy");
    this.poke();
  }

  restock() {
    if (this.points < RESTOCK_COST) {
      this.pushLog("Restock costs 25 points");
      this.poke();
      return;
    }
    this.points -= RESTOCK_COST;
    this.rollStock();
    this.pushLog("Shelves reshuffled");
    this.noteSfx("ui");
    this.poke();
  }

  hold(uid: string | null) {
    this.holding = this.holding === uid ? null : uid;
    this.poke(false);
  }

  rotateHold() {
    this.holdRot = (this.holdRot + 1) % 4;
    this.poke(false);
  }

  keyDown(code: string) {
    this.keys.add(code);
  }

  keyUp(code: string) {
    this.keys.delete(code);
  }

  blur() {
    this.keys.clear();
    this.stickX = 0;
    this.stickY = 0;
  }

  private toLocal(clientX: number, clientY: number, rect: DOMRect) {
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    if (this.mode === "deck") {
      return {
        sx,
        sy,
        x: sx - rect.width / 2 + this.shipCamX,
        y: sy - rect.height / 2 + this.shipCamY,
      };
    }
    return {
      sx,
      sy,
      x: (sx - rect.width / 2) / this.zoom + this.camX,
      y: (sy - rect.height / 2) / this.zoom + this.camY,
    };
  }

  pointerDown(clientX: number, clientY: number, button: number, pointerId: number, rect: DOMRect) {
    const p = this.toLocal(clientX, clientY, rect);
    this.aimX = p.x;
    this.aimY = p.y;
    if (button === 1 || button === 2 || (this.pan && this.mode === "window")) {
      this.panning = pointerId;
      this.panLast = p;
      return;
    }
    if (this.mode === "deck") {
      this.down = { pointerId, x: p.x, y: p.y, sx: p.sx, sy: p.sy };
      return;
    }
    this.start();
    this.drag = { pointerId, x: p.x, y: p.y, sx: p.sx, sy: p.sy, vx: 0, vy: 0 };
  }

  pointerMove(clientX: number, clientY: number, pointerId: number, rect: DOMRect) {
    const p = this.toLocal(clientX, clientY, rect);
    this.aimX = p.x;
    this.aimY = p.y;
    if (this.panning === pointerId) {
      if (this.mode === "window") {
        this.camX -= (p.sx - this.panLast.sx) / this.zoom;
        this.camY -= (p.sy - this.panLast.sy) / this.zoom;
      }
      this.panLast = p;
      return;
    }
    if (this.drag && this.drag.pointerId === pointerId && this.mode === "window") {
      const dx = (p.sx - this.drag.sx) / this.zoom;
      const dy = (p.sy - this.drag.sy) / this.zoom;
      let vx = dx * 2.15;
      let vy = dy * 2.15;
      const sp = Math.hypot(vx, vy);
      if (sp > 460) {
        const k = 460 / sp;
        vx *= k;
        vy *= k;
      }
      this.drag.vx = sp < 10 ? 0 : vx;
      this.drag.vy = sp < 10 ? 0 : vy;
    }
  }

  pointerUp(clientX: number, clientY: number, pointerId: number, rect: DOMRect) {
    if (this.panning === pointerId) {
      this.panning = -1;
      return;
    }
    const p = this.toLocal(clientX, clientY, rect);
    if (this.mode === "deck" && this.down && this.down.pointerId === pointerId) {
      if (Math.hypot(p.sx - this.down.sx, p.sy - this.down.sy) < 12) this.clickDeck(p.x, p.y);
      this.down = null;
      return;
    }
    if (this.drag && this.drag.pointerId === pointerId) this.commitFling();
  }

  frame(dt: number) {
    this.clock += dt;
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 1.45);
    for (const b of this.bodies) b.flash = Math.max(0, b.flash - dt * 3.2);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    if (this.particles.length) this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.y -= 18 * dt;
      f.life -= dt;
    }
    if (this.floaters.length) this.floaters = this.floaters.filter((f) => f.life > 0);

    if (this.mode === "deck" || this.qaOverride) this.moveOfficer(dt);
    this.readEdges();

    if (this.hitstop > 0) this.hitstop -= dt;
    else if (!this.paused) {
      this.acc += dt * this.timeScale;
      let steps = 0;
      while (this.acc >= STEP && steps < 14) {
        this.sim(STEP);
        this.acc -= STEP;
        steps++;
      }
      if (steps >= 14) this.acc = 0;
    }

    if (this.queueSfx) {
      sfx(this.muted, this.queueSfx);
      this.queueSfx = null;
    }
    if (this.pendingPoke) {
      this.pendingPoke = false;
      this.poke();
    }
  }

  draw(canvas: HTMLCanvasElement) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    this.viewW = w;
    this.viewH = h;
    if (w < 2 || h < 2) return;
    if (!this.userZoom && this.mode === "window") {
      if (Math.abs(w - this.fitW) > 8 || Math.abs(h - this.fitH) > 8) {
        this.fitW = w;
        this.fitH = h;
        this.zoom = Math.max(0.34, Math.min(1.85, Math.min(w, h) / (CONTAIN_R * 2.25)));
      }
    }
    const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
    const bw = Math.max(1, Math.floor(w * dpr));
    const bh = Math.max(1, Math.floor(h * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const amp = this.shake && !this.reduce ? this.trauma * this.trauma : 0;
    const ox = amp * 14 * Math.sin(this.clock * 37);
    const oy = amp * 10 * Math.sin(this.clock * 29 + 1.2);
    ctx.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
    if (this.mode === "deck") {
      const item = this.inventory.find((i) => i.uid === this.holding);
      const ghost = item
        ? {
            x: this.aimX,
            y: this.aimY,
            prop: item.prop,
            rot: this.holdRot,
            ok: this.placeOk(this.aimX, this.aimY),
          }
        : null;
      drawDeck(ctx, w, h, this.shipCamX, this.shipCamY, this.px, this.py, this.facing, this.clock, this.placed, ghost, this.near);
      return;
    }
    let ghost: { x: number; y: number; vx: number; vy: number; body: DrawBody } | null = null;
    if (this.drag) {
      const p = presetById(this.presetId);
      ghost = {
        x: this.drag.x,
        y: this.drag.y,
        vx: this.drag.vx,
        vy: this.drag.vy,
        body: {
          id: 0,
          preset: p.id,
          category: p.category,
          name: p.name,
          x: this.drag.x,
          y: this.drag.y,
          vx: this.drag.vx,
          vy: this.drag.vy,
          radius: p.radius,
          color: p.color,
          color2: p.color2,
          spin: this.clock * 0.4,
          flash: 0,
          absorb: p.absorb,
          fixed: p.fixed,
          trail: this.emptyTrail,
          trailN: 0,
          trailH: 0,
        },
      };
    }
    drawSpace(
      ctx,
      w,
      h,
      this.camX,
      this.camY,
      this.zoom,
      this.clock,
      this.trails,
      this.contain,
      this.bodies,
      this.stars,
      this.particles,
      this.floaters,
      ghost,
    );
  }

  debugFling(preset: string, x: number, y: number, vx: number, vy: number) {
    if (!PRESETS.some((p) => p.id === preset)) return;
    const b = this.make(preset, x, y, vx, vy);
    this.bodies.push(b);
    this.launches++;
    this.computeAccels();
    this.pendingPoke = true;
  }

  private moveOfficer(dt: number) {
    const pad = this.readPad();
    if (pad.pause) this.togglePause();
    if (pad.interact) this.interact();
    let mx = this.stickX + pad.mx;
    let my = this.stickY + pad.my;
    const keys = this.activeKeys();
    if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
    if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
    if (this.qaSteer) mx -= this.qaSteer;
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    if (this.storeOpen) {
      mx = 0;
      my = 0;
    }
    const speed = 230;
    this.pvx = mx * speed;
    this.pvy = my * speed;
    if (Math.hypot(this.pvx, this.pvy) > 8) this.facing = Math.atan2(-this.pvx, -this.pvy);
    const nx = this.px + this.pvx * dt;
    if (insideDeck(nx, this.py)) this.px = nx;
    const ny = this.py + this.pvy * dt;
    if (insideDeck(this.px, ny)) this.py = ny;
    const k = 1 - Math.exp(-5.5 * dt);
    this.shipCamX += (this.px - this.shipCamX) * k;
    this.shipCamY += (this.py - this.shipCamY) * k;
    this.clampCam();
    const room = roomAt(this.px, this.py)?.name ?? "Deck";
    const near = this.computeNear();
    if (room !== this.room || near !== this.near) {
      this.room = room;
      this.near = near;
      this.pendingPoke = true;
    }
  }

  private readEdges() {
    if (this.just("KeyE")) this.interact();
    if (this.just("Escape")) {
      if (this.storeOpen) this.closeStore();
      else if (this.mode === "deck") this.setMode("window");
    }
    if (this.just("KeyR") && this.holding) this.rotateHold();
    if (this.just("KeyP")) this.togglePause();
    if (this.just("BracketLeft")) this.setTimeScale(this.timeScale - 0.25);
    if (this.just("BracketRight")) this.setTimeScale(this.timeScale + 0.25);
    this.prevKeys = new Set(this.activeKeys());
  }

  private just(code: string) {
    return this.activeKeys().has(code) && !this.prevKeys.has(code);
  }

  private activeKeys() {
    return this.qaOverride ? this.qaKeys : this.keys;
  }

  private interact() {
    if (this.mode !== "deck") return;
    if (this.near === "store") {
      if (this.storeOpen) this.closeStore();
      else this.openStore();
      return;
    }
    if (this.near === "window") this.setMode("window");
  }

  private computeNear(): "store" | "window" | null {
    if (Math.hypot(this.px - STORE_SPOT.x, this.py - STORE_SPOT.y) < NEAR) return "store";
    if (Math.hypot(this.px - WINDOW_SPOT.x, this.py - WINDOW_SPOT.y) < NEAR) return "window";
    return null;
  }

  private clampCam() {
    const hw = this.viewW / 2;
    const hh = this.viewH / 2;
    if (hw < 2 || hh < 2) return;
    this.shipCamX = this.viewW >= DECK_W ? DECK_W / 2 : Math.min(DECK_W - hw, Math.max(hw, this.shipCamX));
    this.shipCamY = this.viewH >= DECK_H ? DECK_H / 2 : Math.min(DECK_H - hh, Math.max(hh, this.shipCamY));
  }

  private readPad() {
    const empty = { mx: 0, my: 0, interact: false, pause: false };
    if (typeof navigator === "undefined" || !navigator.getGamepads) return empty;
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) pad = p;
    }
    if (!pad) return empty;
    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    const dz = 0.18;
    const m = Math.hypot(ax, ay);
    let mx = 0;
    let my = 0;
    if (m > dz) {
      const s = (m - dz) / ((1 - dz) * m);
      mx = ax * s;
      my = ay * s;
    }
    if (pad.buttons[12]?.pressed) my -= 1;
    if (pad.buttons[13]?.pressed) my += 1;
    if (pad.buttons[14]?.pressed) mx -= 1;
    if (pad.buttons[15]?.pressed) mx += 1;
    const a = pad.buttons[0]?.pressed ?? false;
    const start = pad.buttons[9]?.pressed ?? false;
    const interact = a && !this.padPrev[0];
    const pause = start && !this.padPrev[1];
    this.padPrev[0] = a;
    this.padPrev[1] = start;
    return { mx, my, interact, pause };
  }

  private sim(dt: number) {
    this.stepN++;
    for (const b of this.bodies) {
      if (!b.alive || b.fixed) continue;
      b.vx += b.ax * dt * 0.5;
      b.vy += b.ay * dt * 0.5;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += b.spinV * dt;
      b.age += dt;
    }
    this.computeAccels();
    for (const b of this.bodies) {
      if (!b.alive || b.fixed) continue;
      b.vx += b.ax * dt * 0.5;
      b.vy += b.ay * dt * 0.5;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > MAX_SPEED) {
        const k = MAX_SPEED / sp;
        b.vx *= k;
        b.vy *= k;
      }
      this.containBody(b);
      if (!this.contain && Math.hypot(b.x, b.y) > 2400) b.alive = false;
      if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) b.alive = false;
      if (this.stepN % 2 === 0 && b.alive) {
        b.trail[b.trailH * 2] = b.x;
        b.trail[b.trailH * 2 + 1] = b.y;
        b.trailH = (b.trailH + 1) % TRAIL;
        if (b.trailN < TRAIL) b.trailN++;
      }
    }
    this.collide();
    this.scan(dt);
    if (this.bodies.some((b) => !b.alive)) {
      this.bodies = this.bodies.filter((b) => b.alive);
      this.pendingPoke = true;
    }
  }

  private computeAccels() {
    const bodies = this.bodies;
    const n = bodies.length;
    for (let i = 0; i < n; i++) {
      const a = bodies[i];
      if (!a.alive || a.fixed) {
        a.ax = 0;
        a.ay = 0;
        continue;
      }
      let ax = 0;
      let ay = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const b = bodies[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const r2 = dx * dx + dy * dy + SOFT * SOFT;
        const inv = (G * b.mass) / (r2 * Math.sqrt(r2));
        ax += dx * inv;
        ay += dy * inv;
      }
      a.ax = ax;
      a.ay = ay;
    }
  }

  private containBody(b: Body) {
    if (!this.contain) return;
    const r = Math.hypot(b.x, b.y);
    const limit = CONTAIN_R - Math.min(28, b.radius * 0.35);
    if (r > limit && r > 0) {
      const nx = b.x / r;
      const ny = b.y / r;
      b.x = nx * limit;
      b.y = ny * limit;
      const vn = b.vx * nx + b.vy * ny;
      if (vn > 0) {
        b.vx -= 1.55 * vn * nx;
        b.vy -= 1.55 * vn * ny;
        b.flash = Math.max(b.flash, 0.35);
      }
    }
  }

  private collide() {
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive) continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        if (dist < 1e-4) {
          b.x += 0.4;
          dx = b.x - a.x;
          dy = b.y - a.y;
          dist = Math.hypot(dx, dy);
        }
        if (a.absorb || b.absorb) {
          const hole = a.absorb ? a : b;
          const prey = a.absorb ? b : a;
          if (!prey.absorb && dist < hole.radius + prey.radius * 0.4) this.swallow(hole, prey);
          else if (prey.absorb && dist < hole.radius && prey.mass < hole.mass) this.swallow(hole, prey);
          continue;
        }
        const min = a.radius + b.radius;
        if (dist >= min) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = min - dist;
        const invA = a.fixed ? 0 : 1 / a.mass;
        const invB = b.fixed ? 0 : 1 / b.mass;
        const inv = invA + invB || 1;
        if (!a.fixed) {
          a.x -= nx * overlap * (invA / inv);
          a.y -= ny * overlap * (invA / inv);
        }
        if (!b.fixed) {
          b.x += nx * overlap * (invB / inv);
          b.y += ny * overlap * (invB / inv);
        }
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velN = rvx * nx + rvy * ny;
        if (velN >= 0) continue;
        const impact = -velN;
        if (a.merge && b.merge && !a.fixed && !b.fixed && impact < 78) {
          this.merge(a, b);
          continue;
        }
        const e = Math.min(a.restitution, b.restitution);
        const jImp = (-(1 + e) * velN) / inv;
        if (!a.fixed) {
          a.vx -= jImp * invA * nx;
          a.vy -= jImp * invA * ny;
        }
        if (!b.fixed) {
          b.vx += jImp * invB * nx;
          b.vy += jImp * invB * ny;
        }
        const tx = -ny;
        const ty = nx;
        const velT = rvx * tx + rvy * ty;
        a.spinV += velT * 0.012;
        b.spinV -= velT * 0.012;
        a.flash = 1;
        b.flash = 1;
        if (impact > 55) {
          const big = impact > 175;
          this.award(big ? 10 : 4, "Impact", (a.x + b.x) / 2, (a.y + b.y) / 2, big);
          this.burst((a.x + b.x) / 2, (a.y + b.y) / 2, a.color, big ? 16 : 8);
          this.trauma = Math.min(1, this.trauma + Math.min(0.55, impact / 400));
          this.hitstop = Math.min(0.07, Math.max(this.hitstop, big ? 0.05 : 0.022));
          this.noteSfx(big ? "big" : "hit");
        }
      }
    }
  }

  private merge(a: Body, b: Body) {
    const m = a.mass + b.mass;
    const x = (a.x * a.mass + b.x * b.mass) / m;
    const y = (a.y * a.mass + b.y * b.mass) / m;
    const vx = (a.vx * a.mass + b.vx * b.mass) / m;
    const vy = (a.vy * a.mass + b.vy * b.mass) / m;
    const keep = a.mass >= b.mass ? a : b;
    const drop = keep === a ? b : a;
    const radius = Math.min(74, Math.sqrt(a.radius * a.radius + b.radius * b.radius));
    keep.x = x;
    keep.y = y;
    keep.vx = vx;
    keep.vy = vy;
    keep.mass = m;
    keep.radius = radius;
    keep.flash = 1;
    drop.alive = false;
    this.award(18, "Merge", x, y, true);
    this.burst(x, y, keep.color, 14);
    this.trauma = Math.min(1, this.trauma + 0.4);
    this.hitstop = Math.min(0.08, Math.max(this.hitstop, 0.05));
    this.noteSfx("merge");
  }

  private swallow(hole: Body, prey: Body) {
    if (!prey.alive || prey.fixed && prey.absorb) return;
    prey.alive = false;
    hole.mass += prey.mass * 0.35;
    this.award(20 + Math.round(prey.mass), "Swallowed", hole.x, hole.y, true);
    this.burst(prey.x, prey.y, prey.color, 16);
    this.trauma = Math.min(1, this.trauma + 0.5);
    this.hitstop = Math.max(this.hitstop, 0.06);
    this.noteSfx("swallow");
  }

  private scan(dt: number) {
    this.ballet = Math.max(0, this.ballet - dt);
    let orbiting = 0;
    for (const b of this.bodies) {
      if (!b.alive || b.fixed) continue;
      let best: Body | null = null;
      let bestD = Infinity;
      let dom: Body | null = null;
      let domScore = 0;
      let domDist = 0;
      for (const o of this.bodies) {
        if (o === b || !o.alive) continue;
        const dx = o.x - b.x;
        const dy = o.y - b.y;
        const d = Math.hypot(dx, dy);
        if (o.mass > b.mass * 5) {
          const influence = 80 + o.radius * 3.2;
          if (d < influence && d < bestD) {
            best = o;
            bestD = d;
          }
        }
        if (o.mass > b.mass * 3) {
          const score = o.mass / (d * d + 80);
          if (score > domScore) {
            domScore = score;
            dom = o;
            domDist = d;
          }
        }
      }
      const speed = Math.hypot(b.vx, b.vy);
      if (best) {
        if (b.trackId !== best.id) {
          b.trackId = best.id;
          b.trackMin = bestD;
          b.trackVin = speed;
        } else if (bestD < b.trackMin) b.trackMin = bestD;
      } else if (b.trackId !== -1) {
        if (b.trackMin < 150 && speed > b.trackVin * 1.16 && b.trackVin > 28 && b.age > 0.45) {
          const gain = speed - b.trackVin;
          this.award(Math.round(16 + gain * 0.1), "Slingshot", b.x, b.y, true);
          this.noteSfx("sling");
          this.trauma = Math.min(1, this.trauma + 0.22);
        }
        b.trackId = -1;
      }
      if (dom && domDist > dom.radius * 0.8 && domDist < CONTAIN_R + 40) {
        const dx = b.x - dom.x;
        const dy = b.y - dom.y;
        const rvx = b.vx - dom.vx;
        const rvy = b.vy - dom.vy;
        const radial = (rvx * dx + rvy * dy) / Math.max(1, domDist);
        const sp = Math.hypot(rvx, rvy);
        if (sp > 18 && Math.abs(radial) < sp * 0.48) {
          b.orbitT += dt;
          orbiting++;
          if (b.orbitT >= 5) {
            b.orbitT = 0;
            this.award(4, "Orbit", b.x, b.y, false);
          }
        } else b.orbitT = Math.max(0, b.orbitT - dt * 2);
      } else b.orbitT = Math.max(0, b.orbitT - dt * 2);
    }
    if (orbiting >= 4 && this.ballet <= 0) {
      this.award(24, "Ballet", 0, -20, true);
      this.noteSfx("sling");
      this.ballet = 10;
    }
  }

  private commitFling() {
    if (!this.drag) return;
    const { x, y, vx, vy } = this.drag;
    this.drag = null;
    if (this.bodies.length >= MAX_BODIES) {
      this.pushLog("The glass is crowded");
      this.poke();
      return;
    }
    const b = this.make(this.presetId, x, y, vx, vy);
    for (let n = 0; n < 8; n++) {
      let hit = false;
      for (const o of this.bodies) {
        if (!o.alive) continue;
        if (Math.hypot(o.x - b.x, o.y - b.y) < o.radius + b.radius * 0.85) {
          const ang = Math.atan2(b.y - o.y, b.x - o.x) || n;
          b.x += Math.cos(ang) * 6;
          b.y += Math.sin(ang) * 6;
          hit = true;
        }
      }
      if (!hit) break;
    }
    this.bodies.push(b);
    this.launches++;
    this.computeAccels();
    this.award(2, "Launch", x, y, false);
    this.noteSfx("fling");
  }

  private clickDeck(x: number, y: number) {
    if (this.holding) {
      this.tryPlace(x, y);
      return;
    }
    if (Math.hypot(x - WINDOW_SPOT.x, y - WINDOW_SPOT.y) < NEAR) {
      this.setMode("window");
      return;
    }
    if (Math.hypot(x - STORE_SPOT.x, y - STORE_SPOT.y) < NEAR) {
      this.openStore();
      return;
    }
    const hit = [...this.placed].reverse().find((p) => Math.hypot(p.x - x, p.y - y) < 36);
    if (!hit) return;
    this.placed = this.placed.filter((p) => p.uid !== hit.uid);
    this.inventory.push({ uid: hit.uid, prop: hit.prop });
    this.holding = hit.uid;
    this.noteSfx("place");
    this.pushLog("Picked up");
    this.poke();
  }

  private tryPlace(x: number, y: number) {
    const item = this.inventory.find((i) => i.uid === this.holding);
    if (!item) return;
    if (!this.placeOk(x, y)) {
      this.pushLog(insideDeck(x, y) ? "Too close" : "Stay inside the hull");
      this.poke();
      return;
    }
    this.placed.push({ uid: item.uid, prop: item.prop, x, y, rot: this.holdRot });
    this.inventory = this.inventory.filter((i) => i.uid !== item.uid);
    this.holding = this.inventory[0]?.uid ?? null;
    this.noteSfx("place");
    this.pushLog("Placed on the deck");
    this.poke();
  }

  private placeOk(x: number, y: number) {
    if (!insideDeck(x, y)) return false;
    if (Math.hypot(x - this.px, y - this.py) < 34) return false;
    return !this.placed.some((p) => Math.hypot(p.x - x, p.y - y) < 40);
  }

  private spawnSystem() {
    const star = this.make("star", 0, 0, 0, 0);
    this.bodies.push(star);
    this.bodies.push(this.orbit("earth", 128, 0.45, star.mass));
    this.bodies.push(this.orbit("moon", 214, 2.35, star.mass));
    this.camX = 0;
    this.camY = 0;
  }

  private orbit(id: string, r: number, angle: number, mass: number) {
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    const v = circularSpeed(mass, r);
    return this.make(id, x, y, -Math.sin(angle) * v, Math.cos(angle) * v);
  }

  private make(id: string, x: number, y: number, vx: number, vy: number): Body {
    const p = presetById(id);
    const count = this.bodies.filter((b) => b.preset === id && b.alive).length;
    return {
      id: this.nextId++,
      preset: p.id,
      category: p.category,
      name: count ? `${p.name} ${count + 1}` : p.name,
      x,
      y,
      vx,
      vy,
      mass: p.mass,
      radius: p.radius,
      fixed: p.fixed,
      absorb: p.absorb,
      restitution: p.restitution,
      merge: p.merge,
      color: p.color,
      color2: p.color2,
      spin: Math.random() * Math.PI * 2,
      spinV: (Math.random() - 0.5) * 0.5,
      trail: new Float32Array(TRAIL * 2),
      trailN: 0,
      trailH: 0,
      alive: true,
      flash: 0,
      trackId: -1,
      trackMin: 1e9,
      trackVin: 0,
      orbitT: 0,
      age: 0,
      ax: 0,
      ay: 0,
    };
  }

  private award(n: number, label: string, x: number, y: number, big: boolean) {
    this.points += n;
    this.floaters.push({
      x,
      y,
      text: big ? `${label} +${n}` : `+${n}`,
      life: 1.15,
      max: 1.15,
    });
    if (big) this.pushLog(`${label} +${n}`);
    this.pendingPoke = true;
  }

  private burst(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 24 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.3 + Math.random() * 0.4,
        max: 0.7,
        color,
        size: 1.4 + Math.random() * 2.1,
      });
    }
    if (this.particles.length > 300) this.particles.splice(0, this.particles.length - 300);
  }

  private noteSfx(kind: Sfx) {
    if (!this.queueSfx || SFX_RANK[kind] >= SFX_RANK[this.queueSfx]) this.queueSfx = kind;
  }

  private pushLog(s: string) {
    this.log.unshift(s);
    if (this.log.length > 5) this.log.length = 5;
  }

  private rollStock() {
    const bag = [...PROPS];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    this.stock = bag.slice(0, 6).map((p) => ({
      prop: p.id,
      price: Math.max(20, Math.round(p.cost * (0.86 + Math.random() * 0.32))),
      sold: false,
    }));
  }

  private mint() {
    return `k${this.seq++}`;
  }

  private poke(save = true) {
    this.snap = this.build();
    for (const fn of this.listeners) fn();
    if (save) this.scheduleSave();
  }

  private scheduleSave() {
    if (typeof window === "undefined") return;
    if (this.saveTimer) return;
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = 0;
      this.persist();
    }, 400);
  }

  private build(): Snapshot {
    return {
      started: this.started,
      mode: this.mode,
      points: this.points,
      presetId: this.presetId,
      timeScale: this.timeScale,
      trails: this.trails,
      contain: this.contain,
      shake: this.shake,
      muted: this.muted,
      paused: this.paused,
      pan: this.pan,
      bodies: this.bodies.length,
      launches: this.launches,
      log: this.log.slice(),
      inventory: this.inventory.map((i) => ({ uid: i.uid, prop: i.prop })),
      holding: this.holding,
      holdRot: this.holdRot,
      stock: this.stock.map((s) => ({ prop: s.prop, price: s.price, sold: s.sold })),
      storeOpen: this.storeOpen,
      near: this.near,
      room: this.room,
    };
  }

  private load() {
    if (typeof localStorage === "undefined") return;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as SaveData;
      if (!data || data.version !== 1) return;
      this.points = Math.max(0, Number(data.points) || 0);
      this.inventory = Array.isArray(data.inventory)
        ? data.inventory.filter((i) => i && propById(i.prop))
        : [];
      this.placed = Array.isArray(data.placed)
        ? data.placed.filter((p) => p && propById(p.prop) && insideDeck(p.x, p.y))
        : [];
      this.stock = Array.isArray(data.stock)
        ? data.stock.filter((s) => s && propById(s.prop)).slice(0, 6)
        : [];
      if (typeof data.timeScale === "number") this.timeScale = Math.min(4, Math.max(0.25, data.timeScale));
      if (typeof data.trails === "boolean") this.trails = data.trails;
      if (typeof data.contain === "boolean") this.contain = data.contain;
      if (typeof data.shake === "boolean") this.shake = data.shake;
      if (typeof data.muted === "boolean") this.muted = data.muted;
      for (const i of [...this.inventory, ...this.placed]) this.bump(i.uid);
    } catch {
      /* ignore broken saves */
    }
  }

  private bump(uid: string) {
    const n = Number(String(uid).slice(1));
    if (Number.isFinite(n) && n >= this.seq) this.seq = n + 1;
  }

  private persist() {
    if (typeof localStorage === "undefined") return;
    const data: SaveData = {
      version: 1,
      points: this.points,
      inventory: this.inventory,
      placed: this.placed,
      stock: this.stock,
      timeScale: this.timeScale,
      trails: this.trails,
      contain: this.contain,
      shake: this.shake,
      muted: this.muted,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      /* private mode */
    }
  }

  private installProbe() {
    if (typeof window === "undefined") return;
    const w = this;
    window.__controlsTest = {
      getYaw: () => w.facing,
      getSpeed: () => Math.hypot(w.pvx, w.pvy),
      setKeys: (codes: string[]) => {
        w.qaOverride = true;
        w.qaKeys = new Set(codes);
        w.started = true;
        w.storeOpen = false;
        if (codes.length) w.mode = "deck";
        w.poke(false);
      },
      setSteer: (v: number) => {
        w.qaSteer = v;
      },
    };
    window.__kepler = {
      points: () => w.points,
      bodies: () => w.bodies.length,
      mode: () => w.mode,
      inventory: () => w.inventory.length,
      placed: () => w.placed.length,
      player: () => ({ x: w.px, y: w.py }),
      fling: (preset, x, y, vx, vy) => w.debugFling(preset, x, y, vx, vy),
    };
  }

  private getSpeed() {
    return Math.hypot(this.pvx, this.pvy);
  }
}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      setKeys?: (codes: string[]) => void;
      setSteer?: (v: number) => void;
    };
    __kepler?: {
      points: () => number;
      bodies: () => number;
      mode: () => string;
      inventory: () => number;
      placed: () => number;
      player: () => { x: number; y: number };
      fling: (preset: string, x: number, y: number, vx: number, vy: number) => void;
    };
  }
}
