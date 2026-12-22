// Los dados: el sorteo para ver quién empieza y la tirada de cada turno.
import { useEffect, useState } from "react";
import * as m from "motion/react-m";
import type { GameEvent } from "../logic/state.ts";
import { inkOn, PLAYER_COLORS } from "./colors.ts";
import { THROW, useTimeout } from "./timing.ts";

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
/** Un dado de hueso; el segundo, de madera oscura. */
export function Die({ n, dark = false }: { n: number | null; dark?: boolean }) {
  return (
    <svg className="die" viewBox="-34 -34 68 72" aria-hidden="true">
      <rect x={-30} y={-25} width={60} height={60} rx={13} fill={dark ? "#4b2413" : "#b9a77c"} />
      <rect x={-30} y={-30} width={60} height={60} rx={13} fill={dark ? "#96502c" : "#fff6de"} stroke={dark ? "#3a1a0c" : "#6b5532"} strokeWidth={2} />
      {n ? PIPS[n]!.map(([x, y], i) => <circle key={i} cx={x * 15} cy={y * 15} r={5.8} fill={dark ? "#ffeec7" : "#8c1f18"} />) : <text y={11} textAnchor="middle" fontSize={32} fontWeight={800} fill={dark ? "#ffeec7" : "#b9a77c"}>?</text>}
    </svg>
  );
}

/** Dos dados que ruedan desde un costado hasta el medio y muestran el total. */
export function DiceThrow({ dice, name, color, stepKey, onEnd }: { dice: [number, number]; name: string; color: string; stepKey: string; onEnd: () => void }) {
  useTimeout(onEnd, THROW.total, stepKey);
  // Mientras ruedan van cambiando de cara.
  const [spin, setSpin] = useState(0);
  const stopped = spin >= 11;
  useEffect(() => {
    if (stopped) return;
    const t = setTimeout(() => setSpin(spin + 1), (THROW.stop * 1000) / 11);
    return () => clearTimeout(t);
  }, [spin, stopped]);
  const total = dice[0] + dice[1];
  return (
    <m.div className="scene throw-scene" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: THROW.total, times: [0, 0.08, 0.9, 1] }}>
      <p className="scene-head tag" style={{ background: PLAYER_COLORS[color], color: inkOn(color) }}>{name}</p>
      <div className="dice">
        {dice.map((n, i) => (
          <m.div key={i} initial={{ x: -260 - i * 70, y: 90 - i * 60, rotate: -620 + i * 90 }} animate={{ x: [null, -90 + i * 40, 0], y: [null, -70 + i * 50, 0], rotate: i ? 8 : -10 }} transition={{ duration: THROW.stop, ease: "easeOut" }}>
            <Die n={stopped ? n : ((spin * (i ? 5 : 1) + n + i) % 6) + 1} dark={i === 1} />
          </m.div>
        ))}
      </div>
      <m.b className={"dice-total" + (total === 7 ? " seven" : "")} initial={{ scale: 0 }} animate={{ scale: [0, 1.4, 1] }} transition={{ delay: THROW.stop, duration: 0.35 }}>{total}</m.b>
    </m.div>
  );
}

/** Segundos que se espera a alguien antes de ofrecer tirar por él. */
const PATIENCE = 10;
export const list = (names: string[]) => (names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " y " + names.at(-1));

/** true cuando pasaron `seconds` sin que cambie `key`. */
export function useLate(key: string, seconds: number): boolean {
  const [late, setLate] = useState<string | null>(null);
  useEffect(() => {
    setLate(null);
    const t = setTimeout(() => setLate(key), seconds * 1000);
    return () => clearTimeout(t);
  }, [key, seconds]);
  return late === key;
}

interface DrawProps {
  order: string[];
  draw: Record<string, [number, number]>;
  waiting: string[];
  throwing: Extract<GameEvent, { type: "sorteo" }> | null;
  round: { why: "desempate" | "empieza"; players: string[] } | null;
  me: string | null;
  busy: boolean;
  nameOf: (p: string) => string;
  colorOf: (p: string) => string;
  onThrow: (player?: string) => void;
  seconds: number | null;
  stepKey: string;
  onEnd: () => void;
}

/** ¿Quién empieza? Tiran todos y queda a la vista lo que sacó cada uno. */
export function DrawScene({ order, draw, waiting, throwing, round, me, busy, nameOf, colorOf, onThrow, seconds, stepKey, onEnd }: DrawProps) {
  useTimeout(onEnd, seconds, stepKey);
  const late = useLate(waiting.join(), PATIENCE);
  const names = round ? list(round.players.map(nameOf)) : "";
  return (
    <m.div className="scene" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
      <p className="scene-head big">¿Quién empieza? El más alto</p>
      <ul className="draw">
        {order.map((p) => {
          const dice = draw[p];
          const now = throwing?.player === p;
          return (
            <li key={p} className={round?.players.includes(p) ? "best" : ""}>
              <span className="tag" style={{ background: PLAYER_COLORS[colorOf(p)], color: inkOn(colorOf(p)) }}>{nameOf(p)}</span>
              <span className="dice">
                {[0, 1].map((i) => (
                  <m.span key={now ? stepKey + i : i} initial={now ? { y: -90, rotate: -400, opacity: 0 } : false} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.6, ease: "easeOut" }}><Die n={dice?.[i] ?? null} dark={i === 1} /></m.span>
                ))}
              </span>
              <b>{dice ? dice[0] + dice[1] : "·"}</b>
            </li>
          );
        })}
      </ul>
      <div className="scene-action">
        {round ? <p className="scene-head">{round.why === "empieza" ? `Empieza ${names}` : `Empate: tiran de nuevo ${names}`}</p>
          : seconds !== null ? null
          : me && waiting.includes(me) ? <button className="throw" disabled={busy} onClick={() => onThrow()}>🎲 Tirar los dados</button>
          : (
            <>
              <p className="small">{waiting.length > 1 ? "Faltan tirar" : "Falta tirar"}: {list(waiting.map(nameOf))}</p>
              {me && late && waiting.map((p) => <button key={p} className="soft" disabled={busy} onClick={() => onThrow(p)}>Tirar por {nameOf(p)}</button>)}
            </>
          )}
      </div>
    </m.div>
  );
}
