// Lo que se ve grande sobre la isla: carteles, cartas que se muestran, robos,
// cambios y el festejo del final.
import { useEffect, useState, type ReactNode } from "react";
import * as m from "motion/react-m";
import { RESOURCES, type Resource } from "../logic/board.ts";
import { CARD_NAMES } from "../logic/game.ts";
import { piecesUsed, type Cards, type GameEvent, type View } from "../logic/state.ts";
import { inkOn, PLAYER_COLORS, RESOURCE_NAMES } from "./colors.ts";
import { CARD_TEXT, DevCardFace } from "./DevCards.tsx";
import type { Notice, Step } from "./effects.ts";
import { scatter } from "./geometry.ts";
import { City, ResourceCard, Village } from "./Pieces.tsx";
import { SECONDS, useTimeout } from "./timing.ts";

type Of<T extends GameEvent["type"]> = Extract<GameEvent, { type: T }>;
export interface Who {
  me: string | null;
  nameOf: (p: string) => string;
  colorOf: (p: string) => string;
}
type Timed = Who & { stepKey: string; onEnd: () => void };

export const Tag = ({ p, nameOf, colorOf }: { p: string } & Pick<Who, "nameOf" | "colorOf">) => <span className="tag" style={{ background: PLAYER_COLORS[colorOf(p)], color: inkOn(colorOf(p)) }}>{nameOf(p)}</span>;
/** Un montón de cartas de recursos, una al lado de la otra. */
export function Cards({ cards }: { cards: Partial<Cards> }) {
  return <span className="cards">{RESOURCES.flatMap((r) => Array.from({ length: cards[r] ?? 0 }, (_, i) => <ResourceCard key={r + i} kind={r} />))}</span>;
}

/* ---------- Carteles ---------- */

export function Banner({ notice: n, me, nameOf, colorOf, stepKey, onEnd }: Timed & { notice: Notice }) {
  const seconds = SECONDS[n.kind];
  useTimeout(onEnd, seconds, stepKey);
  const player = n.kind === "premio" ? n.event.player! : n.player;
  const color = n.kind === "siete" ? "#3a2b4d" : PLAYER_COLORS[colorOf(player)];
  return (
    <m.div className="banner-layer" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: seconds, times: [0, 0.1, 0.88, 1] }}>
      <m.div className={"banner " + n.kind} style={{ background: color, color: n.kind === "siete" ? "#fff" : inkOn(colorOf(player)) }} role="status" initial={{ x: "-60%", scaleY: 0.4 }} animate={{ x: ["-60%", "0%", "0%", "50%"], scaleY: [0.4, 1, 1, 1] }} transition={{ duration: seconds, times: [0, 0.16, 0.86, 1], ease: "easeOut" }}>
        <m.div className="banner-body" initial={{ scale: 0.7 }} animate={{ scale: [0.7, 1.1, 1] }} transition={{ duration: 0.45, delay: 0.1 }}><Content n={n} me={me} nameOf={nameOf} colorOf={colorOf} /></m.div>
      </m.div>
    </m.div>
  );
}
function Content({ n, me, nameOf }: Who & { n: Notice }) {
  switch (n.kind) {
    case "turno":
      return <><b>{n.player === me ? "¡Tu turno!" : `Turno de ${nameOf(n.player)}`}</b><span>{n.founding ? "🏠 Un pueblo y su camino" : "🎲 A tirar los dados"}</span></>;
    case "siete": {
      const owed = Object.keys(n.owed);
      const mine = me ? n.owed[me] : undefined;
      return <><b>¡Siete! Anda suelto el bandido</b><span>{mine ? `Tenés que devolver ${mine} cartas` : owed.length ? `${owed.length === 1 ? "Devuelve" : "Devuelven"} la mitad: ${owed.map(nameOf).join(", ")}` : "Nadie tiene cartas de más"}</span></>;
    }
    case "premio": {
      const { prize, player, before } = n.event;
      return <><b>{prize === "ruta" ? "🛤️ La ruta más larga" : "🛡️ La guardia mayor"}</b><span>{player === me ? "Es tuya" : `Es de ${nameOf(player!)}`}{before ? `, que se la saca a ${before === me ? "vos" : nameOf(before)}` : ""}: +2 puntos</span></>;
    }
  }
}

