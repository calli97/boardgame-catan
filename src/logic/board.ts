// La isla: hexágonos, cruces (donde van los pueblos) y bordes (donde van los
// caminos). La forma depende solo de cuántos juegan, así que se calcula una vez
// y la usan igual las reglas y el dibujo.
import type { Random } from "@boardgames/logic";

export type Resource = "madera" | "ladrillo" | "lana" | "trigo" | "piedra";
export const RESOURCES: readonly Resource[] = ["madera", "ladrillo", "lana", "trigo", "piedra"];
export type Land = "bosque" | "cantera" | "pradera" | "trigal" | "sierra" | "desierto";
/** Lo que da cada terreno. El desierto no da nada. */
export const YIELDS: Readonly<Record<Land, Resource | null>> = {
  bosque: "madera", cantera: "ladrillo", pradera: "lana", trigal: "trigo", sierra: "piedra", desierto: null,
};

/** Isla chica (3 o 4 jugadores) o grande (5 o 6). */
export type Size = "chica" | "grande";
export interface Tile {
  land: Land;
  /** null en el desierto. */
  number: number | null;
}
/** Un puerto cambia 2 por 1 de lo suyo, o 3 por 1 de cualquier cosa. */
export interface Harbor {
  edge: number;
  kind: Resource | "todo";
}

/** Las coordenadas son enteras: x en medios anchos de hexágono, y en medios lados. */
export interface Hex { x: number; y: number; corners: number[]; edges: number[]; around: number[] }
export interface Corner { x: number; y: number; hexes: number[]; edges: number[]; near: number[] }
export interface Edge { a: number; b: number; hexes: number[] }
export interface Shape {
  hexes: Hex[];
  corners: Corner[];
  edges: Edge[];
  /** Bordes que dan al mar, en ronda. */
  coast: number[];
}

const ROWS: Record<Size, number[]> = { chica: [3, 4, 5, 4, 3], grande: [3, 4, 5, 6, 5, 4, 3] };
const CORNERS = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]] as const;

function build(rows: number[]): Shape {
  const hexes: Hex[] = [];
  const corners: Corner[] = [];
  const edges: Edge[] = [];
  const cornerAt: Record<string, number> = {};
  const edgeAt: Record<string, number> = {};
  const widest = Math.max.apply(null, rows);
  rows.forEach((n, row) => {
    for (let c = 0; c < n; c++) {
      const h = hexes.length;
      const [x, y] = [2 * c + widest - n + 1, 3 * row + 2];
      const mine = CORNERS.map(([dx, dy]) => {
        const k = x + dx + "," + (y + dy);
        if (cornerAt[k] === undefined) {
          cornerAt[k] = corners.length;
          corners.push({ x: x + dx, y: y + dy, hexes: [], edges: [], near: [] });
        }
        corners[cornerAt[k]!]!.hexes.push(h);
        return cornerAt[k]!;
      });
      const sides = mine.map((a, i) => {
        const b = mine[(i + 1) % 6]!;
        const k = Math.min(a, b) + "," + Math.max(a, b);
        if (edgeAt[k] === undefined) {
          const e = (edgeAt[k] = edges.length);
          edges.push({ a, b, hexes: [] });
          corners[a]!.edges.push(e);
          corners[b]!.edges.push(e);
          corners[a]!.near.push(b);
          corners[b]!.near.push(a);
        }
        edges[edgeAt[k]!]!.hexes.push(h);
        return edgeAt[k]!;
      });
      hexes.push({ x, y, corners: mine, edges: sides, around: [] });
    }
  });
  for (const e of edges)
    if (e.hexes.length === 2) {
      hexes[e.hexes[0]!]!.around.push(e.hexes[1]!);
      hexes[e.hexes[1]!]!.around.push(e.hexes[0]!);
    }
  const sea = (e: number) => edges[e]!.hexes.length === 1;
  const coast = [edges.findIndex((_, i) => sea(i))];
  let at = edges[coast[0]!]!.b;
  for (;;) {
    const next = corners[at]!.edges.filter((e) => sea(e) && e !== coast[coast.length - 1])[0]!;
    if (next === coast[0]) break;
    coast.push(next);
    at = edges[next]!.a === at ? edges[next]!.b : edges[next]!.a;
  }
  return { hexes, corners, edges, coast };
}

const SHAPES: Record<Size, Shape> = { chica: build(ROWS.chica), grande: build(ROWS.grande) };
export const shapeOf = (size: Size): Shape => SHAPES[size];
export const sizeFor = (players: number): Size => (players > 4 ? "grande" : "chica");

