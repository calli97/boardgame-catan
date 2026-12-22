// Lo que hace cada jugador: su mano, los botones del turno y el comercio.
import { useState } from "react";
import * as m from "motion/react-m";
import type { UseAnimatedGame } from "@boardgames/react";
import { RESOURCES, type Resource } from "../logic/board.ts";
import { CARD_NAMES, cardError, cardsText, type Move } from "../logic/game.ts";
import { COSTS, countCards, covers, noCards, piecesLeft, rates, spots, type Cards, type Offer, type Piece, type View } from "../logic/state.ts";
import { RESOURCE_NAMES } from "./colors.ts";
import { list, useLate } from "./Dice.tsx";
import type { Effect } from "./effects.ts";
import { ResourceCard, ResourceIcon } from "./Pieces.tsx";
import { Cards as Pile, Tag, type Who } from "./Scenes.tsx";

export type Game = UseAnimatedGame<View, Move, Effect>;
/** Qué está haciendo quien juega. */
export type Mode = Piece | "comercio" | "cosecha" | "bando" | null;

/** Segundos que se espera a quien tiene que devolver cartas. */
const PATIENCE = 30;
const PIECES: { piece: Piece; name: string; icon: string }[] = [{ piece: "camino", name: "Camino", icon: "🛤️" }, { piece: "pueblo", name: "Pueblo", icon: "🏠" }, { piece: "ciudad", name: "Ciudad", icon: "🏰" }];

/** Lo que cuesta algo, con lo que falta en gris. */
export function Cost({ cost, hand }: { cost: Cards; hand: Cards | null }) {
  return (
    <span className="cost" aria-hidden="true">
      {RESOURCES.flatMap((r) => Array.from({ length: cost[r] }, (_, i) => <span key={r + i} className={hand && hand[r] <= i ? "missing" : ""}><ResourceIcon kind={r} /></span>))}
    </span>
  );
}

/** Mi mano: siempre a la vista. Con `pick`, tocar una carta la elige. */
export function Hand({ hand, pick, chosen }: { hand: Cards; pick?: (r: Resource) => void; chosen?: Cards }) {
  return (
    <div className="hand" role="group" aria-label="Tus cartas">
      {RESOURCES.map((r) => {
        const n = hand[r] - (chosen?.[r] ?? 0);
        const label = `${RESOURCE_NAMES[r]}: ${n}`;
        const face = <><ResourceCard kind={r} /><m.b key={n} initial={{ scale: 1.7 }} animate={{ scale: 1 }}>{n}</m.b></>;
        return pick ? <button key={r} className={n ? "" : "none"} disabled={!n} aria-label={label} onClick={() => pick(r)}>{face}</button> : <span key={r} className={n ? "" : "none"} role="img" aria-label={label}>{face}</span>;
      })}
    </div>
  );
}

interface Props extends Who {
  g: Game;
  v: View;
  mode: Mode;
  setMode: (m: Mode) => void;
  /** Hay un lugar tocado que falta confirmar. */
  marked: number | null;
  onConfirm: () => void;
}

