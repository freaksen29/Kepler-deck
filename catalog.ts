export type Category = "world" | "crew" | "critter" | "hazard";

export interface Preset {
  id: string;
  name: string;
  category: Category;
  mass: number;
  radius: number;
  fixed: boolean;
  absorb: boolean;
  restitution: number;
  merge: boolean;
  color: string;
  color2: string;
  tag: string;
}

export interface PropDef {
  id: string;
  name: string;
  cost: number;
  blurb: string;
}

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: "world", label: "Worlds" },
  { id: "crew", label: "Crew" },
  { id: "critter", label: "Critters" },
  { id: "hazard", label: "Hazards" },
];

export const PRESETS: Preset[] = [
  { id: "pebble", name: "Pebble", category: "world", mass: 0.7, radius: 9, fixed: false, absorb: false, restitution: 0.55, merge: true, color: "#8d8478", color2: "#4e4942", tag: "" },
  { id: "moon", name: "Moon", category: "world", mass: 2.4, radius: 16, fixed: false, absorb: false, restitution: 0.42, merge: true, color: "#c8c2b6", color2: "#7d786e", tag: "" },
  { id: "earth", name: "Earth", category: "world", mass: 8, radius: 30, fixed: false, absorb: false, restitution: 0.34, merge: true, color: "#2d6eae", color2: "#3c8c52", tag: "" },
  { id: "ice", name: "Ice", category: "world", mass: 5.5, radius: 26, fixed: false, absorb: false, restitution: 0.5, merge: true, color: "#d7eaf2", color2: "#7eafc4", tag: "" },
  { id: "giant", name: "Giant", category: "world", mass: 32, radius: 50, fixed: false, absorb: false, restitution: 0.28, merge: true, color: "#d08932", color2: "#f3d7ad", tag: "" },
  { id: "star", name: "Star", category: "world", mass: 500, radius: 34, fixed: true, absorb: false, restitution: 0.2, merge: false, color: "#ffe6ad", color2: "#e7a23a", tag: "anchored" },
  { id: "rogue", name: "Rogue", category: "world", mass: 110, radius: 26, fixed: false, absorb: false, restitution: 0.22, merge: true, color: "#d5e4ff", color2: "#6f9bff", tag: "free" },
  { id: "astronaut", name: "Astronaut", category: "crew", mass: 0.36, radius: 13, fixed: false, absorb: false, restitution: 0.84, merge: false, color: "#e7e2d6", color2: "#e7a23a", tag: "" },
  { id: "pilot", name: "Pilot", category: "crew", mass: 0.33, radius: 13, fixed: false, absorb: false, restitution: 0.84, merge: false, color: "#2a4f78", color2: "#b7dcff", tag: "" },
  { id: "scientist", name: "Scientist", category: "crew", mass: 0.3, radius: 12, fixed: false, absorb: false, restitution: 0.86, merge: false, color: "#2d6848", color2: "#d9ffe6", tag: "" },
  { id: "captain", name: "Captain", category: "crew", mass: 0.48, radius: 14, fixed: false, absorb: false, restitution: 0.8, merge: false, color: "#8c3a32", color2: "#f0d48a", tag: "" },
  { id: "cat", name: "Cat", category: "critter", mass: 0.18, radius: 12, fixed: false, absorb: false, restitution: 0.92, merge: false, color: "#e08a3a", color2: "#fff3e4", tag: "" },
  { id: "dog", name: "Dog", category: "critter", mass: 0.3, radius: 13, fixed: false, absorb: false, restitution: 0.86, merge: false, color: "#a56a38", color2: "#f0d2ae", tag: "" },
  { id: "hen", name: "Hen", category: "critter", mass: 0.12, radius: 11, fixed: false, absorb: false, restitution: 0.9, merge: false, color: "#f6f3ec", color2: "#e23a2c", tag: "" },
  { id: "cow", name: "Cow", category: "critter", mass: 1.15, radius: 18, fixed: false, absorb: false, restitution: 0.68, merge: false, color: "#f7f4ee", color2: "#242220", tag: "" },
  { id: "rabbit", name: "Rabbit", category: "critter", mass: 0.15, radius: 12, fixed: false, absorb: false, restitution: 0.93, merge: false, color: "#ddd6ce", color2: "#f0b4c4", tag: "" },
  { id: "penguin", name: "Penguin", category: "critter", mass: 0.28, radius: 13, fixed: false, absorb: false, restitution: 0.76, merge: false, color: "#1a1c20", color2: "#f4f1ea", tag: "" },
  { id: "goat", name: "Goat", category: "critter", mass: 0.52, radius: 14, fixed: false, absorb: false, restitution: 0.8, merge: false, color: "#c4a56e", color2: "#6a4c2c", tag: "" },
  { id: "fish", name: "Fish", category: "critter", mass: 0.1, radius: 11, fixed: false, absorb: false, restitution: 0.88, merge: false, color: "#f08a28", color2: "#fffaf2", tag: "" },
  { id: "whale", name: "Whale", category: "critter", mass: 2.6, radius: 22, fixed: false, absorb: false, restitution: 0.6, merge: false, color: "#3a5a76", color2: "#d5e4ec", tag: "" },
  { id: "asteroid", name: "Asteroid", category: "hazard", mass: 70, radius: 22, fixed: true, absorb: false, restitution: 0.46, merge: false, color: "#6d665c", color2: "#3a3632", tag: "anchored" },
  { id: "hole", name: "Hole", category: "hazard", mass: 980, radius: 18, fixed: true, absorb: true, restitution: 0, merge: false, color: "#05060a", color2: "#e7a23a", tag: "swallows" },
  { id: "bumper", name: "Bumper", category: "hazard", mass: 0.5, radius: 15, fixed: true, absorb: false, restitution: 1.02, merge: false, color: "#e7a23a", color2: "#1a1206", tag: "bounces" },
];

