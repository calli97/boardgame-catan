import { test } from "node:test";
import assert from "node:assert/strict";
import { makePlayers, playRandom, TestMatch } from "@boardgames/testing";
import { fixedIsland, harborEdges, isHot, RESOURCES, shapeOf, SUPPLY, type Resource, type Size } from "./board.ts";
import { botMove } from "./bot.ts";
import game, { type Move } from "./game.ts";
import { cardsOf, COLORS, countCards, longestRoute, neighborsOf, noCards, openCorners, piecesUsed, rates, spots, type Cards, type State, type View } from "./state.ts";

type M = TestMatch<State, Move, View>;
const match = (players = 3, options = {}, seed = "s"): M => new TestMatch(game, { players: makePlayers(players, COLORS), seed, options });
function patch(m: M, f: (s: State) => void) {
  const s = m.state;
  f(s);
  m.setState(s);
}
const events = <T extends State["events"][number]["type"]>(m: M, type: T) => m.state.events.filter((e) => e.type === type) as Extract<State["events"][number], { type: T }>[];

/** Partida en el turno de p1, con el tablero fijo, sin nada construido y los bolsillos vacíos. */
function table(f: (s: State) => void = () => {}, players = 3): M {
  const m = match(players, { tablero: "fijo" });
  patch(m, (s) => {
    Object.assign(s, { phase: "jugar", turn: "p1", starter: "p1", round: 3, turns: 7, dice: [1, 2] });
    f(s);
  });
  return m;
}
/** Le da cartas del banco. */
function deal(s: State, p: string, cards: Partial<Cards>) {
  for (const r of RESOURCES) {
    s.hands[p]![r] += cards[r] ?? 0;
    s.bank[r] -= cards[r] ?? 0;
  }
}
const town = (s: State, p: string, at: number, city = false) => (s.towns[at] = { player: p, city });
/** Bordes seguidos desde un cruce, por la costa. */
function coastPath(size: Size, from: number, n: number) {
  const { coast, edges } = shapeOf(size);
  const path = coast.slice(from, from + n);
  const ends = path.map((e) => [edges[e]!.a, edges[e]!.b]);
  const shared = (i: number) => ends[i]!.find((c) => ends[i + 1]!.includes(c))!;
  return { path, joints: path.slice(0, -1).map((_, i) => shared(i)), first: ends[0]!.find((c) => c !== shared(0))! };
}
/** Hace salir ese total en la próxima tirada. */
function rollTotal(m: M, p: string, total: number) {
  for (let i = 0; i < 500; i++) {
    const before = m.state;
    m.play(p, { type: "tirar" });
    const [a, b] = m.state.dice!;
    if (a + b === total) return;
    m.setState(before);
  }
  assert.fail("no salió " + total);
}

/* ---------- La isla ---------- */

test("la isla chica y la grande tienen sus cruces, bordes y costa", () => {
  for (const [size, hexes, corners, edges, coast] of [["chica", 19, 54, 72, 30], ["grande", 30, 80, 109, 38]] as const) {
    const s = shapeOf(size);
    assert.deepEqual([s.hexes.length, s.corners.length, s.edges.length, s.coast.length], [hexes, corners, edges, coast]);
    assert.equal(new Set(s.coast).size, coast);
    for (const c of s.corners) assert.ok(c.near.length === 2 || c.near.length === 3);
    // Los puertos no comparten cruces.
    const ends = harborEdges(size).flatMap((e) => [s.edges[e]!.a, s.edges[e]!.b]);
    assert.equal(new Set(ends).size, ends.length);
  }
});