export function Controls(props: Props) {
  const { g, v, mode, setMode, marked, onConfirm, me, nameOf } = props;
  if (!me || !v.me) return <p className="hint">{v.phase === "fin" ? "" : "Estás mirando la partida."}</p>;
  const hand = v.me.hand;
  const mine = v.turn === me;
  const free = !g.busy;
  const confirm = marked !== null && <button className="go" disabled={!free} onClick={onConfirm}>✓ Poner acá</button>;
  const plain = (text: string, extra: React.ReactNode = null) => <><p className="hint">{text}</p>{extra && <div className="row">{extra}</div>}</>;
  const shown = v.phase !== "armar" && v.phase !== "sorteo";
  const withHand = (body: React.ReactNode) => <>{body}{shown && <Hand hand={hand} />}</>;

  if (v.phase === "descartar") return v.owed[me] ? <Discard key={v.turns} {...props} hand={hand} owed={v.owed[me]!} /> : withHand(<WaitDiscard {...props} />);
  if (v.phase === "armar") return plain("La isla está en la caja. Cualquiera puede armarla.");
  if (v.phase === "sorteo") return plain("Se tiran los dados para ver quién empieza.");
  if (v.phase === "fin") return plain(`Terminó la partida: ganó ${nameOf(v.winner!)}.`);
  if (!mine) {
    const doing = { fundar: "elige dónde poner su pueblo", tirar: "va a tirar los dados", bandido: "mueve al bandido", robar: "elige a quién robarle", caminos: "pone sus caminos gratis" } as Partial<Record<View["phase"], string>>;
    return withHand(plain(`${nameOf(v.turn)} ${doing[v.phase] ?? "está jugando"}.`));
  }
  switch (v.phase) {
    case "fundar":
      return withHand(plain(v.founding.corner === null ? "Tocá un cruce para fundar tu pueblo." : "Ahora tocá un borde para su camino.", confirm));
    case "bandido":
      return withHand(plain("Tocá un terreno para mover al bandido: ahí no se cosecha.", confirm));
    case "robar":
      return withHand(plain(v.victims.length > 1 ? "Elegí a quién robarle y qué carta." : "Elegí qué carta robar."));
    case "caminos":
      return withHand(plain(`Tocá un borde: ${v.freeRoads === 1 ? "te queda 1 camino gratis" : `te quedan ${v.freeRoads} caminos gratis`}.`, <>{confirm}<button className="soft" disabled={!free} onClick={() => g.sendMove({ type: "saltar" })}>No poner más</button></>));
  }

  // Tirar, o el resto del turno.
  const usable = v.me.cards.filter((c, i, all) => !cardError(v, me, c) && all.findIndex((x) => x.kind === c.kind && !cardError(v, me, x)) === i).map((c) => c.kind);
  const play = (kind: (typeof usable)[number]) => {
    if (kind === "cosecha" || kind === "bando") setMode(kind);
    else if (kind === "guardia" || kind === "cuadrilla") g.sendMove({ type: kind });
  };
  const cards = usable.map((k) => <button key={k} className="soft dev" disabled={!free || (k === "cuadrilla" && !spots(v, me, "camino").length)} onClick={() => play(k)}>🎴 Usar {CARD_NAMES[k]}</button>);

  if (mode === "cosecha" || mode === "bando") return withHand(<PickResources key={mode} g={g} v={v} mode={mode} onClose={() => setMode(null)} />);
  if (v.phase === "tirar") return withHand(plain("Es tu turno.", <><button className="throw" disabled={!free} onClick={() => g.sendMove({ type: "tirar" })}>🎲 Tirar los dados</button>{cards}</>));
  if (mode === "comercio" && !v.offer) return <Trade g={g} v={v} me={me} hand={hand} onClose={() => setMode(null)} />;

  const left = piecesLeft(v, me);
  const placing = PIECES.find((x) => x.piece === mode);
  return withHand(
    <>
      <p className="hint">{placing ? `Tocá dónde poner ${placing.piece === "camino" ? "el camino" : placing.piece === "pueblo" ? "el pueblo" : "la ciudad"}.` : v.offer ? "Tu oferta está sobre la isla." : "Comerciá, construí y terminá cuando quieras."}</p>
      <div className="row actions">
        {placing ? (
          <>{confirm}<button className="soft" onClick={() => setMode(null)}>Cancelar</button></>
        ) : (
          <>
            {PIECES.map(({ piece, name, icon }) => {
              const paid = covers(hand, COSTS[piece]);
              const why = !left[piece] ? "No te quedan piezas" : !spots(v, me, piece).length ? (piece === "ciudad" ? "Necesitás un pueblo" : "No hay lugar") : !paid ? "Te faltan cartas" : "";
              return <button key={piece} className="build" disabled={!free || !!why} title={why || `Construir: ${cardsText(COSTS[piece])}`} onClick={() => setMode(piece)}><span>{icon} {name}</span><Cost cost={COSTS[piece]} hand={hand} /></button>;
            })}
            <button className="build" disabled={!free || !v.deckCount || !covers(hand, COSTS.carta)} title={v.deckCount ? `Comprar: ${cardsText(COSTS.carta)}` : "No quedan cartas"} onClick={() => g.sendMove({ type: "comprar" })}><span>🎴 Carta</span><Cost cost={COSTS.carta} hand={hand} /></button>
            {cards}
            <button className="soft" disabled={!free || !countCards(hand) || !!v.offer} onClick={() => setMode("comercio")}>⚖️ Comerciar</button>
            <button className="end" disabled={!free} onClick={() => g.sendMove({ type: "terminar" })}>Terminar turno</button>
          </>
        )}
      </div>
    </>,
  );
}

