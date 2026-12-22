// Colonos de la Isla. Ver README para las reglas tal como están implementadas.
// Corre en el host con goja: isla, dados, mazo y robos salen de ctx.random.
import { accept, defineGame, nextPlayer, reject, seatOrder, type GameStatus, type PlayerID, type Random } from "@boardgames/logic";
import { fixedIsland, randomIsland, RESOURCES, shapeOf, sizeFor, spread, SUPPLY, YIELDS, type CardKind, type Resource } from "./board.ts";
import {
  cardsOf, COLORS, COSTS, countCards, covers, GOAL, longestRoute, MIN_GUARDS, MIN_ROUTE, neighborsOf, noCards, publicPoints, rates, SAFE_HAND, spots,
  type Cards, type GameEvent, type Piece, type Prize, type State, type Table, type View,
} from "./state.ts";

export type { State, View } from "./state.ts";

export type Move =
  /** Sacar la isla de la caja y armarla. Lo puede hacer cualquiera. */
  | { type: "armar" }
  /** Tirar los dados propios. En el sorteo, también los de otro que no está (`player`). */
  | { type: "tirar"; player?: PlayerID }
  | { type: "construir"; piece: Piece; at: number }
  /** `player`: descartar por otro que no está. Las cartas las elige el azar. */
  | { type: "descartar"; cards: Cards }
  | { type: "descartarPor"; player: PlayerID }
  | { type: "bandido"; hex: number }
  /** `slot`: cuál de las cartas dadas vuelta saca. */
  | { type: "robar"; from: PlayerID; slot: number }
  | { type: "comprar" }
  | { type: "guardia" }
  | { type: "cuadrilla" }
  | { type: "cosecha"; cards: Resource[] }
  | { type: "bando"; resource: Resource }
  /** Dejar sin poner los caminos gratis que quedan. */
  | { type: "saltar" }
  | { type: "banco"; give: Resource; get: Resource }
  | { type: "ofrecer"; give: Cards; want: Cards }
  | { type: "responder"; accept: boolean }
  | { type: "cerrar"; player: PlayerID }
  | { type: "retirar" }
  | { type: "terminar" };

/** Jugada rechazada: `move` la convierte en la respuesta del host. */
class Rejected {
  readonly code: string;
  readonly message: string;
  constructor(code: string, message: string) {
    this.code = code;
    this.message = message;
  }
}
const fail = (code: string, message: string): never => {
  throw new Rejected(code, message);
};
const check = (ok: unknown, code: string, message: string) => {
  if (!ok) fail(code, message);
};

/** `{p1}` en el registro lo reemplaza la UI por el nombre. */
const at = (p: PlayerID) => `{${p}}`;
const PIECE_NAMES: Record<Piece, string> = { camino: "un camino", pueblo: "un pueblo", ciudad: "una ciudad" };
export const CARD_NAMES: Readonly<Record<CardKind, string>> = { guardia: "Guardia", cuadrilla: "Cuadrilla", cosecha: "Buen año", bando: "Bando real", monumento: "Monumento" };

const isResource = (r: unknown): r is Resource => RESOURCES.indexOf(r as Resource) >= 0;
/** Lee un montón de cartas que manda la UI; null si no es válido. */
function readCards(x: unknown): Cards | null {
  if (!x || typeof x !== "object") return null;
  const out = noCards();
  for (const r of RESOURCES) {
    const n = (x as Record<string, unknown>)[r];
    if (n === undefined) continue;
    if (typeof n !== "number" || n % 1 !== 0 || n < 0 || n > 99) return null;
    out[r] = n;
  }
  return out;
}
/** "2 de madera y 1 de trigo" */
export function cardsText(c: Cards): string {
  const parts = RESOURCES.filter((r) => c[r]).map((r) => `${c[r]} de ${r}`);
  return parts.length < 2 ? parts.join("") : parts.slice(0, -1).join(", ") + " y " + parts[parts.length - 1];
}

function log(s: State, line: string) {
  s.log = s.log.concat([line]).slice(-40);
}
const emit = (s: State, e: GameEvent) => s.events.push(e);