/* ---------- Escenas ---------- */

function Stage({ name, stepKey, onEnd, seconds, children }: { name: string; stepKey: string; onEnd: () => void; seconds: number; children: ReactNode }) {
  useTimeout(onEnd, seconds, stepKey);
  return <m.div className={"scene " + name} role="status" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: seconds, times: [0, 0.1, 0.9, 1] }}>{children}</m.div>;
}

/** Una carta que sale dada vuelta y se da vuelta, si se puede ver. */
function Flip({ back, front, delay = 0.45 }: { back: ReactNode; front: ReactNode | null; delay?: number }) {
  return (
    <m.div className="flip" initial={{ rotateY: 0 }} animate={{ rotateY: front ? 180 : 0 }} transition={{ delay, duration: 0.45 }}>
      <div className="flip-side">{back}</div>
      {front && <div className="flip-side flip-front">{front}</div>}
    </m.div>
  );
}

/** Dos montones que cruzan de un lado al otro. */
function Swap({ left, right, give, get, seconds }: { left: ReactNode; right: ReactNode; give: ReactNode; get: ReactNode; seconds: number }) {
  const move = (from: number, to: number) => ({ initial: { x: from, opacity: 0 }, animate: { x: [from, from, to, to], opacity: [0, 1, 1, 1] }, transition: { duration: seconds * 0.8, times: [0, 0.2, 0.75, 1] } });
  return (
    <div className="swap">
      <div className="swap-names">{left}<span className="swap-arrows">⇄</span>{right}</div>
      <m.div {...move(-90, 90)}>{give}</m.div>
      <m.div {...move(90, -90)}>{get}</m.div>
    </div>
  );
}

