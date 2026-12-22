// El estado de la partida y lo que se puede calcular mirando la mesa. Todo lo
// de `Table` es público: la UI usa estas mismas funciones con su vista.
import type { PlayerID } from "@boardgames/logic";
import { RESOURCES, shapeOf, type CardKind, type Harbor, type Resource, type Size, type Tile } from "./board.ts";

export const COLORS: readonly string[] = ["rojo", "azul", "blanco", "naranja", "violeta", "negro"];
/** Puntos para ganar. */
export const GOAL = 10;
/** Con más cartas que estas, un 7 hace perder la mitad. */
export const SAFE_HAND = 7;
export const MIN_ROUTE = 5;
export const MIN_GUARDS = 3;
/** Piezas de cada jugador. */
export const PIECES = { camino: 15, pueblo: 5, ciudad: 4 } as const;
export type Piece = keyof typeof PIECES;

export type Cards = Record<Resource, number>;
export const noCards = (): Cards => ({ madera: 0, ladrillo: 0, lana: 0, trigo: 0, piedra: 0 });
export const cardsOf = (some: Partial<Cards>): Cards => ({ ...noCards(), ...some });
export const COSTS: Readonly<Record<Piece | "carta", Cards>> = {
  camino: cardsOf({ madera: 1, ladrillo: 1 }),
  pueblo: cardsOf({ madera: 1, ladrillo: 1, lana: 1, trigo: 1 }),
  ciudad: cardsOf({ trigo: 2, piedra: 3 }),
  carta: cardsOf({ lana: 1, trigo: 1, piedra: 1 }),
};
export const countCards = (c: Cards): number => RESOURCES.reduce((n, r) => n + c[r], 0);
export const covers = (hand: Cards, cost: Cards): boolean => RESOURCES.every((r) => hand[r] >= cost[r]);

export type Phase =
  | "armar" // la isla todavía está en la caja
  | "sorteo" // tiran todos para ver quién empieza
  | "fundar" // los dos primeros pueblos, con su camino
  | "tirar" // empieza el turno
  | "descartar" // salió 7: los que tienen de más devuelven la mitad
  | "bandido" // hay que mover al bandido
  | "robar" // y sacarle una carta a un vecino
  | "jugar" // comerciar, construir y usar cartas, en cualquier orden
  | "caminos" // caminos gratis de la cuadrilla
  | "fin";

export interface Town { player: PlayerID; city: boolean }
/** El que tiene el turno ofrece; los demás contestan y él elige con quién cierra. */
export interface Offer { give: Cards; want: Cards; answers: Record<PlayerID, boolean> }
export type Prize = "ruta" | "guardia";

/** Lo que pasó en la última jugada, en orden. La UI lo anima. */
export type GameEvent =
  | { type: "armado" }
  /** Tirada para ver quién empieza. `by`: quién tiró, si no fue el dueño. */
  | { type: "sorteo"; player: PlayerID; by: PlayerID; dice: [number, number] }
  | { type: "desempate"; players: PlayerID[] }
  | { type: "empieza"; player: PlayerID }
  | { type: "construir"; player: PlayerID; piece: Piece; at: number; free: boolean }
  | { type: "dados"; player: PlayerID; dice: [number, number] }
  /** `gains`: de qué terreno a qué cruce van las cartas. `short`: recursos que no alcanzaron en el banco. */
  | { type: "cosecha"; gains: { hex: number; corner: number; player: PlayerID; resource: Resource; n: number }[]; short: Resource[] }
  | { type: "descarte"; player: PlayerID; by: PlayerID; cards: Cards }
  | { type: "bandido"; player: PlayerID; from: number; to: number }
  /** `resource` solo lo ven el que roba y el robado. `slot`: cuál de las cartas dadas vuelta eligió. */
  | { type: "robo"; player: PlayerID; from: PlayerID; slot: number; resource: Resource | null }
  /** `kind` solo lo ve quien la compró. */
  | { type: "compra"; player: PlayerID; kind: CardKind | null }
  | { type: "carta"; player: PlayerID; kind: CardKind; resource: Resource | null }
  /** Cartas que se llevó del banco (buen año) o de los demás (bando). */
  | { type: "recibe"; player: PlayerID; cards: Cards; from: Record<PlayerID, number> | null }
  | { type: "banco"; player: PlayerID; give: Resource; n: number; get: Resource }
  | { type: "oferta"; player: PlayerID }
  | { type: "respuesta"; player: PlayerID; accept: boolean }
  | { type: "trueque"; a: PlayerID; b: PlayerID; give: Cards; want: Cards }
  | { type: "premio"; prize: Prize; player: PlayerID | null; before: PlayerID | null };

