import { useEffect, useRef, useState } from "react";
import { useAnimatedGame } from "@boardgames/react";
import { LazyMotion, domAnimation } from "motion/react";
import * as m from "motion/react-m";
import { RESOURCES } from "../logic/board.ts";
import { cardError, CARD_NAMES, type Move } from "../logic/game.ts";
import { COSTS, GOAL, piecesLeft, publicPoints, SAFE_HAND, spots, type View } from "../logic/state.ts";
import { Banner, scoreOf, StealScene, StepScene, type Who } from "./Scenes.tsx";
import { Board, Pile, type Choice } from "./Board.tsx";
import { BanditHop, DropPiece, Harvest } from "./BoardMoves.tsx";
import { PLAYER_COLORS, RESOURCE_NAMES } from "./colors.ts";
import { Controls, Cost, OfferCard, type Game as G, type Mode } from "./Controls.tsx";
import { CARD_TEXT, DevCardFace } from "./DevCards.tsx";
import { DiceThrow, Die, DrawScene } from "./Dice.tsx";
import { focusOf, planEffect, type Effect } from "./effects.ts";
import { layoutOf } from "./geometry.ts";
import { ResourceIcon } from "./Pieces.tsx";
import { play, startSound } from "./sound/audio.ts";
import { cuesOf, tableCues } from "./sound/cues.ts";
import { SoundButtons } from "./sound/SoundButtons.tsx";
import { assembly, SECONDS, useTimeout } from "./timing.ts";

export function App() {
  // El armado y las jugadas con varios pasos duran más que los 6 s de siempre.
  const g = useAnimatedGame<View, Move, Effect>(planEffect, { timeoutMs: 15000 });
  return (
    <LazyMotion features={domAnimation} strict>
      {g.ready && g.view ? <Game g={g} v={g.view} /> : <p className="pad">Cargando…</p>}
    </LazyMotion>
  );
}

/** Con el dedo no hay cómo apuntar antes: el primer toque muestra la pieza y el segundo la pone. */
const touch = window.matchMedia("(hover: none)").matches;

/** Desplazarse de a poco, salvo que se haya pedido menos movimiento. */
const behavior: ScrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

/** Los `{p1}` del registro, con el nombre de cada uno. */
const withNames = (line: string, nameOf: (p: string) => string) => line.replace(/\{([^}]+)\}/g, (_, p: string) => nameOf(p));