test("cada isla usa todas sus piezas y nunca pega dos números rojos", () => {
  const tally = (xs: (string | number)[]) => xs.reduce<Record<string, number>>((a, x) => ({ ...a, [x]: (a[x] ?? 0) + 1 }), {});
  const sort = (o: object) => Object.fromEntries(Object.entries(o).sort());
  const seen = new Set<string>();
  const boards = ([3, 4, 5, 6] as const).flatMap((n) => [
    ...Array.from({ length: 60 }, (_, i) => match(n, {}, `isla${n}-${i}`).state),
    match(n, { tablero: "fijo" }).state,
  ]);
  for (const s of boards) {
    const supply = SUPPLY[s.size];
    assert.equal(s.size, s.order.length > 4 ? "grande" : "chica");
    assert.deepEqual(sort(tally(s.tiles.map((t) => t.land))), sort(supply.lands));
    assert.deepEqual(sort(tally(s.tiles.flatMap((t) => t.number ?? []))), sort(supply.numbers));
    assert.deepEqual(sort(tally(s.harbors.map((h) => h.kind))), sort(supply.harbors));
    s.tiles.forEach((t, i) => {
      assert.equal(t.number === null, t.land === "desierto");
      if (isHot(t.number)) assert.ok(!shapeOf(s.size).hexes[i]!.around.some((x) => isHot(s.tiles[x]!.number)));
    });
    assert.equal(s.tiles[s.bandit]!.land, "desierto");
    seen.add(JSON.stringify(s.tiles));
  }
  assert.ok(seen.size > 235, "casi todas distintas");
  assert.deepEqual(match(3, { tablero: "fijo" }, "a").state.tiles, match(4, { tablero: "fijo" }, "b").state.tiles);
  assert.equal(fixedIsland("grande").tiles.length, 30);
});

test("con 5 y 6 hay más cartas en el banco y en el mazo", () => {
  for (const [n, bank, deck] of [[4, 19, 25], [5, 24, 34], [6, 24, 34]] as const) {
    const s = match(n).state;
    assert.equal(s.bank.lana, bank);
    assert.equal(s.deck.length, deck);
  }
});

/* ---------- Preparación ---------- */

test("la isla no se ve hasta que alguien la arma", () => {
  const m = match();
  assert.deepEqual([m.view("p1").tiles, m.view("p1").harbors, m.view("p1").bandit], [[], [], -1]);
  assert.deepEqual(m.active(), ["p1", "p2", "p3"]);
  m.play("p2", { type: "armar" });
  assert.equal(m.view("p1").tiles.length, 19);
  assert.equal(m.state.phase, "sorteo");
});

test("cada uno tira para empezar, se puede tirar por otro y el empate se repite", () => {
  let ties = 0;
  for (let i = 0; i < 40; i++) {
    const m = match(4, {}, "sorteo" + i);
    m.play("p1", { type: "armar" });
    m.play("p1", { type: "tirar" });
    m.reject("p1", { type: "tirar" }, "dados");
    m.play("p1", { type: "tirar", player: "p2" });
    while (m.state.phase === "sorteo") {
      const before = m.state;
      m.play(before.draw.waiting[0]!, { type: "tirar" });
      const tie = events(m, "desempate")[0];
      if (!tie) continue;
      ties++;
      assert.ok(tie.players.length > 1);
      assert.deepEqual(m.state.draw.waiting, tie.players);
    }
    const { starter, draw, order } = m.state;
    for (const p of order) if (draw.dice[p] && p !== starter) assert.ok(draw.dice[p]![0] + draw.dice[p]![1] < draw.dice[starter]![0] + draw.dice[starter]![1]);
  }
  assert.ok(ties > 0);
});

test("se funda en ronda de ida y vuelta, y el segundo pueblo da sus cartas", () => {
  const m = match(4);
  m.play("p1", { type: "armar" });
  while (m.state.phase === "sorteo") m.play(m.state.draw.waiting[0]!, { type: "tirar" });
  const turns: string[] = [];
  for (let i = 0; i < 8; i++) {
    const p = m.state.turn;
    turns.push(p);
    m.reject(p, { type: "construir", piece: "camino", at: 0 }, "lugar");
    const at = openCorners(m.state).find((c) => shapeOf("chica").corners[c]!.hexes.length === 3 && !shapeOf("chica").corners[c]!.hexes.includes(m.state.bandit))!;
    m.play(p, { type: "construir", piece: "pueblo", at });
    assert.equal(countCards(m.state.hands[p]!), i < 4 ? 0 : 3);
    const { edges, near } = shapeOf("chica").corners[at]!;
    m.reject(p, { type: "construir", piece: "pueblo", at: near[0]! }, "lugar");
    assert.deepEqual(spots(m.state, p, "camino"), edges);
    m.play(p, { type: "construir", piece: "camino", at: edges[0]! });
  }
  assert.deepEqual(turns.slice(4), turns.slice(0, 4).reverse());
  assert.deepEqual([m.state.phase, m.state.turn, m.state.round], ["tirar", m.state.starter, 1]);
});