/** Lo que está a la vista de todos. */
export interface Table {
  size: Size;
  order: PlayerID[];
  color: Record<PlayerID, string>;
  /** Vacías hasta que se arma la isla. */
  tiles: Tile[];
  harbors: Harbor[];
  phase: Phase;
  turn: PlayerID;
  starter: PlayerID;
  round: number;
  /** Turnos jugados: una carta no se usa en el turno en que se compró. */
  turns: number;
  /** Sorteo: lo que sacó cada uno y quiénes faltan tirar. */
  draw: { dice: Record<PlayerID, [number, number]>; waiting: PlayerID[] };
  /** Fundación: a quiénes les toca, en orden, y el pueblo que espera su camino. */
  founding: { queue: PlayerID[]; corner: number | null };
  /** Terreno donde está el bandido. */
  bandit: number;
  /** Por borde y por cruce. */
  roads: Record<number, PlayerID>;
  towns: Record<number, Town>;
  bank: Cards;
  /** Dados de este turno. */
  dice: [number, number] | null;
  /** Cuántas cartas tiene que devolver cada uno. */
  owed: Record<PlayerID, number>;
  /** A quiénes se les puede robar. */
  victims: PlayerID[];
  /** Adónde vuelve el turno después del bandido o de los caminos gratis. */
  resume: "tirar" | "jugar";
  freeRoads: number;
  /** Ya usó una carta de desarrollo en este turno. */
  played: boolean;
  offer: Offer | null;
  guards: Record<PlayerID, number>;
  /** Largo de la ruta más larga de cada uno. */
  routes: Record<PlayerID, number>;
  prizes: Record<Prize, PlayerID | null>;
  winner: PlayerID | null;
  events: GameEvent[];
  log: string[];
}

export interface DevCard { kind: CardKind; turn: number }
export interface State extends Table {
  hands: Record<PlayerID, Cards>;
  cards: Record<PlayerID, DevCard[]>;
  deck: CardKind[];
}
export interface View extends Table {
  handCount: Record<PlayerID, number>;
  cardCount: Record<PlayerID, number>;
  deckCount: number;
  /** Solo para quien mira. */
  me: { hand: Cards; cards: DevCard[] } | null;
  /** Monumentos de cada uno, al terminar la partida. */
  monuments: Record<PlayerID, number> | null;
}

/* ---------- La mesa ---------- */

export const piecesUsed = (t: Pick<Table, "roads" | "towns">, p: PlayerID): Record<Piece, number> => {
  const towns = Object.keys(t.towns).map((k) => t.towns[Number(k)]!).filter((x) => x.player === p);
  const cities = towns.filter((x) => x.city).length;
  return { camino: Object.keys(t.roads).filter((k) => t.roads[Number(k)] === p).length, pueblo: towns.length - cities, ciudad: cities };
};
export const piecesLeft = (t: Pick<Table, "roads" | "towns">, p: PlayerID): Record<Piece, number> => {
  const used = piecesUsed(t, p);
  return { camino: PIECES.camino - used.camino, pueblo: PIECES.pueblo - used.pueblo, ciudad: PIECES.ciudad - used.ciudad };
};