export const PROPS: PropDef[] = [
  { id: "chair", name: "Captain's chair", cost: 40, blurb: "Bolted leather, one scuff already." },
  { id: "scope", name: "Brass telescope", cost: 90, blurb: "For watching what you just threw." },
  { id: "bonsai", name: "Bonsai", cost: 55, blurb: "A tree that signed the waiver." },
  { id: "lava", name: "Lava lamp", cost: 50, blurb: "Slow blobs. No gravity required." },
  { id: "rug", name: "Deck rug", cost: 35, blurb: "Hides the weld marks." },
  { id: "books", name: "Chart shelf", cost: 70, blurb: "Orbits, annotated in pencil." },
  { id: "tank", name: "Fish tank", cost: 120, blurb: "The fish stay. You flung the other one." },
  { id: "bean", name: "Beanbag", cost: 45, blurb: "Off-watch seating." },
  { id: "globe", name: "Pocket globe", cost: 60, blurb: "A world you are not allowed to fling." },
  { id: "juke", name: "Jukebox", cost: 160, blurb: "Plays the hum of the hull." },
  { id: "espresso", name: "Espresso rig", cost: 80, blurb: "Watch-officer fuel." },
  { id: "disco", name: "Disco stand", cost: 100, blurb: "A small ball. A large opinion." },
  { id: "piano", name: "Upright piano", cost: 210, blurb: "Stays in tune if nobody orbits it." },
  { id: "cattree", name: "Cat tree", cost: 75, blurb: "For the cat, if it comes back." },
  { id: "arcade", name: "Arcade cabinet", cost: 180, blurb: "High score is still zero." },
  { id: "wheel", name: "Ship wheel", cost: 85, blurb: "Decorative. The helm is elsewhere." },
  { id: "cactus", name: "Neon cactus", cost: 30, blurb: "Does not need water. Needs a socket." },
  { id: "trophy", name: "Slingshot cup", cost: 65, blurb: "Awarded for showing off." },
  { id: "rocket", name: "Model rocket", cost: 95, blurb: "Scale 1:400. Dreams 1:1." },
  { id: "drums", name: "Drum kit", cost: 145, blurb: "The neighbors are vacuum." },
];

export function presetById(id: string) {
  return PRESETS.find((p) => p.id === id) ?? PRESETS[2];
}

export function propById(id: string) {
  return PROPS.find((p) => p.id === id) ?? null;
}
