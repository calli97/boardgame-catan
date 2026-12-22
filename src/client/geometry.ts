// Pasa de las coordenadas enteras de la isla a las del dibujo.
import { shapeOf, type Size } from "../logic/board.ts";

/** Lado del hexágono en el dibujo. */
export const SIDE = 60;
const U = (SIDE * Math.sqrt(3)) / 2;
const V = SIDE / 2;
/** Mar alrededor de la isla: entran los puertos. */
const SEA = 74;
export type Point = [number, number];

export const HEX_PATH = `M${[[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]].map(([x, y]) => `${(x! * U).toFixed(1)} ${(y! * V).toFixed(1)}`).join(" L")} Z`;

export interface Layout {
  width: number;
  height: number;
  hex: (i: number) => Point;
  corner: (i: number) => Point;
  /** Centro y ángulo del borde, en grados. */
  edge: (i: number) => { at: Point; angle: number };
  /** Dónde amarra el barco de un puerto. */
  dock: (edge: number) => Point;
  /** Orden en que caen los terrenos: en espiral, de afuera hacia adentro. */
  spiral: number[];
}

function layout(size: Size): Layout {
  const { hexes, corners, edges } = shapeOf(size);
  const w = Math.max(...corners.map((c) => c.x)) * U;
  const h = Math.max(...corners.map((c) => c.y)) * V;
  const point = (c: { x: number; y: number }): Point => [SEA + c.x * U, SEA + c.y * V];
  const hex = (i: number) => point(hexes[i]!);
  const corner = (i: number) => point(corners[i]!);
  const edge = (i: number) => {
    const [[ax, ay], [bx, by]] = [corner(edges[i]!.a), corner(edges[i]!.b)];
    // De izquierda a derecha: así la pieza nunca queda patas para arriba.
    const turn = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    return { at: [(ax + bx) / 2, (ay + by) / 2] as Point, angle: Math.abs(turn) > 91 ? turn + 180 : turn };
  };
  const dock = (i: number): Point => {
    const [x, y] = edge(i).at;
    const [cx, cy] = hex(edges[i]!.hexes[0]!);
    const far = Math.hypot(x - cx, y - cy);
    return [x + ((x - cx) / far) * 45, y + ((y - cy) / far) * 45];
  };
  const [mx, my] = [SEA + w / 2, SEA + h / 2];
  const ring = (i: number): number => {
    let [level, seen] = [0, [i]];
    while (!seen.some((x) => hexes[x]!.around.length < 6)) {
      level++;
      seen = seen.flatMap((x) => hexes[x]!.around);
    }
    return level;
  };
  const spin = (i: number) => {
    const [x, y] = hex(i);
    return (Math.atan2(x - mx, my - y) + 2 * Math.PI) % (2 * Math.PI);
  };
  const spiral = hexes.map((_, i) => i).sort((a, b) => ring(a) - ring(b) || spin(a) - spin(b));
  return { width: w + 2 * SEA, height: h + 2 * SEA, hex, corner, edge, dock, spiral };
}

const LAYOUTS: Record<Size, Layout> = { chica: layout("chica"), grande: layout("grande") };
export const layoutOf = (size: Size): Layout => LAYOUTS[size];

/** Reparte de 0 a 1 sin azar: siempre igual. */
export const scatter = (i: number, k = 0.618): number => (i * k) % 1;