/* ---------- Producción ---------- */

test("el número da 1 carta al pueblo y 2 a la ciudad, menos donde está el bandido", () => {
  // El 12 está en un solo terreno de la isla chica.
  const hex = fixedIsland("chica").tiles.findIndex((t) => t.number === 12);
  const [a, , b] = shapeOf("chica").hexes[hex]!.corners;
  const start = (bandit?: number) => table((s) => {
    s.phase = "tirar";
    town(s, "p1", a!);
    town(s, "p2", b!, true);
    if (bandit !== undefined) s.bandit = bandit;
  });
  const m = start();
  rollTotal(m, "p1", 12);
  assert.equal(m.state.hands.p1!.piedra, 1);
  assert.equal(m.state.hands.p2!.piedra, 2);
  assert.equal(m.state.bank.piedra, 16);
  const blocked = start(hex);
  rollTotal(blocked, "p1", 12);
  assert.equal(countCards(blocked.state.hands.p2!), 0);
});

test("si el banco no alcanza no cobra nadie, salvo que sea para uno solo", () => {
  const hex = fixedIsland("chica").tiles.findIndex((t) => t.number === 12);
  const [a, , b] = shapeOf("chica").hexes[hex]!.corners;
  for (const [other, p1, p2] of [["p2", 0, 0], ["p1", 2, 0]] as const) {
    const m = table((s) => {
      s.phase = "tirar";
      town(s, "p1", a!, true);
      town(s, other, b!);
      deal(s, "p3", { piedra: 17 });
    });
    rollTotal(m, "p1", 12);
    assert.deepEqual([m.state.hands.p1!.piedra, m.state.hands.p2!.piedra], [p1, p2]);
    assert.deepEqual(events(m, "cosecha")[0]!.short, ["piedra"]);
  }
});

/* ---------- El 7 y el bandido ---------- */

test("con un 7 devuelven la mitad los que tienen más de 7, y después se mueve el bandido", () => {
  const m = table((s) => {
    s.phase = "tirar";
    deal(s, "p1", { madera: 7 });
    deal(s, "p2", { lana: 5, trigo: 4 });
    deal(s, "p3", { ladrillo: 8 });
  });
  rollTotal(m, "p1", 7);
  assert.deepEqual(m.state.owed, { p2: 4, p3: 4 });
  assert.deepEqual(m.active().sort(), ["p2", "p3"]);
  m.reject("p1", { type: "bandido", hex: 0 }, "fase");
  m.reject("p2", { type: "descartar", cards: cardsOf({ lana: 3 }) }, "descarte");
  m.reject("p2", { type: "descartar", cards: cardsOf({ madera: 4 }) }, "descarte");
  m.reject("p2", { type: "descartar", cards: { ...noCards(), lana: 5, trigo: -1 } }, "descarte");
  m.play("p2", { type: "descartar", cards: cardsOf({ lana: 4 }) });
  // Alguien descarta por el que no está.
  m.play("p1", { type: "descartarPor", player: "p3" });
  assert.equal(m.state.hands.p3!.ladrillo, 4);
  assert.equal(m.state.phase, "bandido");
  m.reject("p1", { type: "bandido", hex: m.state.bandit }, "lugar");
  m.play("p1", { type: "bandido", hex: 0 });
  assert.equal(m.state.phase, "jugar", "sin vecinos no hay robo");
});

test("el robo es a un vecino con cartas, y qué carta es lo ven solo ellos dos", () => {
  const [a, , b, , c] = shapeOf("chica").hexes[0]!.corners;
  const m = table((s) => {
    Object.assign(s, { phase: "bandido", resume: "jugar" });
    town(s, "p1", a!);
    town(s, "p2", b!);
    town(s, "p3", c!);
    deal(s, "p2", { trigo: 2 });
  });
  assert.deepEqual(neighborsOf(m.state, 0), ["p1", "p2", "p3"]);
  m.play("p1", { type: "bandido", hex: 0 });
  assert.deepEqual(m.state.victims, ["p2"]);
  m.reject("p1", { type: "robar", from: "p3", slot: 0 }, "robo");
  m.reject("p1", { type: "robar", from: "p2", slot: 2 }, "robo");
  m.play("p1", { type: "robar", from: "p2", slot: 1 });
  assert.deepEqual([m.state.hands.p1!.trigo, m.state.hands.p2!.trigo], [1, 1]);
  const seen = (p: string | null) => (m.view(p).events[0] as { resource: Resource | null }).resource;
  assert.deepEqual([seen("p1"), seen("p2"), seen("p3"), seen(null)], ["trigo", "trigo", null, null]);
});