/** Puntos a la vista: sin los monumentos, que son secretos. */
export function publicPoints(t: Pick<Table, "roads" | "towns" | "prizes">, p: PlayerID): number {
  const used = piecesUsed(t, p);
  return used.pueblo + 2 * used.ciudad + (t.prizes.ruta === p ? 2 : 0) + (t.prizes.guardia === p ? 2 : 0);
}

/** Cruces libres que respetan la distancia: ningún vecino ocupado. */
export function openCorners(t: Pick<Table, "size" | "towns">): number[] {
  const { corners } = shapeOf(t.size);
  return corners.map((_, i) => i).filter((i) => !t.towns[i] && !corners[i]!.near.some((n) => t.towns[n]));
}

/** ¿El borde sale de algo de `p`? Un pueblo ajeno corta el paso. */
function connects(t: Pick<Table, "size" | "towns" | "roads">, p: PlayerID, edge: number): boolean {
  const { corners, edges } = shapeOf(t.size);
  return [edges[edge]!.a, edges[edge]!.b].some((c) => {
    const town = t.towns[c];
    return town ? town.player === p : corners[c]!.edges.some((e) => t.roads[e] === p);
  });
}

/** Dónde puede poner esa pieza, sin mirar si le alcanzan las cartas. */
export function spots(t: Table, p: PlayerID, piece: Piece): number[] {
  if (t.phase === "armar" || !t.tiles.length || piecesLeft(t, p)[piece] < 1) return [];
  const { corners, edges } = shapeOf(t.size);
  const founding = t.phase === "fundar";
  if (piece === "ciudad") return founding ? [] : Object.keys(t.towns).map(Number).filter((c) => t.towns[c]!.player === p && !t.towns[c]!.city);
  if (piece === "pueblo") {
    if (founding) return t.founding.corner === null ? openCorners(t) : [];
    return openCorners(t).filter((c) => corners[c]!.edges.some((e) => t.roads[e] === p));
  }
  if (founding) return t.founding.corner === null ? [] : corners[t.founding.corner]!.edges.filter((e) => t.roads[e] === undefined);
  return edges.map((_, i) => i).filter((e) => t.roads[e] === undefined && connects(t, p, e));
}

/** Cuántas cartas iguales le pide el banco por una, según sus puertos. */
export function rates(t: Pick<Table, "size" | "towns" | "harbors">, p: PlayerID): Cards {
  const { edges } = shapeOf(t.size);
  const mine = t.harbors.filter((h) => [edges[h.edge]!.a, edges[h.edge]!.b].some((c) => t.towns[c] && t.towns[c]!.player === p)).map((h) => h.kind);
  const out = noCards();
  for (const r of RESOURCES) out[r] = mine.indexOf(r) >= 0 ? 2 : mine.indexOf("todo") >= 0 ? 3 : 4;
  return out;
}

/** Quiénes tienen algo pegado a ese terreno. */
export function neighborsOf(t: Pick<Table, "size" | "towns" | "order">, hex: number): PlayerID[] {
  const here = shapeOf(t.size).hexes[hex]!.corners;
  return t.order.filter((p) => here.some((c) => t.towns[c] && t.towns[c]!.player === p));
}

/** El camino seguido más largo, sin repetir tramos. Un pueblo ajeno lo corta. */
export function longestRoute(t: Pick<Table, "size" | "roads" | "towns">, p: PlayerID): number {
  const { corners, edges } = shapeOf(t.size);
  const mine = Object.keys(t.roads).map(Number).filter((e) => t.roads[e] === p);
  const used: Record<number, boolean> = {};
  const walk = (c: number): number => {
    let best = 0;
    for (const e of corners[c]!.edges) {
      if (used[e] || t.roads[e] !== p) continue;
      used[e] = true;
      const to = edges[e]!.a === c ? edges[e]!.b : edges[e]!.a;
      const town = t.towns[to];
      best = Math.max(best, 1 + (town && town.player !== p ? 0 : walk(to)));
      used[e] = false;
    }
    return best;
  };
  let best = 0;
  for (const e of mine) best = Math.max(best, walk(edges[e]!.a), walk(edges[e]!.b));
  return best;
}