/* ---------- El 7 ---------- */

function Discard({ g, hand, owed }: Props & { hand: Cards; owed: number }) {
  const [chosen, setChosen] = useState(noCards());
  const n = countCards(chosen);
  const change = (r: Resource, by: number) => setChosen({ ...chosen, [r]: chosen[r] + by });
  return (
    <>
      <p className="hint alert">Salió un 7: elegí {owed} cartas para devolver ({n} de {owed})</p>
      <div className="row">
        {n > 0 && <span className="chosen" aria-label="Para devolver">{RESOURCES.filter((r) => chosen[r]).map((r) => <button key={r} className="chip" aria-label={`Recuperar ${r}`} onClick={() => change(r, -1)}><ResourceIcon kind={r} /> {chosen[r]} ✕</button>)}</span>}
        <button className="go" disabled={n !== owed || g.busy} onClick={() => g.sendMove({ type: "descartar", cards: chosen })}>Devolver</button>
      </div>
      <Hand hand={hand} chosen={chosen} pick={n < owed ? (r) => change(r, 1) : () => {}} />
    </>
  );
}
function WaitDiscard({ g, v, nameOf }: Props) {
  const who = Object.keys(v.owed);
  const late = useLate(who.join() + v.turns, PATIENCE);
  return (
    <>
      <p className="hint">{who.length === 1 ? "Falta que devuelva" : "Faltan que devuelvan"} cartas: {list(who.map(nameOf))}.</p>
      {late && <div className="row">{who.map((p) => <button key={p} className="soft" disabled={g.busy} onClick={() => g.sendMove({ type: "descartarPor", player: p })}>Descartar al azar por {nameOf(p)}</button>)}</div>}
    </>
  );
}

/* ---------- Cartas que piden elegir ---------- */

function PickResources({ g, v, mode, onClose }: { g: Game; v: View; mode: "cosecha" | "bando"; onClose: () => void }) {
  const [picked, setPicked] = useState<Resource[]>([]);
  const max = mode === "bando" ? 1 : Math.min(2, countCards(v.bank));
  const taken = (r: Resource) => picked.filter((x) => x === r).length;
  const send = () => {
    g.sendMove(mode === "bando" ? { type: "bando", resource: picked[0]! } : { type: "cosecha", cards: picked });
    onClose();
  };
  return (
    <>
      <p className="hint">{mode === "bando" ? "Bando real: ¿qué recurso te entregan todos?" : `Buen año: elegí ${max} cartas del banco`}</p>
      <div className="row">
        {RESOURCES.map((r) => <button key={r} className={"chip big" + (taken(r) ? " on" : "")} disabled={mode === "cosecha" && v.bank[r] <= taken(r)} onClick={() => setPicked([...picked, r].slice(-max))}><ResourceIcon kind={r} /> {RESOURCE_NAMES[r]}{taken(r) > 1 ? " ×2" : ""}</button>)}
      </div>
      <div className="row"><button className="go" disabled={picked.length !== max || g.busy} onClick={send}>Usar la carta</button><button className="soft" onClick={onClose}>Cancelar</button></div>
    </>
  );
}

/* ---------- Comercio ---------- */