function Game({ g, v }: { g: G; v: View }) {
  const { me, nameOf } = g;
  const colorOf = (p: string) => v.color[p]!;
  const who: Who = { me, nameOf, colorOf };
  const mine = me !== null && v.turn === me;

  // Lo elegido vale para un momento del turno: al cambiar, se borra.
  const key = `${v.turns}/${v.phase}/${v.founding.queue.length}/${v.founding.corner}`;
  const [stored, setStored] = useState<{ key: string; mode: Mode }>({ key, mode: null });
  const mode = stored.key === key ? stored.mode : null;
  const setMode = (x: Mode) => setStored({ key, mode: x });

  // Pasos de la animación en curso.
  const anim = g.animation;
  const [progress, setProgress] = useState({ id: 0, i: 0 });
  const index = anim && progress.id === anim.id ? progress.i : 0;
  const step = anim ? anim.effect[index] : undefined;
  const onEnd = () => {
    if (!anim) return;
    if (index + 1 < anim.effect.length) setProgress({ id: anim.id, i: index + 1 });
    else anim.done();
  };
  const stepKey = anim ? `${anim.id}-${index}` : "";
  const map = step?.map ?? v;

  // Qué se puede tocar en la isla.
  let choice: Choice | null = null;
  if (mine && !g.busy) {
    if (v.phase === "fundar") choice = v.founding.corner === null ? { what: "pueblo", ids: spots(v, me, "pueblo") } : { what: "camino", ids: spots(v, me, "camino") };
    else if (v.phase === "caminos") choice = { what: "camino", ids: spots(v, me, "camino") };
    else if (v.phase === "bandido") choice = { what: "bandido", ids: v.tiles.map((_, i) => i).filter((i) => i !== v.bandit) };
    else if (v.phase === "jugar" && (mode === "camino" || mode === "pueblo" || mode === "ciudad")) choice = { what: mode, ids: spots(v, me, mode) };
  }
  const markKey = `${key}/${choice?.what}/${g.seq}`;
  const [mark, setMark] = useState<{ key: string; id: number } | null>(null);
  const marked = choice && mark?.key === markKey && choice.ids.includes(mark.id) ? mark.id : null;
  const place = (id: number) => {
    if (!choice) return;
    g.sendMove(choice.what === "bandido" ? { type: "bandido", hex: id } : { type: "construir", piece: choice.what, at: id });
    setMode(null);
  };
  const pick = (id: number) => (touch && id !== marked ? setMark({ key: markKey, id }) : place(id));
  // En pantallas chicas la isla se desplaza: llevarla adonde pasa algo.
  const wrap = useRef<HTMLDivElement>(null);
  const focus = step ? focusOf(step) : null;
  useEffect(() => {
    const el = wrap.current;
    if (!el || !focus || el.scrollWidth <= el.clientWidth) return;
    const l = layoutOf(v.size);
    const [x, y] = focus.kind === "hex" ? l.hex(focus.id) : focus.kind === "corner" ? l.corner(focus.id) : l.edge(focus.id).at;
    el.scrollTo({ left: (x / l.width) * el.scrollWidth - el.clientWidth / 2, top: (y / l.height) * el.scrollHeight - el.clientHeight / 2, behavior });
  }, [stepKey]);

  // Al tener que elegir un lugar, que se vea alguno: ni fuera del marco ni debajo de los controles.
  const choosing = choice && `${key}/${choice.what}`;
  useEffect(() => {
    const el = wrap.current;
    const controls = el?.closest(".play")?.querySelector(".controls");
    if (!el || !controls || !choosing) return;
    if (el.getBoundingClientRect().bottom > controls.getBoundingClientRect().top + 8) el.scrollIntoView({ block: "start", behavior });
    const box = el.getBoundingClientRect();
    const spotBoxes = [...el.querySelectorAll("[data-spot]")].map((x) => x.getBoundingClientRect());
    const inside = (b: DOMRect) => b.left > box.left && b.right < box.right && b.top > box.top && b.bottom < box.bottom;
    const first = spotBoxes[0];
    if (first && !spotBoxes.some(inside)) el.scrollBy({ left: first.x - box.x - box.width / 2, top: first.y - box.y - box.height / 2, behavior });
  }, [choosing]);

  // Al abrir, se ve el medio de la isla.
  useEffect(() => {
    const el = wrap.current;
    if (el) el.scrollTo((el.scrollWidth - el.clientWidth) / 2, (el.scrollHeight - el.clientHeight) / 2);
  }, []);

  useEffect(startSound, []);
  useEffect(() => (step ? play(cuesOf(step, me)) : undefined), [stepKey]);
  // Las ofertas y sus respuestas no pasan por los pasos: suenan al llegar.
  useEffect(() => {
    if (!step) play(tableCues(v.events));
  }, [g.seq]);

  const drawStep = step?.type === "sorteo" || step?.type === "ronda" ? step : null;
  const harvest = step?.type === "cosecha" ? step.event.gains : [];
  const glow = step?.type !== "cosecha" ? [] : step.number === null ? harvest.map((x) => x.hex) : v.tiles.map((_, i) => i).filter((i) => v.tiles[i]!.number === step.number && i !== v.bandit);

  return (
    <main>
      <ul className="players">{v.order.map((p) => <PlayerRow key={p} v={v} p={p} {...who} />)}</ul>
      <div className="table">
        <div className="play">
          <div className="board">
            <div className="status">
              {v.dice && v.phase !== "tirar" && <span className="last-dice" title="Dados de este turno"><Die n={v.dice[0]} /><Die n={v.dice[1]} dark /><b>{v.dice[0] + v.dice[1]}</b></span>}
              <span>{v.round ? `Ronda ${v.round}` : "Preparación"} · a {GOAL} puntos</span>
            </div>
            <SoundButtons />
            <div className={"map-frame " + v.size}>
              <div className="map-wrap" ref={wrap}>
                <Board key={step?.type === "armado" ? "armado" : "mesa"} size={v.size} map={map} colorOf={colorOf} choice={choice} color={me && colorOf(me)} marked={marked} onPick={pick} glow={glow} assembling={step?.type === "armado"}>
                  {v.phase === "armar" && !step && <Pile size={v.size} />}
                  {step?.type === "construir" && <DropPiece key={stepKey} size={v.size} event={step.event} color={colorOf(step.event.player)} stepKey={stepKey} onEnd={onEnd} />}
                  {step?.type === "cosecha" && <Harvest key={stepKey} size={v.size} event={step.event} number={step.number} stepKey={stepKey} onEnd={onEnd} />}
                  {step?.type === "bandido" && <BanditHop key={stepKey} size={v.size} event={step.event} stepKey={stepKey} onEnd={onEnd} />}
                </Board>
              </div>
              {step?.type === "armado" && <Wait key={stepKey} seconds={assembly(step.map.tiles.length, step.map.harbors.length).total} stepKey={stepKey} onEnd={onEnd} />}
              {v.phase === "armar" && !step && <div className="unbox">{me ? <button className="throw" disabled={g.busy} onClick={() => g.sendMove({ type: "armar" })}>🏝️ Armar la isla</button> : <p className="scene-head">Falta armar la isla</p>}</div>}
              {(drawStep || (!anim && v.phase === "sorteo")) && (
                <DrawScene
                  order={v.order} draw={drawStep?.draw ?? v.draw.dice} waiting={v.draw.waiting} throwing={drawStep?.type === "sorteo" ? drawStep.event : null} round={drawStep?.type === "ronda" ? drawStep : null}
                  {...who} busy={g.busy} onThrow={(player) => g.sendMove(player ? { type: "tirar", player } : { type: "tirar" })} seconds={drawStep ? SECONDS[drawStep.type] : null} stepKey={stepKey} onEnd={onEnd}
                />
              )}
              {step?.type === "dados" && <DiceThrow key={stepKey} dice={step.event.dice} name={nameOf(step.event.player)} color={colorOf(step.event.player)} stepKey={stepKey} onEnd={onEnd} />}
              {step?.type === "cartel" && <Banner key={stepKey} notice={step.notice} {...who} stepKey={stepKey} onEnd={onEnd} />}
              {step && <StepScene key={"escena" + stepKey} step={step} view={anim!.next} {...who} stepKey={stepKey} onEnd={onEnd} />}
              {!anim && v.phase === "robar" && mine && <StealScene victims={v.victims} count={v.handCount} busy={g.busy} onSteal={(from, slot) => g.sendMove({ type: "robar", from, slot })} {...who} />}
              {!anim && v.offer && <OfferCard g={g} v={v} offer={v.offer} {...who} />}
            </div>
          </div>
          <section className="controls" aria-live="polite">
            {step?.type === "victoria" ? <p className="hint">Terminó la partida: ganó {nameOf(step.player)}.</p> : <Controls g={g} v={v} mode={mode} setMode={setMode} marked={marked} onConfirm={() => marked !== null && place(marked)} {...who} />}
            {g.lastError && <p className="error" role="alert">{g.lastError.message}</p>}
          </section>
        </div>

        <aside>
          {v.phase === "fin" && <Scores v={v} {...who} />}
          {v.me && v.phase !== "fin" && <MyCards v={v} me={me!} />}
          <Costs v={v} me={me} />
          <section>
            <h2>Banco</h2>
            <ul className="bank-cards">{RESOURCES.map((r) => <li key={r} title={RESOURCE_NAMES[r]}><ResourceIcon kind={r} />{v.bank[r]}</li>)}<li title="Cartas de desarrollo">🎴 {v.deckCount}</li></ul>
          </section>
          <section>
            <h2>Últimas jugadas</h2>
            <ol className="log">{v.log.slice(-10).reverse().map((l, i) => <li key={v.log.length - i + l}>{withNames(l, nameOf)}</li>)}</ol>
          </section>
        </aside>
      </div>
    </main>
  );
}