export function StepScene({ step, view, ...w }: Timed & { step: Step; view: View }) {
  const { me, nameOf, colorOf, stepKey, onEnd } = w;
  const tag = (p: string) => <Tag p={p} nameOf={nameOf} colorOf={colorOf} />;
  const stage = { stepKey, onEnd };
  switch (step.type) {
    case "descarte":
      return (
        <Stage name="discard-scene" seconds={SECONDS.descarte} {...stage}>
          <p className="scene-head">{tag(step.event.player)} devuelve {Object.values(step.event.cards).reduce((a, b) => a + b)} cartas</p>
          <div className="cards">
            {RESOURCES.flatMap((r) => Array.from({ length: step.event.cards[r] }, (_, i) => r + i)).map((k, i) => (
              <m.span key={k} initial={{ y: -20, opacity: 0 }} animate={{ y: [-20, 0, 0, 220], opacity: [0, 1, 1, 0], rotate: [0, 0, 0, scatter(i) * 80 - 40] }} transition={{ duration: 1.1, times: [0, 0.2, 0.5, 1], delay: i * 0.03 }}><ResourceCard kind={k.slice(0, -1) as Resource} /></m.span>
            ))}
          </div>
        </Stage>
      );
    case "robo":
      return (
        <Stage name="steal-scene" seconds={SECONDS.robo} {...stage}>
          <p className="scene-head">{tag(step.event.player)} le saca una carta a {tag(step.event.from)}</p>
          <div className="fan">
            {Array.from({ length: step.cards }, (_, i) => {
              const chosen = i === step.event.slot;
              return (
                <m.div key={i} className={"fan-card" + (chosen ? " chosen" : "")} style={{ marginLeft: i ? fanGap(step.cards) : 0 }} initial={{ y: 0 }} animate={chosen ? { y: [0, -34, 12], scale: [1, 1.15, 1.7] } : { opacity: [1, 1, 0.25] }} transition={{ duration: 1, times: [0, 0.4, 1] }}>
                  {chosen ? <Flip delay={0.95} back={<ResourceCard kind={null} />} front={step.event.resource && <ResourceCard kind={step.event.resource} />} /> : <ResourceCard kind={null} />}
                </m.div>
              );
            })}
          </div>
          <p className="scene-head">{step.event.resource ? `Es ${RESOURCE_NAMES[step.event.resource].toLowerCase()}` : "Solo ellos saben cuál es"}</p>
        </Stage>
      );
    case "compra":
      return (
        <Stage name="card-scene" seconds={SECONDS.compra} {...stage}>
          <p className="scene-head">{tag(step.event.player)} compra una carta</p>
          <m.div className="big-card" initial={{ y: 120, scale: 0.4 }} animate={{ y: 0, scale: 1 }} transition={{ duration: 0.4, ease: "easeOut" }}><Flip back={<DevCardFace kind={null} />} front={step.event.kind && <DevCardFace kind={step.event.kind} />} /></m.div>
          <p className="scene-note">{step.event.kind ? CARD_TEXT[step.event.kind] : ""}</p>
        </Stage>
      );
    case "carta":
      return (
        <Stage name="card-scene" seconds={SECONDS.carta} {...stage}>
          <p className="scene-head">{tag(step.event.player)} usa {CARD_NAMES[step.event.kind]}</p>
          <m.div className="big-card" initial={{ scale: 0.3, rotate: -14 }} animate={{ scale: [0.3, 1.15, 1], rotate: 0 }} transition={{ duration: 0.5 }}><Flip delay={0.25} back={<DevCardFace kind={null} />} front={<DevCardFace kind={step.event.kind} />} /></m.div>
          <p className="scene-note">{step.event.resource ? `${RESOURCE_NAMES[step.event.resource]}: todos entregan lo que tengan.` : CARD_TEXT[step.event.kind]}</p>
        </Stage>
      );
    case "recibe": {
      const { player, cards, from } = step.event;
      const n = Object.values(cards).reduce((a, b) => a + b);
      return (
        <Stage name="gain-scene" seconds={SECONDS.recibe} {...stage}>
          <p className="scene-head">{tag(player)} {n ? `se lleva ${n === 1 ? "1 carta" : n + " cartas"}` : "no consigue nada"}</p>
          <m.div initial={{ y: -130, opacity: 0, scale: 0.6 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease: "easeOut" }}><Cards cards={cards} /></m.div>
          {from && <p className="scene-note tags">{Object.keys(from).map((p) => <span key={p}>{tag(p)} −{from[p]}</span>)}</p>}
        </Stage>
      );
    }
    case "banco":
      return (
        <Stage name="swap-scene" seconds={SECONDS.banco} {...stage}>
          <Swap seconds={SECONDS.banco} left={tag(step.event.player)} right={<span className="tag bank">Banco</span>} give={<Cards cards={{ [step.event.give]: step.event.n }} />} get={<Cards cards={{ [step.event.get]: 1 }} />} />
        </Stage>
      );
    case "trueque":
      return (
        <Stage name="swap-scene" seconds={SECONDS.trueque} {...stage}>
          <Swap seconds={SECONDS.trueque} left={tag(step.event.a)} right={tag(step.event.b)} give={<Cards cards={step.event.give} />} get={<Cards cards={step.event.want} />} />
        </Stage>
      );
    case "victoria":
      return <Victory player={step.player} view={view} {...w} />;
    default:
      return null;
  }
}

/** Cuánto se encima cada carta del abanico para que entren todas. */
const fanGap = (n: number) => (n > 5 ? `calc(-1 * var(--fan) * ${(1 - 5 / n).toFixed(2)})` : "0.3rem");