/* ---------- Construir ---------- */

test("construir cuesta cartas, respeta la distancia y pide un camino propio", () => {
  const { corners, edges } = shapeOf("chica");
  const home = shapeOf("chica").hexes[9]!.corners[0]!;
  const road = corners[home]!.edges[0]!;
  const next = edges[road]!.a === home ? edges[road]!.b : edges[road]!.a;
  const m = table((s) => {
    town(s, "p1", home);
    deal(s, "p1", { madera: 3, ladrillo: 3, lana: 1, trigo: 3, piedra: 3 });
  });
  const second = corners[next]!.edges.find((e) => e !== road)!;
  const far = edges[second]!.a === next ? edges[second]!.b : edges[second]!.a;
  m.reject("p1", { type: "construir", piece: "camino", at: second }, "lugar");
  m.play("p1", { type: "construir", piece: "camino", at: road });
  m.reject("p1", { type: "construir", piece: "pueblo", at: next }, "lugar");
  m.play("p1", { type: "construir", piece: "camino", at: second });
  m.play("p1", { type: "construir", piece: "pueblo", at: far });
  m.play("p1", { type: "construir", piece: "ciudad", at: home });
  assert.equal(countCards(m.state.hands.p1!), 0);
  assert.deepEqual(piecesUsed(m.state, "p1"), { camino: 2, pueblo: 1, ciudad: 1 });
  m.reject("p1", { type: "construir", piece: "camino", at: corners[far]!.edges.find((e) => e !== second)! }, "cartas");
});

test("no se construye sin piezas, y un pueblo ajeno corta el paso", () => {
  const { path, joints } = coastPath("chica", 0, 4);
  const m = table((s) => {
    s.roads[path[0]!] = s.roads[path[1]!] = "p1";
    town(s, "p2", joints[1]!);
    deal(s, "p1", { madera: 5, ladrillo: 5 });
  });
  assert.ok(!spots(m.state, "p1", "camino").includes(path[2]!));
  m.reject("p1", { type: "construir", piece: "camino", at: path[2]! }, "lugar");
  patch(m, (s) => coastPath("chica", 8, 13).path.forEach((e) => (s.roads[e] = "p1")));
  assert.deepEqual(spots(m.state, "p1", "camino"), []);
});

/* ---------- Ruta más larga ---------- */

test("la ruta cuenta el tramo seguido más largo, sin ramas, y un pueblo ajeno la parte", () => {
  const { path, joints } = coastPath("chica", 0, 6);
  const m = table((s) => path.forEach((e) => (s.roads[e] = "p1")));
  assert.equal(longestRoute(m.state, "p1"), 6);
  const inland = joints.map((c) => shapeOf("chica").corners[c]!.edges.find((e) => shapeOf("chica").edges[e]!.hexes.length === 2)).find((e) => e !== undefined)!;
  patch(m, (s) => (s.roads[inland] = "p1"));
  assert.equal(longestRoute(m.state, "p1"), 6);
  patch(m, (s) => town(s, "p1", joints[2]!));
  assert.equal(longestRoute(m.state, "p1"), 6, "el propio no corta");
  patch(m, (s) => town(s, "p2", joints[2]!));
  assert.equal(longestRoute(m.state, "p1"), 3);
  // Una vuelta completa a un terreno son 6.
  const ring = table((s) => shapeOf("chica").hexes[9]!.edges.forEach((e) => (s.roads[e] = "p2")));
  assert.equal(longestRoute(ring.state, "p2"), 6);
});