/** Las piezas de cada isla. */
export interface Supply {
  lands: Record<Land, number>;
  /** Cuántas fichas hay de cada número. */
  numbers: Record<number, number>;
  /** Puertos de 3 por 1, y los de cada recurso. */
  harbors: Record<Harbor["kind"], number>;
  /** Cartas de cada recurso en el banco. */
  bank: number;
  cards: Record<CardKind, number>;
}
export type CardKind = "guardia" | "cuadrilla" | "cosecha" | "bando" | "monumento";
export const SUPPLY: Readonly<Record<Size, Supply>> = {
  chica: {
    lands: { bosque: 4, cantera: 3, pradera: 4, trigal: 4, sierra: 3, desierto: 1 },
    numbers: { 2: 1, 3: 2, 4: 2, 5: 2, 6: 2, 8: 2, 9: 2, 10: 2, 11: 2, 12: 1 },
    harbors: { todo: 4, madera: 1, ladrillo: 1, lana: 1, trigo: 1, piedra: 1 },
    bank: 19,
    cards: { guardia: 14, cuadrilla: 2, cosecha: 2, bando: 2, monumento: 5 },
  },
  grande: {
    lands: { bosque: 6, cantera: 5, pradera: 6, trigal: 6, sierra: 5, desierto: 2 },
    numbers: { 2: 2, 3: 3, 4: 3, 5: 3, 6: 3, 8: 3, 9: 3, 10: 3, 11: 3, 12: 2 },
    harbors: { todo: 5, madera: 1, ladrillo: 1, lana: 2, trigo: 1, piedra: 1 },
    bank: 24,
    cards: { guardia: 20, cuadrilla: 3, cosecha: 3, bando: 3, monumento: 5 },
  },
};

/** {a: 2, b: 1} -> [a, a, b] */
export function spread<K extends string>(counts: Readonly<Record<K, number>>): K[] {
  const out: K[] = [];
  for (const k of Object.keys(counts) as K[]) for (let i = 0; i < counts[k]; i++) out.push(k);
  return out;
}

export const isHot = (n: number | null): boolean => n === 6 || n === 8;
/** De cuántas formas sale ese número con dos dados: los puntitos de la ficha. */
export const pips = (n: number | null): number => (n === null ? 0 : 6 - Math.abs(7 - n));

/** Dónde van los puertos: repartidos parejo por la costa. */
export function harborEdges(size: Size): number[] {
  const { coast } = shapeOf(size);
  const n = spread(SUPPLY[size].harbors).length;
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(coast[Math.round((i * coast.length) / n)]!);
  return out;
}

export interface Island {
  tiles: Tile[];
  harbors: Harbor[];
}

/** Una isla al azar, sin dos números rojos (6 y 8) pegados. */
export function randomIsland(size: Size, random: Pick<Random, "shuffle">): Island {
  const { hexes } = shapeOf(size);
  const lands = random.shuffle(spread(SUPPLY[size].lands));
  const all = spread(SUPPLY[size].numbers as Record<string, number>).map(Number);
  const fertile = lands.map((_, i) => i).filter((i) => lands[i] !== "desierto");
  // Primero los rojos, salteando a los vecinos; si no entran todos, se baraja de nuevo.
  const hot = all.filter(isHot);
  let spots: number[] = [];
  while (spots.length < hot.length) {
    spots = [];
    for (const h of random.shuffle(fertile)) if (spots.length < hot.length && !hexes[h]!.around.some((x) => spots.indexOf(x) >= 0)) spots.push(h);
  }
  const number: Record<number, number> = {};
  random.shuffle(hot).forEach((n, i) => (number[spots[i]!] = n));
  const rest = fertile.filter((h) => spots.indexOf(h) < 0);
  random.shuffle(all.filter((n) => !isHot(n))).forEach((n, i) => (number[rest[i]!] = n));
  const kinds = random.shuffle(spread(SUPPLY[size].harbors));
  return {
    tiles: lands.map((land, i) => ({ land, number: number[i] === undefined ? null : number[i]! })),
    harbors: harborEdges(size).map((edge, i) => ({ edge, kind: kinds[i]! })),
  };
}

/** Los armados fijos: parejos, con el desierto adentro y sin terrenos iguales pegados. */
const FIXED: Record<Size, { tiles: string; harbors: string }> = {
  chica: {
    tiles: "bosque:8 cantera:4 pradera:10 trigal:9 desierto sierra:9 bosque:3 pradera:11 bosque:4 cantera:10 pradera:5 trigal:6 trigal:2 pradera:5 sierra:12 trigal:3 sierra:6 cantera:11 bosque:8",
    harbors: "trigo todo ladrillo piedra todo madera todo todo lana",
  },
  grande: {
    tiles: "bosque:8 cantera:11 sierra:10 trigal:4 cantera:10 trigal:5 pradera:5 sierra:6 pradera:2 bosque:3 desierto cantera:8 pradera:11 trigal:10 trigal:6 pradera:9 trigal:11 pradera:3 bosque:6 cantera:12 desierto bosque:8 sierra:9 sierra:4 pradera:5 bosque:9 trigal:3 bosque:2 sierra:12 cantera:4",
    harbors: "lana todo madera todo todo todo lana todo piedra ladrillo trigo",
  },
};

export function fixedIsland(size: Size): Island {
  const kinds = FIXED[size].harbors.split(" ") as Harbor["kind"][];
  return {
    tiles: FIXED[size].tiles.split(" ").map((t) => {
      const [land, n] = t.split(":");
      return { land: land as Land, number: n ? Number(n) : null };
    }),
    harbors: harborEdges(size).map((edge, i) => ({ edge, kind: kinds[i]! })),
  };
}
