// Lo que se mueve sobre el tablero: piezas que caen, cartas que salen de los
// terrenos y el bandido que cambia de lugar.
import * as m from "motion/react-m";
import { RESOURCES, type Resource, type Size } from "../logic/board.ts";
import { COSTS, type GameEvent } from "../logic/state.ts";
import { banditAt, spotAt } from "./Board.tsx";
import { layoutOf } from "./geometry.ts";
import { Bandit, PieceArt, ResourceArt } from "./Pieces.tsx";
import { DROP, harvest, HOP, useTimeout } from "./timing.ts";

type Of<T extends GameEvent["type"]> = Extract<GameEvent, { type: T }>;

const Chip = ({ kind }: { kind: Resource }) => <><circle r={15} fill="#fff8e6" stroke="#4a3d2c" strokeWidth={2} /><g transform="scale(.62)"><ResourceArt kind={kind} /></g></>;

export function DropPiece({ size, event: e, color, stepKey, onEnd }: { size: Size; event: Of<"construir">; color: string; stepKey: string; onEnd: () => void }) {
  useTimeout(onEnd, DROP, stepKey);
  const l = layoutOf(size);
  const [x, y] = spotAt(l, e.piece, e.at);
  const paid = e.free ? [] : RESOURCES.filter((r) => COSTS[e.piece][r]);
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none">
      {[0, 1, 2, 3, 4, 5].map((i) => <m.circle key={i} r={6} fill="#fff6dd" initial={{ opacity: 0, x: 0, y: 6 }} animate={{ opacity: [0, 0.9, 0], x: Math.cos(i * 1.05) * 40, y: 8 + Math.sin(i * 1.05) * 15, scale: [0.5, 1.5] }} transition={{ delay: 0.32, duration: 0.45 }} />)}
      <g transform={`rotate(${e.piece === "camino" ? l.edge(e.at).angle : 0})`}>
        <m.g initial={{ scale: 2.6, opacity: 0 }} animate={{ scale: [2.6, 1, 1.18, 1], opacity: 1 }} transition={{ duration: 0.55, times: [0, 0.6, 0.8, 1], opacity: { duration: 0.12 } }}><PieceArt piece={e.piece} color={color} /></m.g>
      </g>
      {paid.map((r, i) => <m.g key={r} initial={{ opacity: 0, x: (i - (paid.length - 1) / 2) * 32, y: -26 }} animate={{ opacity: [0, 1, 1, 0], y: [-26, -44, -52, -64] }} transition={{ delay: 0.05, duration: 0.8 }}><Chip kind={r} /></m.g>)}
    </g>
  );
}

export function Harvest({ size, event: e, number, stepKey, onEnd }: { size: Size; event: Of<"cosecha">; number: number | null; stepKey: string; onEnd: () => void }) {
  const l = layoutOf(size);
  const cards = e.gains.flatMap((g) => Array.from({ length: g.n }, (_, k) => ({ ...g, k })));
  const t = harvest(cards.length);
  useTimeout(onEnd, t.total, stepKey);
  // Cuántas cartas llegan a cada cruce, para el "+2" del final.
  const sums = new Map<number, number>();
  for (const g of e.gains) sums.set(g.corner, (sums.get(g.corner) ?? 0) + g.n);
  return (
    <g pointerEvents="none">
      {cards.map((c, i) => {
        const [[x, y], [tx, ty]] = [l.hex(c.hex), l.corner(c.corner)];
        return (
          <m.g key={i} initial={{ x, y, scale: 0, opacity: 0 }} animate={{ x: [x, x, tx], y: [y, y - 34, ty - 10], scale: [0, 1.45, 0.8], opacity: [0, 1, 1, 0] }} transition={{ delay: t.at(i), duration: t.fly, times: [0, 0.4, 1], opacity: { delay: t.at(i), duration: t.fly, times: [0, 0.15, 0.93, 1] } }}>
            <Chip kind={c.resource} />
          </m.g>
        );
      })}
      {[...sums].map(([corner, n]) => {
        const [x, y] = l.corner(corner);
        return <m.text key={corner} className="plus" x={x} y={y - 22} textAnchor="middle" initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: [0, 1, 1, 0], scale: [0.3, 1.2, 1, 1] }} transition={{ delay: t.total - 0.75, duration: 0.75 }}>+{n}</m.text>;
      })}
      {!cards.length && <m.text className="plus calm" x={l.width / 2} y={l.height / 2} textAnchor="middle" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: t.total }}>{e.short.length ? "El banco se quedó sin cartas" : `Nadie recibe con el ${number}`}</m.text>}
    </g>
  );
}

export function BanditHop({ size, event: e, stepKey, onEnd }: { size: Size; event: Of<"bandido">; stepKey: string; onEnd: () => void }) {
  useTimeout(onEnd, HOP + 0.25, stepKey);
  const l = layoutOf(size);
  const [[x, y], [tx, ty]] = [banditAt(l, e.from), banditAt(l, e.to)];
  const steps = [0, 0.25, 0.5, 0.75, 1];
  return (
    <m.g
      pointerEvents="none" initial={{ x, y }}
      animate={{ x: steps.flatMap((k) => (k ? [x + (tx - x) * (k - 0.125), x + (tx - x) * k] : [x])), y: steps.flatMap((k) => (k ? [y + (ty - y) * (k - 0.125) - 30, y + (ty - y) * k] : [y])), rotate: [0, -8, 0, 8, 0, -8, 0, 8, 0] }}
      transition={{ duration: HOP, ease: "linear" }}
    >
      <Bandit />
    </m.g>
  );
}