test("el premio de la ruta pide 5, cambia solo si la superan y se pierde si la cortan", () => {
  const [a, b] = [coastPath("chica", 0, 7), coastPath("chica", 12, 8)];
  const m = table((s) => {
    a.path.slice(0, 4).forEach((e) => (s.roads[e] = "p1"));
    b.path.slice(0, 4).forEach((e) => (s.roads[e] = "p2"));
    deal(s, "p1", { madera: 5, ladrillo: 5 });
    deal(s, "p2", { madera: 5, ladrillo: 5 });
  });
  const build = (p: string, at: number) => {
    patch(m, (s) => Object.assign(s, { turn: p, phase: "jugar" }));
    m.play(p, { type: "construir", piece: "camino", at });
  };
  assert.equal(m.state.prizes.ruta, null);
  build("p1", a.path[4]!);
  assert.equal(m.state.prizes.ruta, "p1");
  build("p2", b.path[4]!);
  assert.equal(m.state.prizes.ruta, "p1", "con empate la conserva");
  build("p2", b.path[5]!);
  assert.equal(m.state.prizes.ruta, "p2");
  assert.deepEqual(events(m, "premio"), [{ type: "premio", prize: "ruta", player: "p2", before: "p1" }]);
  // p3 corta la de p2 al medio: vuelve a p1, que tiene 5.
  const inland = (c: number) => shapeOf("chica").corners[c]!.edges.find((e) => !b.path.includes(e));
  const cut = b.joints.slice(1, 4).find((c) => inland(c) !== undefined)!;
  patch(m, (s) => {
    Object.assign(s, { turn: "p3", phase: "jugar" });
    s.roads[inland(cut)!] = "p3";
    deal(s, "p3", { madera: 1, ladrillo: 1, lana: 1, trigo: 1 });
  });
  m.play("p3", { type: "construir", piece: "pueblo", at: cut });
  assert.equal(m.state.prizes.ruta, "p1");
});

/* ---------- Cartas de desarrollo ---------- */

const holding = (kind: State["cards"][string][number]["kind"], f: (s: State) => void = () => {}) =>
  table((s) => {
    s.cards.p1 = [{ kind, turn: 1 }];
    f(s);
  });

test("la carta comprada se usa recién en otro turno, de a una, y solo la ve quien la compró", () => {
  const m = table((s) => {
    deal(s, "p1", { lana: 2, trigo: 2, piedra: 2 });
    s.deck = ["guardia", "guardia"];
  });
  m.play("p1", { type: "comprar" });
  assert.equal((m.view("p1").events[0] as { kind: string }).kind, "guardia");
  assert.equal((m.view("p2").events[0] as { kind: null }).kind, null);
  assert.equal(m.view("p2").cardCount.p1, 1);
  m.reject("p1", { type: "guardia" }, "carta");
  patch(m, (s) => (s.cards.p1 = [{ kind: "guardia", turn: 1 }, { kind: "guardia", turn: 2 }, { kind: "guardia", turn: s.turns }]));
  m.play("p1", { type: "guardia" });
  m.play("p1", { type: "bandido", hex: 0 });
  m.reject("p1", { type: "guardia" }, "carta");
  assert.deepEqual(m.state.cards.p1!.map((c) => c.turn), [2, 7], "usa la más vieja");
});

test("la guardia mueve al bandido, también antes de tirar, y con 3 da el premio", () => {
  const m = holding("guardia", (s) => {
    s.phase = "tirar";
    Object.assign(s.guards, { p1: 2, p2: 3 });
    s.prizes.guardia = "p2";
  });
  m.play("p1", { type: "guardia" });
  assert.equal(m.state.prizes.guardia, "p2", "con empate no cambia");
  m.play("p1", { type: "bandido", hex: 0 });
  assert.equal(m.state.phase, "tirar");
  patch(m, (s) => {
    s.played = false;
    s.cards.p1 = [{ kind: "guardia", turn: 1 }];
  });
  m.play("p1", { type: "guardia" });
  assert.equal(m.state.prizes.guardia, "p1");
});