function give(from: Cards, to: Cards, cards: Cards) {
  for (const r of RESOURCES) {
    from[r] -= cards[r];
    to[r] += cards[r];
  }
}
/** Saca una carta cualquiera de esa mano. */
function anyCard(hand: Cards, random: Random): Resource {
  const all = spread(hand);
  return all[random.int(all.length)]!;
}

export const pointsOf = (s: State, p: PlayerID): number => publicPoints(s, p) + s.cards[p]!.filter((c) => c.kind === "monumento").length;

/** ¿Quién puede jugar esa carta ahora? Devuelve por qué no, o null. */
export function cardError(t: Pick<Table, "phase" | "turn" | "played" | "turns">, p: PlayerID, card: { kind: CardKind; turn: number }): string | null {
  if (card.kind === "monumento") return "los monumentos suman solos";
  if (t.turn !== p || (t.phase !== "tirar" && t.phase !== "jugar")) return "se usa en tu turno";
  if (card.turn === t.turns) return "la compraste en este turno: se usa desde el próximo";
  if (t.played) return "ya usaste una carta en este turno";
  return null;
}

/* ---------- Turnos ---------- */

function beginTurn(s: State, p: PlayerID) {
  s.turn = p;
  s.phase = "tirar";
  s.turns++;
  s.dice = null;
  s.played = false;
  s.offer = null;
  if (p === s.starter) s.round++;
}

/** Reparte lo que dan los terrenos con ese número. */
function harvest(s: State, n: number) {
  const { hexes } = shapeOf(s.size);
  const gains: Extract<GameEvent, { type: "cosecha" }>["gains"] = [];
  s.tiles.forEach((t, hex) => {
    if (t.number !== n || hex === s.bandit) return;
    const resource = YIELDS[t.land]!;
    for (const corner of hexes[hex]!.corners) {
      const town = s.towns[corner];
      if (town) gains.push({ hex, corner, player: town.player, resource, n: town.city ? 2 : 1 });
    }
  });
  collect(s, gains);
}

/** Paga la cosecha. Si el banco no alcanza y es para varios, nadie recibe ese recurso; si es para uno solo, lo que haya. */
function collect(s: State, gains: Extract<GameEvent, { type: "cosecha" }>["gains"]) {
  const short: Resource[] = [];
  let paid = gains;
  for (const r of RESOURCES) {
    const due = gains.filter((g) => g.resource === r);
    if (due.reduce((a, g) => a + g.n, 0) <= s.bank[r]) continue;
    short.push(r);
    const alone = due.every((g) => g.player === due[0]!.player);
    let left = alone ? s.bank[r] : 0;
    paid = paid.map((g) => {
      if (g.resource !== r) return g;
      const n = Math.min(left, g.n);
      left -= n;
      return { ...g, n };
    });
  }
  paid = paid.filter((g) => g.n > 0);
  for (const g of paid) {
    s.bank[g.resource] -= g.n;
    s.hands[g.player]![g.resource] += g.n;
  }
  emit(s, { type: "cosecha", gains: paid, short });
  for (const p of s.order) {
    const got = noCards();
    for (const g of paid) if (g.player === p) got[g.resource] += g.n;
    if (countCards(got)) log(s, `${at(p)} recibe ${cardsText(got)}`);
  }
  for (const r of short) log(s, `No alcanzan las cartas de ${r} en el banco`);
}

function seven(s: State) {
  s.owed = {};
  for (const p of s.order) {
    const n = countCards(s.hands[p]!);
    if (n > SAFE_HAND) s.owed[p] = Math.floor(n / 2);
  }
  s.resume = "jugar";
  s.phase = Object.keys(s.owed).length ? "descartar" : "bandido";
}

function discard(s: State, p: PlayerID, by: PlayerID, cards: Cards) {
  give(s.hands[p]!, s.bank, cards);
  delete s.owed[p];
  emit(s, { type: "descarte", player: p, by, cards });
  log(s, by === p ? `${at(p)} devuelve ${cardsText(cards)}` : `${at(by)} descartó por ${at(p)}: ${cardsText(cards)}`);
  if (!Object.keys(s.owed).length) s.phase = "bandido";
}

