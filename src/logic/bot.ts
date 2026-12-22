// Jugador automático simple para los tests y las pruebas de la UI: elige
// mirando solo su vista, como un jugador de verdad.
import type { Random } from "@boardgames/logic";
import { pips, RESOURCES, shapeOf, YIELDS, type Resource } from "./board.ts";
import { cardError, type Move } from "./game.ts";
import { cardsOf, COSTS, countCards, covers, neighborsOf, noCards, openCorners, piecesLeft, publicPoints, rates, spots, type Cards, type View } from "./state.ts";

export function botMove(v: View, me: string, rng: Pick<Random, "int">): Move {
  const { corners, edges } = shapeOf(v.size);
  const pick = <T>(xs: readonly T[]): T => xs[rng.int(xs.length)]!;
  const best = (xs: readonly number[], score: (x: number) => number): number => xs.reduce((a, b) => (score(b) > score(a) ? b : a));
  const hand = v.me!.hand;

  /** Lo que rinde un cruce, con un extra por variedad y puerto. */
  const worth = (c: number): number => {
    const here = corners[c]!.hexes.map((h) => v.tiles[h]!);
    const kinds = new Set(here.map((t) => t.land)).size;
    return here.reduce((a, t) => a + pips(t.number), 0) + kinds + (v.harbors.some((h) => edges[h.edge]!.a === c || edges[h.edge]!.b === c) ? 1 : 0);
  };
  /** Un camino vale por los cruces libres a los que acerca. */
  const roadWorth = (e: number): number => {
    const open = openCorners(v);
    return Math.max(...[edges[e]!.a, edges[e]!.b].flatMap((c) => [c, ...corners[c]!.near].map((x) => (open.includes(x) ? worth(x) - (x === c ? 0 : 3) : 0)))) + rng.int(3) / 3;
  };

  if (v.phase === "armar") return { type: "armar" };
  if (v.phase === "sorteo") return v.draw.waiting.includes(me) ? { type: "tirar" } : { type: "tirar", player: v.draw.waiting[0]! };
  if (v.phase === "descartar") {
    const [left, cards] = [{ ...hand }, noCards()];
    for (let i = v.owed[me]!; i > 0; i--) {
      const r = RESOURCES.reduce((a, b) => (left[b] > left[a] ? b : a));
      left[r]--;
      cards[r]++;
    }
    return { type: "descartar", cards };
  }
  if (v.turn !== me) {
    const { give, want } = v.offer!;
    return { type: "responder", accept: covers(hand, want) && (countCards(give) >= countCards(want) || rng.int(3) === 0) && rng.int(4) > 0 };
  }

  const card = (kind: string) => v.me!.cards.find((c) => c.kind === kind && !cardError(v, me, c));
  switch (v.phase) {
    case "fundar":
      if (v.founding.corner === null) return { type: "construir", piece: "pueblo", at: best(spots(v, me, "pueblo"), worth) };
      return { type: "construir", piece: "camino", at: best(spots(v, me, "camino"), roadWorth) };
    case "caminos":
      return { type: "construir", piece: "camino", at: best(spots(v, me, "camino"), roadWorth) };
    case "bandido": {
      const hexes = v.tiles.map((_, i) => i).filter((h) => h !== v.bandit);
      return {
        type: "bandido",
        hex: best(hexes, (h) => {
          const there = neighborsOf(v, h);
          return there.includes(me) ? -1 : there.reduce((a, p) => a + publicPoints(v, p), 0) * pips(v.tiles[h]!.number) + rng.int(3);
        }),
      };
    }
    case "robar": {
      const from = pick(v.victims);
      return { type: "robar", from, slot: rng.int(v.handCount[from]!) };
    }
    case "tirar":
      return card("guardia") && neighborsOf(v, v.bandit).includes(me) ? { type: "guardia" } : { type: "tirar" };
  }

  // En su turno: primero lo que da puntos.
  if (v.offer) {
    const yes = v.order.filter((p) => v.offer!.answers[p]);
    if (yes.length) return { type: "cerrar", player: pick(yes) };
    if (Object.keys(v.offer.answers).length === v.order.length - 1) return { type: "retirar" };
  }
  const can = (what: keyof typeof COSTS) => covers(hand, COSTS[what]);
  const places = { ciudad: spots(v, me, "ciudad"), pueblo: spots(v, me, "pueblo"), camino: spots(v, me, "camino") };
  if (can("ciudad") && places.ciudad.length) return { type: "construir", piece: "ciudad", at: best(places.ciudad, worth) };
  if (can("pueblo") && places.pueblo.length) return { type: "construir", piece: "pueblo", at: best(places.pueblo, worth) };
  if (card("guardia")) return { type: "guardia" };
  if (card("cuadrilla") && places.camino.length) return { type: "cuadrilla" };
  // Sin dónde poner un pueblo hacen falta caminos; si no, no se gastan.
  if (can("camino") && places.camino.length && (!places.pueblo.length || rng.int(4) === 0) && piecesLeft(v, me).pueblo > 0) return { type: "construir", piece: "camino", at: best(places.camino, roadWorth) };
  const goal = places.pueblo.length ? "pueblo" : places.ciudad.length && piecesLeft(v, me).ciudad ? "ciudad" : "carta";
  if (can("carta") && v.deckCount && (goal === "carta" || rng.int(3) === 0)) return { type: "comprar" };

  const lacks = RESOURCES.filter((r) => hand[r] < COSTS[goal][r]);
  const spare = RESOURCES.filter((r) => hand[r] > COSTS[goal][r]);
  if (card("cosecha") && lacks.length) {
    const cards = lacks.concat(lacks).slice(0, Math.min(2, countCards(v.bank)));
    if (covers(v.bank, count(cards)) && cards.length) return { type: "cosecha", cards };
  }
  if (card("bando") && lacks.length) return { type: "bando", resource: lacks[0]! };
  const rate = rates(v, me);
  for (const get of lacks) for (const give of spare) if (hand[give] - COSTS[goal][give] >= rate[give] && v.bank[get] > 0) return { type: "banco", give, get };
  if (lacks.length && spare.length && !v.offer && rng.int(3) === 0) return { type: "ofrecer", give: cardsOf({ [pick(spare)]: 1 }), want: cardsOf({ [pick(lacks)]: 1 }) };
  return { type: "terminar" };
}

function count(cards: Resource[]): Cards {
  const out = noCards();
  for (const r of cards) out[r]++;
  return out;
}