test("la cuadrilla pone dos caminos gratis y se puede cortar antes", () => {
  const start = () => holding("cuadrilla", (s) => town(s, "p1", shapeOf("chica").hexes[9]!.corners[0]!));
  const m = start();
  m.play("p1", { type: "cuadrilla" });
  for (let i = 0; i < 2; i++) m.play("p1", { type: "construir", piece: "camino", at: spots(m.state, "p1", "camino")[0]! });
  assert.equal(m.state.phase, "jugar");
  assert.equal(piecesUsed(m.state, "p1").camino, 2);
  const n = start();
  n.play("p1", { type: "cuadrilla" });
  n.reject("p1", { type: "terminar" }, "fase");
  n.play("p1", { type: "saltar" });
  assert.equal(n.state.phase, "jugar");
  holding("cuadrilla").reject("p1", { type: "cuadrilla" }, "carta");
});

test("buen año da dos cartas del banco y el bando junta un recurso de todos", () => {
  const m = holding("cosecha");
  m.reject("p1", { type: "cosecha", cards: ["trigo"] }, "carta");
  m.play("p1", { type: "cosecha", cards: ["trigo", "trigo"] });
  assert.deepEqual([m.state.hands.p1!.trigo, m.state.bank.trigo], [2, 17]);
  const b = holding("bando", (s) => {
    deal(s, "p1", { lana: 1 });
    deal(s, "p2", { lana: 3, trigo: 1 });
    deal(s, "p3", { lana: 2 });
  });
  b.play("p1", { type: "bando", resource: "lana" });
  assert.equal(b.state.hands.p1!.lana, 6);
  assert.deepEqual([b.state.hands.p2, countCards(b.state.hands.p3!)], [cardsOf({ trigo: 1 }), 0]);
  holding("monumento").reject("p1", { type: "guardia" }, "carta");
});

/* ---------- Comercio ---------- */

test("con el banco es 4 por 1, y con puerto 3 por 1 o 2 por 1 de lo suyo", () => {
  const m = table((s) => deal(s, "p1", { madera: 4, lana: 3, trigo: 2 }));
  const { edges } = shapeOf("chica");
  const harbor = (kind: string) => edges[m.state.harbors.find((h) => h.kind === kind)!.edge]!.a;
  m.reject("p1", { type: "banco", give: "lana", get: "piedra" }, "comercio");
  m.play("p1", { type: "banco", give: "madera", get: "piedra" });
  patch(m, (s) => town(s, "p1", harbor("todo")));
  assert.equal(rates(m.state, "p1").lana, 3);
  m.play("p1", { type: "banco", give: "lana", get: "piedra" });
  patch(m, (s) => town(s, "p1", harbor("trigo"), true));
  assert.deepEqual(rates(m.state, "p1"), cardsOf({ madera: 3, ladrillo: 3, lana: 3, trigo: 2, piedra: 3 }));
  m.play("p1", { type: "banco", give: "trigo", get: "piedra" });
  assert.deepEqual(m.state.hands.p1, cardsOf({ piedra: 3 }));
  patch(m, (s) => deal(s, "p2", { ladrillo: 19 }));
  patch(m, (s) => deal(s, "p1", { trigo: 2 }));
  m.reject("p1", { type: "banco", give: "trigo", get: "ladrillo" }, "comercio");
});

test("solo ofrece quien tiene el turno; los demás contestan y él elige con quién cierra", () => {
  const m = table((s) => {
    deal(s, "p1", { piedra: 2 });
    deal(s, "p2", { trigo: 3 });
    deal(s, "p3", { trigo: 4 });
  }, 4);
  const [give, want] = [cardsOf({ piedra: 2 }), cardsOf({ trigo: 3 })];
  m.reject("p2", { type: "ofrecer", give: cardsOf({ trigo: 1 }), want: cardsOf({ piedra: 1 }) }, "turno");
  m.reject("p1", { type: "ofrecer", give, want: noCards() }, "comercio");
  m.reject("p1", { type: "ofrecer", give, want: cardsOf({ piedra: 1 }) }, "comercio");
  m.reject("p1", { type: "ofrecer", give: cardsOf({ piedra: 3 }), want }, "comercio");
  m.play("p1", { type: "ofrecer", give, want });
  assert.deepEqual(m.active(), ["p1", "p2", "p3", "p4"]);
  m.reject("p4", { type: "responder", accept: true }, "comercio");
  m.play("p4", { type: "responder", accept: false });
  m.reject("p1", { type: "cerrar", player: "p2" }, "comercio");
  m.play("p2", { type: "responder", accept: true });
  m.play("p3", { type: "responder", accept: true });
  m.play("p1", { type: "cerrar", player: "p3" });
  assert.deepEqual([m.state.hands.p1, m.state.hands.p3], [want, cardsOf({ trigo: 1, piedra: 2 })]);
  assert.equal(m.state.offer, null);
  m.reject("p2", { type: "responder", accept: true }, "comercio");
});