/* ---------- Premios ---------- */

function setPrize(s: State, prize: Prize, player: PlayerID | null) {
  const before = s.prizes[prize];
  if (before === player) return;
  s.prizes[prize] = player;
  emit(s, { type: "premio", prize, player, before });
  const name = prize === "ruta" ? "la ruta más larga" : "la guardia mayor";
  log(s, player ? `${at(player)} se queda con ${name}` : `Nadie tiene ${name}`);
}

function checkRoute(s: State) {
  for (const p of s.order) s.routes[p] = longestRoute(s, p);
  const best = Math.max.apply(null, s.order.map((p) => s.routes[p]!));
  const holder = s.prizes.ruta;
  if (best < MIN_ROUTE) return setPrize(s, "ruta", null);
  // En un empate lo conserva quien lo tenía; si no lo tenía ninguno de ellos, queda vacante.
  if (holder && s.routes[holder] === best) return;
  const leaders = s.order.filter((p) => s.routes[p] === best);
  setPrize(s, "ruta", leaders.length === 1 ? leaders[0]! : null);
}

function checkGuards(s: State, p: PlayerID) {
  const holder = s.prizes.guardia;
  if (s.guards[p]! >= MIN_GUARDS && (!holder || s.guards[p]! > s.guards[holder]!)) setPrize(s, "guardia", p);
}

/** Se gana en el turno propio, contando los monumentos escondidos. */
function checkWin(s: State) {
  if (s.phase === "armar" || s.phase === "sorteo" || s.phase === "fundar" || pointsOf(s, s.turn) < GOAL) return;
  s.phase = "fin";
  s.winner = s.turn;
  s.offer = null;
  log(s, `${at(s.turn)} llegó a ${pointsOf(s, s.turn)} puntos y ganó`);
}

/* ---------- Jugadas ---------- */

function put(s: State, p: PlayerID, piece: Piece, spot: number, free: boolean) {
  if (!free) {
    check(covers(s.hands[p]!, COSTS[piece]), "cartas", `no te alcanzan las cartas para ${PIECE_NAMES[piece]}`);
    give(s.hands[p]!, s.bank, COSTS[piece]);
  }
  if (piece === "camino") s.roads[spot] = p;
  else s.towns[spot] = { player: p, city: piece === "ciudad" };
  emit(s, { type: "construir", player: p, piece, at: spot, free });
  log(s, `${at(p)} construye ${PIECE_NAMES[piece]}`);
  if (piece !== "ciudad") checkRoute(s);
}

function found(s: State, p: PlayerID, spot: number) {
  const { queue, corner } = s.founding;
  if (corner === null) {
    s.founding = { queue, corner: spot };
    // El segundo pueblo ya da su primera cosecha.
    if (queue.length <= s.order.length) {
      const here = shapeOf(s.size).corners[spot]!.hexes.filter((h) => s.tiles[h]!.number !== null);
      collect(s, here.map((hex) => ({ hex, corner: spot, player: p, resource: YIELDS[s.tiles[hex]!.land]!, n: 1 })));
    }
    return;
  }
  const rest = queue.slice(1);
  s.founding = { queue: rest, corner: null };
  if (rest.length) s.turn = rest[0]!;
  else beginTurn(s, s.starter);
}

function useCard(s: State, p: PlayerID, kind: CardKind, resource: Resource | null = null) {
  const mine = s.cards[p]!.filter((c) => c.kind === kind);
  check(mine.length, "carta", "no tenés esa carta");
  // La más vieja: puede haber otra igual recién comprada.
  const card = mine.sort((a, b) => a.turn - b.turn)[0]!;
  const err = cardError(s, p, card);
  if (err) fail("carta", err);
  s.cards[p]!.splice(s.cards[p]!.indexOf(card), 1);
  s.played = true;
  s.resume = s.phase === "tirar" ? "tirar" : "jugar";
  emit(s, { type: "carta", player: p, kind, resource });
  log(s, `${at(p)} usa ${CARD_NAMES[kind]}`);
}

