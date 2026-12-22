import { test } from "node:test";
import assert from "node:assert/strict";
import { makePlayers, TestMatch } from "@boardgames/testing";
import { botMove } from "../logic/bot.ts";
import game, { type Move } from "../logic/game.ts";
import { COLORS, type State, type View } from "../logic/state.ts";
import { planEffect } from "./effects.ts";

test("en partidas enteras cada jugada se anima y termina como quedó la isla, sin mostrar lo secreto", () => {
  const seen = new Set<string>();
  for (const [i, seed] of ["ea", "eb", "ec", "ed"].entries()) {
    const m = new TestMatch<State, Move, View>(game, { players: makePlayers(3 + i, COLORS), seed, options: { tablero: "azar" } });
    for (let n = 0; n < 20000 && !m.isOver(); n++) {
      const p = m.active().at(-1)!;
      const before = { mine: m.view(p), other: m.view(null) };
      m.play(p, botMove(before.mine, p, m.random));
      const after = m.view(null);
      const steps = planEffect(before.other, after);
      const own = planEffect(before.mine, m.view(p));
      // Lo único que no frena la mesa es una oferta, su respuesta o sacarla.
      const quiet = after.events.every((e) => ["oferta", "respuesta"].includes(e.type));
      if (!quiet) assert.ok(steps, after.events.map((e) => e.type).join());
      for (const s of steps ?? []) {
        seen.add(s.type === "cartel" ? "cartel " + s.notice.kind : s.type);
        if (s.type === "robo") assert.equal(s.event.resource, null);
        if (s.type === "compra") assert.equal(s.event.kind, null);
      }
      for (const s of own ?? []) {
        if (s.type === "robo") assert.ok(s.event.resource);
        if (s.type === "compra") assert.ok(s.event.kind);
      }
      const last = steps?.at(-1);
      if (last?.type === "cartel" || last?.type === "victoria") {
        assert.deepEqual(last.map.roads, after.roads);
        assert.deepEqual(last.map.towns, after.towns);
        assert.equal(last.map.bandit, after.bandit);
      }
      // Cada turno que empieza tiene su cartel.
      if (after.turns !== before.other.turns && after.phase === "tirar") assert.ok(last?.type === "cartel" && last.notice.kind === "turno" && last.notice.player === after.turn);
    }
    assert.ok(m.isOver());
  }
  for (const t of ["armado", "sorteo", "ronda", "cartel turno", "cartel siete", "cartel premio", "construir", "dados", "cosecha", "descarte", "bandido", "robo", "compra", "carta", "recibe", "banco", "trueque", "victoria"]) assert.ok(seen.has(t), "no pasó: " + t);
});