test("la oferta se cae si quien ofrece hace otra cosa, y antes de tirar no se comercia", () => {
  const m = table((s) => deal(s, "p1", { lana: 1, madera: 4 }));
  m.play("p1", { type: "ofrecer", give: cardsOf({ lana: 1 }), want: cardsOf({ trigo: 1 }) });
  m.play("p1", { type: "banco", give: "madera", get: "piedra" });
  assert.equal(m.state.offer, null);
  m.play("p1", { type: "terminar" });
  assert.equal(m.state.turn, "p2", "sin ronda extra de construcción");
  patch(m, (s) => deal(s, "p2", { lana: 1 }));
  m.reject("p2", { type: "ofrecer", give: cardsOf({ lana: 1 }), want: cardsOf({ trigo: 1 }) }, "fase");
});

/* ---------- Ganar ---------- */

test("se gana con 10 en el turno propio, contando los monumentos escondidos", () => {
  const { corners } = shapeOf("chica");
  const far: number[] = [];
  corners.forEach((_, c) => far.every((x) => x !== c && !corners[x]!.near.includes(c)) && far.push(c));
  const m = table((s) => {
    s.turn = "p3";
    far.slice(0, 4).forEach((c) => town(s, "p1", c, true));
    s.cards.p1 = [{ kind: "monumento", turn: 1 }, { kind: "monumento", turn: 2 }];
  });
  assert.equal(m.view("p2").monuments, null);
  m.play("p3", { type: "terminar" });
  assert.equal(m.state.phase, "fin");
  const st = m.status();
  assert.ok(st.phase === "over" && st.ranking[0]![0] === "p1" && st.scores!.p1 === 10);
  assert.equal(m.view("p2").monuments!.p1, 2);
  // En el turno de otro no alcanza.
  const n = table((s) => {
    s.turn = "p2";
    far.slice(0, 5).forEach((c) => town(s, "p1", c, true));
    deal(s, "p2", { lana: 4 });
  });
  n.play("p2", { type: "banco", give: "lana", get: "trigo" });
  assert.equal(n.state.phase, "jugar");
});

/* ---------- Partidas enteras ---------- */

test("rechaza jugadas rotas sin romperse", () => {
  const m = table();
  for (const bad of [null, 3, {}, { type: "nada" }, { type: "construir", piece: "torre", at: 1 }, { type: "construir", piece: "camino", at: "x" }, { type: "ofrecer" }, { type: "bando" }, { type: "banco", give: "oro", get: "lana" }]) m.reject("p1", bad as unknown as Move);
});

for (const n of [3, 4, 5, 6])
  test(`partidas enteras de ${n}: terminan, no se pierden cartas y nadie ve lo ajeno`, () => {
    for (const [seed, tablero] of [["a", "azar"], ["b", "azar"], ["c", "fijo"]] as const) {
      const m = playRandom<State, Move, View>(game, {
        players: makePlayers(n, COLORS), seed, options: { tablero }, maxMoves: 6000, retries: 1,
        choose: (v, p, _s, rng) => botMove(v, p, rng),
        after: (x) => {
          const s = x.state;
          for (const r of RESOURCES) {
            assert.equal(s.bank[r] + s.order.reduce((a, p) => a + s.hands[p]![r], 0), SUPPLY[s.size].bank);
            assert.ok(s.bank[r] >= 0 && s.order.every((p) => s.hands[p]![r] >= 0));
          }
          for (const p of s.order) {
            const u = piecesUsed(s, p);
            assert.ok(u.camino <= 15 && u.pueblo <= 5 && u.ciudad <= 4);
          }
          const other = x.view(null);
          assert.equal(other.me, null);
          for (const secret of ["hands", "cards", "deck"]) assert.ok(!(secret in other));
        },
      });
      m.checkDeterministic(game);
      console.log(`  ${n} jugadores, ${seed}: ${m.seq} jugadas, ${m.state.round} rondas`);
    }
  });