function apply(s: State, p: PlayerID, m: Move, random: Random) {
  const phase = (...ok: Table["phase"][]) => check(ok.indexOf(s.phase) >= 0, "fase", "eso no se puede hacer ahora");
  const mine = () => check(s.turn === p, "turno", "no es tu turno");

  switch (m.type) {
    case "armar": {
      phase("armar");
      s.phase = "sorteo";
      s.draw = { dice: {}, waiting: s.order.slice() };
      emit(s, { type: "armado" });
      log(s, "La isla está lista. Se tiran los dados para ver quién empieza");
      return;
    }

    case "tirar": {
      if (s.phase === "sorteo") {
        const who = m.player === undefined ? p : m.player;
        check(s.draw.waiting.indexOf(who) >= 0, "dados", "ya se tiraron esos dados");
        const dice: [number, number] = [random.die(), random.die()];
        s.draw.dice[who] = dice;
        s.draw.waiting = s.draw.waiting.filter((x) => x !== who);
        emit(s, { type: "sorteo", player: who, by: p, dice });
        log(s, `${at(who)} saca ${dice[0] + dice[1]}` + (who === p ? "" : ` (tiró ${at(p)})`));
        if (s.draw.waiting.length) return;
        const total = (x: PlayerID) => s.draw.dice[x]![0] + s.draw.dice[x]![1];
        const rivals = s.order.filter((x) => s.draw.dice[x]);
        const best = Math.max.apply(null, rivals.map(total));
        const top = rivals.filter((x) => total(x) === best);
        if (top.length > 1) {
          s.draw = { dice: {}, waiting: top };
          emit(s, { type: "desempate", players: top });
          return;
        }
        s.starter = s.turn = top[0]!;
        emit(s, { type: "empieza", player: s.starter });
        log(s, `Empieza ${at(s.starter)}`);
        const i = s.order.indexOf(s.starter);
        const lap = s.order.slice(i).concat(s.order.slice(0, i));
        s.founding = { queue: lap.concat(lap.slice().reverse()), corner: null };
        s.phase = "fundar";
        return;
      }
      phase("tirar");
      mine();
      const dice: [number, number] = [random.die(), random.die()];
      const n = dice[0] + dice[1];
      s.dice = dice;
      emit(s, { type: "dados", player: p, dice });
      log(s, `${at(p)} tira ${n}`);
      if (n === 7) return seven(s);
      s.phase = "jugar";
      harvest(s, n);
      return;
    }

    case "construir": {
      phase("fundar", "jugar", "caminos");
      mine();
      check(m.piece === "camino" || m.piece === "pueblo" || m.piece === "ciudad", "jugada", "pieza desconocida");
      check(s.phase !== "caminos" || m.piece === "camino", "fase", "primero poné los caminos gratis");
      check(spots(s, p, m.piece).indexOf(m.at) >= 0, "lugar", `ahí no podés poner ${PIECE_NAMES[m.piece]}`);
      put(s, p, m.piece, m.at, s.phase !== "jugar");
      if (s.phase === "fundar") found(s, p, m.at);
      else if (s.phase === "caminos" && (--s.freeRoads < 1 || !spots(s, p, "camino").length)) endRoads(s);
      return;
    }

    case "saltar":
      phase("caminos");
      mine();
      return endRoads(s);

    case "descartar": {
      phase("descartar");
      const n = s.owed[p];
      if (!n) return fail("descarte", "no tenés que devolver cartas");
      const cards = readCards(m.cards);
      if (!cards || countCards(cards) !== n || !covers(s.hands[p]!, cards)) return fail("descarte", `elegí ${n} de tus cartas`);
      return discard(s, p, p, cards);
    }
    case "descartarPor": {
      phase("descartar");
      const n = s.owed[m.player];
      if (!n) return fail("descarte", "no tiene que devolver cartas");
      const hand = { ...s.hands[m.player]! };
      const cards = noCards();
      for (let i = 0; i < n; i++) {
        const r = anyCard(hand, random);
        hand[r]--;
        cards[r]++;
      }
      return discard(s, m.player, p, cards);
    }

    case "bandido": {
      phase("bandido");
      mine();
      check(s.tiles[m.hex], "lugar", "ese terreno no existe");
      check(m.hex !== s.bandit, "lugar", "el bandido tiene que cambiar de terreno");
      emit(s, { type: "bandido", player: p, from: s.bandit, to: m.hex });
      log(s, `${at(p)} mueve al bandido`);
      s.bandit = m.hex;
      s.victims = neighborsOf(s, m.hex).filter((x) => x !== p && countCards(s.hands[x]!) > 0);
      s.phase = s.victims.length ? "robar" : s.resume;
      return;
    }
    case "robar": {
      phase("robar");
      mine();
      check(s.victims.indexOf(m.from) >= 0, "robo", "a ese jugador no le podés robar");
      const hand = s.hands[m.from]!;
      check(typeof m.slot === "number" && m.slot % 1 === 0 && m.slot >= 0 && m.slot < countCards(hand), "robo", "elegí una de sus cartas");
      // Las cartas están dadas vuelta y mezcladas: cualquiera es al azar.
      const r = anyCard(hand, random);
      give(hand, s.hands[p]!, cardsOf({ [r]: 1 }));
      s.victims = [];
      s.phase = s.resume;
      emit(s, { type: "robo", player: p, from: m.from, slot: m.slot, resource: r });
      log(s, `${at(p)} le roba una carta a ${at(m.from)}`);
      return;
    }

    case "comprar": {
      phase("jugar");
      mine();
      check(s.deck.length, "carta", "no quedan cartas de desarrollo");
      check(covers(s.hands[p]!, COSTS.carta), "cartas", "no te alcanzan las cartas");
      give(s.hands[p]!, s.bank, COSTS.carta);
      const kind = s.deck.pop()!;
      s.cards[p]!.push({ kind, turn: s.turns });
      emit(s, { type: "compra", player: p, kind });
      log(s, `${at(p)} compra una carta de desarrollo`);
      return;
    }
    case "guardia":
      phase("tirar", "jugar");
      mine();
      useCard(s, p, "guardia");
      s.guards[p]!++;
      s.phase = "bandido";
      return checkGuards(s, p);
    case "cuadrilla":
      phase("tirar", "jugar");
      mine();
      check(spots(s, p, "camino").length, "carta", "no tenés dónde poner caminos");
      useCard(s, p, "cuadrilla");
      s.freeRoads = 2;
      s.phase = "caminos";
      return;
    case "cosecha": {
      phase("tirar", "jugar");
      mine();
      const n = Math.min(2, countCards(s.bank));
      check(n && Array.isArray(m.cards) && m.cards.length === n && m.cards.every(isResource), "carta", "elegí dos cartas del banco");
      const cards = noCards();
      for (const r of m.cards) cards[r]++;
      check(covers(s.bank, cards), "carta", "el banco no tiene esas cartas");
      useCard(s, p, "cosecha");
      give(s.bank, s.hands[p]!, cards);
      emit(s, { type: "recibe", player: p, cards, from: null });
      log(s, `${at(p)} se lleva ${cardsText(cards)}`);
      return;
    }
    case "bando": {
      phase("tirar", "jugar");
      mine();
      check(isResource(m.resource), "carta", "elegí un recurso");
      useCard(s, p, "bando", m.resource);
      const cards = noCards();
      const from: Record<PlayerID, number> = {};
      for (const q of s.order) {
        const n = s.hands[q]![m.resource];
        if (q === p || !n) continue;
        give(s.hands[q]!, s.hands[p]!, cardsOf({ [m.resource]: n }));
        cards[m.resource] += n;
        from[q] = n;
      }
      emit(s, { type: "recibe", player: p, cards, from });
      log(s, `${at(p)} junta ${countCards(cards)} de ${m.resource}`);
      return;
    }

    case "banco": {
      phase("jugar");
      mine();
      check(isResource(m.give) && isResource(m.get) && m.give !== m.get, "comercio", "elegí dos recursos distintos");
      const n = rates(s, p)[m.give];
      check(s.hands[p]![m.give] >= n, "comercio", `necesitás ${n} de ${m.give}`);
      check(s.bank[m.get] > 0, "comercio", `el banco no tiene ${m.get}`);
      give(s.hands[p]!, s.bank, cardsOf({ [m.give]: n }));
      give(s.bank, s.hands[p]!, cardsOf({ [m.get]: 1 }));
      emit(s, { type: "banco", player: p, give: m.give, n, get: m.get });
      log(s, `${at(p)} cambia ${n} de ${m.give} por 1 de ${m.get} con el banco`);
      return;
    }
    case "ofrecer": {
      phase("jugar");
      mine();
      const [mineToGive, want] = [readCards(m.give), readCards(m.want)];
      if (!mineToGive || !want || !countCards(mineToGive) || !countCards(want)) return fail("comercio", "elegí qué das y qué pedís");
      check(!RESOURCES.some((r) => mineToGive[r] && want[r]), "comercio", "no se puede dar y pedir lo mismo");
      check(covers(s.hands[p]!, mineToGive), "comercio", "no tenés todo lo que ofrecés");
      s.offer = { give: mineToGive, want, answers: {} };
      emit(s, { type: "oferta", player: p });
      log(s, `${at(p)} ofrece ${cardsText(mineToGive)} por ${cardsText(want)}`);
      return;
    }
    case "responder": {
      if (!s.offer) return fail("comercio", "esa oferta ya no está");
      check(p !== s.turn, "comercio", "la oferta es tuya");
      check(typeof m.accept === "boolean", "jugada", "jugada inválida");
      check(!m.accept || covers(s.hands[p]!, s.offer.want), "comercio", "no tenés las cartas que pide");
      s.offer.answers[p] = m.accept;
      emit(s, { type: "respuesta", player: p, accept: m.accept });
      return;
    }
    case "cerrar": {
      mine();
      const offer = s.offer;
      if (!offer) return fail("comercio", "no hay ninguna oferta");
      check(offer.answers[m.player] === true, "comercio", "ese jugador no aceptó");
      give(s.hands[p]!, s.hands[m.player]!, offer.give);
      give(s.hands[m.player]!, s.hands[p]!, offer.want);
      s.offer = null;
      emit(s, { type: "trueque", a: p, b: m.player, give: offer.give, want: offer.want });
      log(s, `${at(p)} le da ${cardsText(offer.give)} a ${at(m.player)} por ${cardsText(offer.want)}`);
      return;
    }
    case "retirar":
      mine();
      check(s.offer, "comercio", "no hay ninguna oferta");
      s.offer = null;
      log(s, `${at(p)} retira su oferta`);
      return;

    case "terminar":
      phase("jugar");
      mine();
      return beginTurn(s, nextPlayer(s.order, p)!);
  }
  fail("jugada", "jugada desconocida");
}