function Wait({ seconds, stepKey, onEnd }: { seconds: number; stepKey: string; onEnd: () => void }) {
  useTimeout(onEnd, seconds, stepKey);
  return null;
}

function PlayerRow({ v, p, me, nameOf, colorOf }: Who & { v: View; p: string }) {
  const points = publicPoints(v, p);
  const secret = p === me ? (v.me?.cards.filter((c) => c.kind === "monumento").length ?? 0) : (v.monuments?.[p] ?? 0);
  const playing = v.phase !== "armar" && v.phase !== "sorteo" && v.phase !== "fin" && v.turn === p;
  const n = v.handCount[p]!;
  return (
    <li className={playing ? "turn" : ""}>
      <span className="dot" style={{ background: PLAYER_COLORS[colorOf(p)] }} />
      <span className="who">{nameOf(p)}</span>
      {p === me && <span className="me">vos</span>}
      <m.b key={points + secret} className="points" initial={{ scale: 1.6 }} animate={{ scale: 1 }} title={secret ? `${points} a la vista y ${secret} en monumentos` : "Puntos"}>★ {points + secret}</m.b>
      <span className="stats">
        <span title="Cartas de recursos" className={n > SAFE_HAND ? "many" : ""}>🂠 {n}</span>
        <span title="Cartas de desarrollo">🎴 {v.cardCount[p]}</span>
        <span title={v.prizes.guardia === p ? "Guardias usadas: tiene la guardia mayor" : "Guardias usadas"} className={v.prizes.guardia === p ? "prize" : ""}>🛡️ {v.guards[p]}</span>
        <span title={v.prizes.ruta === p ? "Tiene la ruta más larga" : "Su ruta más larga"} className={v.prizes.ruta === p ? "prize" : ""}>🛤️ {v.routes[p]}</span>
      </span>
    </li>
  );
}

