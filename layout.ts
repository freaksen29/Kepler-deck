export interface Room {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  floor: string;
}

/** Legal center-points for the officer. Overlaps are the doorways. */
export const ROOMS: Room[] = [
  { id: "obs", name: "Observation", x: 300, y: 40, w: 1000, h: 320, floor: "#101826" },
  { id: "spine", name: "Spine", x: 680, y: 300, w: 240, h: 220, floor: "#0e141e" },
  { id: "lounge", name: "Lounge", x: 40, y: 420, w: 780, h: 400, floor: "#141c28" },
  { id: "quarters", name: "Quarters", x: 820, y: 420, w: 640, h: 300, floor: "#141820" },
  { id: "galley", name: "Galley", x: 820, y: 660, w: 640, h: 320, floor: "#1a1612" },
  { id: "store", name: "Commissary", x: 40, y: 760, w: 780, h: 260, floor: "#1a1610" },
];

export const DECK_W = 1600;
export const DECK_H = 1080;
export const PLAYER_START = { x: 800, y: 200 };
export const WINDOW_SPOT = { x: 800, y: 118 };
export const STORE_SPOT = { x: 280, y: 870 };
export const NEAR = 92;

export function roomAt(x: number, y: number): Room | null {
  let best: Room | null = null;
  let area = Infinity;
  for (const r of ROOMS) {
    if (x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h) {
      const a = r.w * r.h;
      if (a < area) {
        area = a;
        best = r;
      }
    }
  }
  return best;
}

export function insideDeck(x: number, y: number) {
  return roomAt(x, y) !== null;
}