function endRoads(s: State) {
  s.freeRoads = 0;
  s.phase = s.resume;
}

/** Quiénes pueden mover ahora. */
export function acting(t: Table): PlayerID[] {
  if (t.phase === "armar") return t.order.slice();
  if (t.phase === "sorteo") return t.draw.waiting.slice();
  if (t.phase === "descartar") return Object.keys(t.owed);
  const out = [t.turn];
  if (t.offer) for (const p of t.order) if (p !== t.turn && t.offer.answers[p] === undefined) out.push(p);
  return out;
}

const LABELS: Partial<Record<Table["phase"], string>> = {
  armar: "Preparación: armar la isla", sorteo: "Preparación: quién empieza", fundar: "Preparación: primeros pueblos",
};

export default defineGame<State, Move, View>({
  setup(ctx) {
    const n = ctx.players.length;
    if (n < 3 || n > 6) throw new Error("Colonos de la Isla es de 3 a 6 jugadores");
    const order = seatOrder(ctx.players);

    // Color elegido en la sala; al que no tenga (o lo repita) le toca uno libre.
    const color: Record<PlayerID, string> = {};
    const taken: string[] = [];
    for (const p of order) {
      const c = ctx.players.filter((x) => x.id === p)[0]!.color;
      if (c && COLORS.indexOf(c) >= 0 && taken.indexOf(c) < 0) {
        color[p] = c;
        taken.push(c);
      }
    }
    const spare = COLORS.filter((c) => taken.indexOf(c) < 0);
    for (const p of order) if (!color[p]) color[p] = spare.shift()!;

    const size = sizeFor(n);
    const { tiles, harbors } = ctx.options.tablero === "fijo" ? fixedIsland(size) : randomIsland(size, ctx.random);
    const deserts = tiles.map((_, i) => i).filter((i) => tiles[i]!.land === "desierto");
    const { bank, cards } = SUPPLY[size];
    const perPlayer = <T>(make: () => T): Record<PlayerID, T> => {
      const out: Record<PlayerID, T> = {};
      for (const p of order) out[p] = make();
      return out;
    };
    return {
      size, order, color, tiles, harbors, phase: "armar", turn: order[0]!, starter: order[0]!, round: 0, turns: 0,
      draw: { dice: {}, waiting: [] }, founding: { queue: [], corner: null }, bandit: deserts[ctx.random.int(deserts.length)]!, roads: {}, towns: {},
      bank: { madera: bank, ladrillo: bank, lana: bank, trigo: bank, piedra: bank }, dice: null, owed: {}, victims: [], resume: "jugar", freeRoads: 0, played: false,
      offer: null, guards: perPlayer(() => 0), routes: perPlayer(() => 0), prizes: { ruta: null, guardia: null }, winner: null, events: [], log: [],
      hands: perPlayer(noCards), cards: perPlayer(() => []), deck: ctx.random.shuffle(spread(cards)),
    };
  },

  move(s0, player, m, ctx) {
    if (!m || typeof m !== "object") return reject("jugada", "jugada inválida");
    if (s0.phase === "fin") return reject("terminado", "la partida terminó");
    // Se trabaja sobre una copia: si la jugada no vale, se descarta entera.
    const s = JSON.parse(JSON.stringify(s0)) as State;
    s.events = [];
    try {
      if (s.order.indexOf(player) < 0) fail("jugador", "no estás en esta partida");
      apply(s, player, m, ctx.random);
    } catch (e) {
      if (e instanceof Rejected) return reject(e.code, e.message);
      throw e;
    }
    // Cualquier otra cosa que haga quien ofrece retira la oferta.
    if (m.type !== "ofrecer" && m.type !== "responder") s.offer = null;
    checkWin(s);
    return accept(s);
  },

  view(s, viewer) {
    const { hands, cards, deck, ...table } = s;
    const handCount: Record<PlayerID, number> = {};
    const cardCount: Record<PlayerID, number> = {};
    const monuments: Record<PlayerID, number> = {};
    for (const p of s.order) {
      handCount[p] = countCards(hands[p]!);
      cardCount[p] = cards[p]!.length;
      monuments[p] = cards[p]!.filter((c) => c.kind === "monumento").length;
    }
    // Hasta que se arma, la isla no la conoce nadie.
    const hidden = s.phase === "armar" ? { tiles: [], harbors: [], bandit: -1 } : {};
    return {
      ...table, ...hidden, handCount, cardCount, deckCount: deck.length,
      events: s.events.map((e) => {
        if (e.type === "robo" && viewer !== e.player && viewer !== e.from) return { ...e, resource: null };
        if (e.type === "compra" && viewer !== e.player) return { ...e, kind: null };
        return e;
      }),
      me: viewer !== null && hands[viewer] ? { hand: hands[viewer]!, cards: cards[viewer]! } : null,
      monuments: s.phase === "fin" ? monuments : null,
    };
  },

  status(s): GameStatus {
    if (s.phase === "fin") {
      const scores: Record<PlayerID, number> = {};
      for (const p of s.order) scores[p] = pointsOf(s, p);
      const rest = s.order.filter((p) => p !== s.winner).sort((a, b) => scores[b]! - scores[a]!);
      const ranking: PlayerID[][] = [[s.winner!]];
      for (const p of rest) {
        const prev = ranking[ranking.length - 1]!;
        if (ranking.length > 1 && scores[prev[0]!] === scores[p]) prev.push(p);
        else ranking.push([p]);
      }
      return { phase: "over", ranking, scores, label: `Llegó a ${scores[s.winner!]} puntos` };
    }
    return { phase: "playing", activePlayers: acting(s), label: LABELS[s.phase] ?? `Ronda ${s.round}` };
  },
});