function Trade({ g, v, me, hand, onClose }: { g: Game; v: View; me: string; hand: Cards; onClose: () => void }) {
  const [give, setGive] = useState(noCards());
  const [want, setWant] = useState(noCards());
  const rate = rates(v, me);
  const row = (what: "give" | "want") => {
    const [now, set, other] = what === "give" ? [give, setGive, want] : [want, setWant, give];
    return (
      <div className="trade-row">
        <b>{what === "give" ? "Das" : "Pedís"}</b>
        {RESOURCES.map((r) => {
          const max = other[r] ? 0 : what === "give" ? hand[r] : 9;
          return (
            <span key={r} className={"stepper" + (now[r] ? " on" : "")}>
              <button aria-label={`${what === "give" ? "Dar" : "Pedir"} más ${r}`} disabled={now[r] >= max} onClick={() => set({ ...now, [r]: now[r] + 1 })}><ResourceIcon kind={r} />{what === "give" && <small>{hand[r] - now[r]}</small>}</button>
              <button className="less" aria-label={`${what === "give" ? "Dar" : "Pedir"} menos ${r}`} disabled={!now[r]} onClick={() => set({ ...now, [r]: now[r] - 1 })}>{now[r] ? `${now[r]} −` : "0"}</button>
            </span>
          );
        })}
      </div>
    );
  };
  // El banco cambia de a una carta: varias iguales de lo suyo por una.
  const [from, to] = [RESOURCES.filter((r) => give[r]), RESOURCES.filter((r) => want[r])];
  const bank = from.length === 1 && to.length === 1 && want[to[0]!] === 1 && give[from[0]!] === rate[from[0]!] && v.bank[to[0]!] > 0;
  const ready = countCards(give) > 0 && countCards(want) > 0;
  return (
    <>
      {row("give")}
      {row("want")}
      <p className="small rates">El banco te cambia por 1: {RESOURCES.map((r) => <span key={r} className={rate[r] < 4 ? "good" : ""}><ResourceIcon kind={r} />{rate[r]}</span>)}</p>
      <div className="row">
        <button className="go" disabled={!ready || g.busy} onClick={() => { g.sendMove({ type: "ofrecer", give, want }); onClose(); }}>📣 Ofrecer a todos</button>
        <button disabled={!bank || g.busy} onClick={() => { g.sendMove({ type: "banco", give: from[0]!, get: to[0]! }); setGive(noCards()); setWant(noCards()); }}>🏛️ Cambiar con el banco</button>
        <button className="soft" onClick={onClose}>Cerrar</button>
      </div>
    </>
  );
}

/** La oferta en curso, sobre la isla: la ven todos y contestan ahí mismo. */
export function OfferCard({ g, v, offer, me, nameOf, colorOf }: Who & { g: Game; v: View; offer: Offer }) {
  const w = { nameOf, colorOf };
  const mine = v.turn === me;
  const others = v.order.filter((p) => p !== v.turn);
  const answer = me ? offer.answers[me] : undefined;
  const able = !!v.me && covers(v.me.hand, offer.want);
  return (
    <m.div className="offer" role="status" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 22 }}>
      <div className="offer-deal">
        <span><small>{mine ? "Das" : <><Tag p={v.turn} {...w} /> da</>}</small><Pile cards={offer.give} /></span>
        <span className="offer-arrow">⇄</span>
        <span><small>{mine ? "Pedís" : "pide"}</small><Pile cards={offer.want} /></span>
      </div>
      <ul className="answers">
        {others.map((p) => {
          const a = offer.answers[p];
          return <li key={p} className={a === undefined ? "" : a ? "yes" : "no"}><Tag p={p} {...w} /> {a === undefined ? "…" : a ? "✓" : "✕"}{mine && a && <button className="go" disabled={g.busy} onClick={() => g.sendMove({ type: "cerrar", player: p })}>Cerrar con {nameOf(p)}</button>}</li>;
        })}
      </ul>
      <div className="row">
        {mine ? <button className="soft" disabled={g.busy} onClick={() => g.sendMove({ type: "retirar" })}>{others.every((p) => offer.answers[p] === false) ? "Nadie quiso: retirar" : "Retirar la oferta"}</button>
          : me && answer === undefined ? (
            <>
              <button className="go" disabled={g.busy || !able} onClick={() => g.sendMove({ type: "responder", accept: true })}>✓ Acepto</button>
              <button className="soft" disabled={g.busy} onClick={() => g.sendMove({ type: "responder", accept: false })}>✕ No</button>
              {!able && <span className="small">No tenés esas cartas</span>}
            </>
          ) : me && <span className="small">{answer ? `Aceptaste. Decide ${nameOf(v.turn)}.` : "Dijiste que no."}</span>}
      </div>
    </m.div>
  );
}