/** Robar: primero a quién y después cuál de sus cartas, dadas vuelta. */
export function StealScene({ victims, count, busy, onSteal, me, nameOf, colorOf }: Who & { victims: string[]; count: Record<string, number>; busy: boolean; onSteal: (from: string, slot: number) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const from = victims.length === 1 ? victims[0]! : picked;
  const w = { me, nameOf, colorOf };
  return (
    <m.div className="scene steal-scene" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      {!from ? (
        <>
          <p className="scene-head big">¿A quién le robás?</p>
          <div className="scene-action">{victims.map((p) => <button key={p} className="victim" style={{ background: PLAYER_COLORS[colorOf(p)], color: inkOn(colorOf(p)) }} onClick={() => setPicked(p)}>{nameOf(p)}<small>{count[p]} {count[p] === 1 ? "carta" : "cartas"}</small></button>)}</div>
        </>
      ) : (
        <>
          <p className="scene-head big">Sacale una carta a <Tag p={from} {...w} /></p>
          <div className="fan">
            {Array.from({ length: count[from]! }, (_, i) => (
              <button key={i} className="fan-card" style={{ marginLeft: i ? fanGap(count[from]!) : 0 }} disabled={busy} aria-label={`Carta ${i + 1}`} onClick={() => onSteal(from, i)}><ResourceCard kind={null} /></button>
            ))}
          </div>
          {victims.length > 1 && <div className="scene-action"><button className="soft" onClick={() => setPicked(null)}>Elegir a otro</button></div>}
        </>
      )}
    </m.div>
  );
}

/* ---------- Final ---------- */

const PAPERS = ["#d0392f", "#2f6fcf", "#f2c230", "#2c9a50", "#a03a78", "#f08a24"];

/** De dónde salieron los puntos de un jugador. */
export function scoreOf(v: View, p: string): { label: string; points: number }[] {
  const used = piecesUsed(v, p);
  const monuments = v.monuments?.[p] ?? 0;
  const one = (n: number, a: string, b: string) => `${n} ${n === 1 ? a : b}`;
  return [
    { label: one(used.pueblo, "pueblo", "pueblos"), points: used.pueblo },
    { label: one(used.ciudad, "ciudad", "ciudades"), points: used.ciudad * 2 },
    { label: "ruta más larga", points: v.prizes.ruta === p ? 2 : 0 },
    { label: "guardia mayor", points: v.prizes.guardia === p ? 2 : 0 },
    { label: one(monuments, "monumento", "monumentos"), points: monuments },
  ].filter((x) => x.points > 0);
}

function Victory({ player, view, nameOf, colorOf, stepKey, onEnd }: Timed & { player: string; view: View }) {
  const color = colorOf(player);
  const rows = scoreOf(view, player);
  // Los puntos se cuentan de a uno.
  const total = rows.reduce((a, r) => a + r.points, 0);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= total) return;
    const t = setTimeout(() => setN(n + 1), n ? 170 : 900);
    return () => clearTimeout(t);
  }, [n, total]);
  return (
    <Stage name="victory" seconds={SECONDS.victoria} stepKey={stepKey} onEnd={onEnd}>
      <svg viewBox="-110 -52 220 76" className="victory-town" aria-hidden="true">
        {[[-78, 0], [78, 0], [-42, 1], [42, 1], [0, 2]].map(([x, big], i) => (
          <m.g key={x} initial={{ y: 90 }} animate={{ y: [90, -8, 0] }} transition={{ delay: 0.15 + i * 0.12, duration: 0.55 }}><g transform={`translate(${x} ${big ? 6 : 10}) scale(${big === 2 ? 1.35 : 1})`}>{big ? <City color={color} /> : <Village color={color} />}</g></m.g>
        ))}
      </svg>
      <m.p className="scene-head big" initial={{ scale: 0 }} animate={{ scale: [0, 1.25, 1] }} transition={{ delay: 0.6, duration: 0.5 }}>🏆 Ganó {nameOf(player)}</m.p>
      <b className="victory-n">{n}<small> puntos</small></b>
      <ul className="victory-rows">{rows.map((r, i) => <m.li key={r.label} initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.9 + i * 0.25 }}><span>{r.label}</span><b>+{r.points}</b></m.li>)}</ul>
      <div className="confetti">
        {Array.from({ length: 60 }, (_, i) => (
          <m.i key={i} style={{ left: `${scatter(i) * 100}%`, background: PAPERS[i % PAPERS.length] }} initial={{ top: "-6%", rotate: 0, x: 0 }} animate={{ top: "106%", rotate: 360 + scatter(i, 0.37) * 720, x: [0, 18, -14, 10] }} transition={{ delay: 0.3 + scatter(i, 0.271) * 2.6, duration: 1.8 + scatter(i, 0.443) * 1.1, ease: "linear" }} />
        ))}
      </div>
    </Stage>
  );
}