function MyCards({ v, me }: { v: View; me: string }) {
  const cards = v.me!.cards;
  return (
    <section>
      <h2>Tus cartas de desarrollo ({cards.length})</h2>
      {!cards.length && <p className="small">Comprá una en tu turno. Se usa a partir del turno siguiente.</p>}
      <ul className="my-cards">
        {cards.map((c, i) => <li key={i} title={cardError(v, me, c) ?? ""}><DevCardFace kind={c.kind} /><span><b>{CARD_NAMES[c.kind]}</b><small>{CARD_TEXT[c.kind]}{c.turn === v.turns && c.kind !== "monumento" && " Recién comprada."}</small></span></li>)}
      </ul>
    </section>
  );
}

function Costs({ v, me }: { v: View; me: string | null }) {
  const left = me && v.me ? piecesLeft(v, me) : null;
  const rows = [["camino", "Camino", "", left?.camino], ["pueblo", "Pueblo", "1 punto", left?.pueblo], ["ciudad", "Ciudad", "2 puntos", left?.ciudad], ["carta", "Carta", "", null]] as const;
  return (
    <section>
      <h2>Qué cuesta cada cosa</h2>
      <ul className="costs">{rows.map(([k, name, points, n]) => <li key={k}><span><b>{name}</b> <small>{[points, typeof n === "number" ? `te quedan ${n}` : ""].filter(Boolean).join(" · ")}</small></span><Cost cost={COSTS[k]} hand={null} /></li>)}</ul>
    </section>
  );
}

function Scores({ v, nameOf, colorOf }: Who & { v: View }) {
  const total = (p: string) => scoreOf(v, p).reduce((a, r) => a + r.points, 0);
  return (
    <section>
      <h2>Puntos</h2>
      <ul className="scores">
        {v.order.slice().sort((a, b) => Number(b === v.winner) - Number(a === v.winner) || total(b) - total(a)).map((p) => <li key={p}><span className="dot" style={{ background: PLAYER_COLORS[colorOf(p)] }} /><span><b>{nameOf(p)} {p === v.winner ? "🏆" : ""}</b><small>{scoreOf(v, p).map((r) => `${r.label} +${r.points}`).join(", ")}</small></span><b>{total(p)}</b></li>)}
      </ul>
    </section>
  );
}
