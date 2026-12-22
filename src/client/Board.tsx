// El tablero: el mar, la isla, los puertos y las piezas. También dice dónde se
// puede poner cada cosa: basta con tocar cerca, no hace falta acertarle justo.
import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import * as m from "motion/react-m";
import { shapeOf, type Size } from "../logic/board.ts";
import type { Piece } from "../logic/state.ts";
import type { Scene } from "./effects.ts";
import { HEX_PATH, layoutOf, scatter, type Layout } from "./geometry.ts";
import { HexBack, LandDefs, LandHex, NumberToken, TOKEN_Y } from "./Lands.tsx";
import { Bandit, Boat, PieceArt } from "./Pieces.tsx";
import { assembly } from "./timing.ts";

export type Target = Piece | "bandido";
export interface Choice { what: Target; ids: number[] }

/** Dónde se para el bandido: al lado de la ficha, sin tapar el número. */
export const banditAt = (l: Layout, hex: number): [number, number] => [l.hex(hex)[0] + 25, l.hex(hex)[1] - 9];
export const spotAt = (l: Layout, what: Target, id: number): [number, number] => (what === "bandido" ? l.hex(id) : what === "camino" ? l.edge(id).at : l.corner(id));

interface Props {
  size: Size;
  map: Scene;
  colorOf: (p: string) => string;
  /** Lugares para elegir, o null. */
  choice: Choice | null;
  /** Mi color, para mostrar cómo queda la pieza. */
  color: string | null;
  /** El lugar tocado que falta confirmar. */
  marked: number | null;
  onPick: (id: number) => void;
  /** Terrenos que están dando cartas. */
  glow: number[];
  assembling: boolean;
  children?: ReactNode;
}

const NEAR: Record<Target, number> = { camino: 30, pueblo: 38, ciudad: 44, bandido: 58 };
const NAMES: Record<Target, string> = { camino: "Camino", pueblo: "Pueblo", ciudad: "Ciudad", bandido: "Bandido" };

export function Board({ size, map, colorOf, choice, color, marked, onPick, glow, assembling, children }: Props) {
  const l = layoutOf(size);
  const shape = shapeOf(size);
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const times = assembly(shape.hexes.length, map.harbors.length || 1);
  const center: [number, number] = [l.width / 2, l.height / 2];

  /** El lugar más cercano a donde se tocó. */
  const nearest = (e: MouseEvent): number | null => {
    const matrix = svg.current?.getScreenCTM();
    if (!choice || !matrix) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    let [best, far]: [number | null, number] = [null, NEAR[choice.what]];
    for (const id of choice.ids) {
      const [x, y] = spotAt(l, choice.what, id);
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < far) [best, far] = [id, d];
    }
    return best;
  };
  const ghost = marked ?? (hover !== null && choice?.ids.includes(hover) ? hover : null);

  return (
    <svg
      ref={svg} className={"map" + (choice ? " choosing" : "")} viewBox={`0 0 ${l.width.toFixed(0)} ${l.height.toFixed(0)}`} style={{ aspectRatio: `${l.width} / ${l.height}` }} role="group" aria-label="La isla"
      onClick={(e) => { const id = nearest(e); if (id !== null) onPick(id); }}
      onMouseMove={(e) => choice && setHover(nearest(e))} onMouseLeave={() => setHover(null)}
    >
      <LandDefs />
      <Sea width={l.width} height={l.height} />
      {map.tiles.length > 0 && (
        <m.g initial={assembling ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: assembling ? times.tile(shape.hexes.length) : 0 }}>
          {shape.hexes.map((_, i) => <path key={i} d={HEX_PATH} transform={`translate(${l.hex(i)})`} fill="none" stroke="#c9ecf0" strokeOpacity={0.55} strokeWidth={34} strokeLinejoin="round" />)}
          {shape.hexes.map((_, i) => <path key={i} d={HEX_PATH} transform={`translate(${l.hex(i)})`} fill="#f3dfae" stroke="#f3dfae" strokeWidth={18} strokeLinejoin="round" />)}
        </m.g>
      )}
      {!map.tiles.length && shape.hexes.map((_, i) => <path key={i} d={HEX_PATH} transform={`translate(${l.hex(i)}) scale(.94)`} fill="#ffffff14" stroke="#ffffff66" strokeWidth={1.6} strokeDasharray="7 6" />)}

      {map.harbors.map((h, i) => {
        const [x, y] = l.dock(h.edge);
        const { a, b } = shape.edges[h.edge]!;
        const [ax, ay] = l.corner(a);
        const [bx, by] = l.corner(b);
        const pier = `M${ax} ${ay} L${ax + (x - ax) * 0.62} ${ay + (y - ay) * 0.62} M${bx} ${by} L${bx + (x - bx) * 0.62} ${by + (y - by) * 0.62}`;
        const [dx, dy] = [(x - center[0]) * 0.9, (y - center[1]) * 0.9];
        return (
          <g key={h.edge}>
            <m.g initial={assembling ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: assembling ? times.boat(i) + 0.5 : 0, duration: 0.3 }}>
              <path d={pier} stroke="#4a2c12" strokeWidth={8} strokeLinecap="round" /><path d={pier} stroke="#b07a45" strokeWidth={5} strokeLinecap="round" strokeDasharray="4 2.500" />
            </m.g>
            <g transform={`translate(${x} ${y})`}>
              <m.g initial={assembling ? { x: dx, y: dy, opacity: 0 } : false} animate={{ x: 0, y: 0, opacity: 1 }} transition={{ delay: assembling ? times.boat(i) : 0, duration: 0.7, ease: "easeOut" }}>
                <g className="boat" style={{ animationDelay: `${-scatter(i) * 4}s` }}><Boat kind={h.kind} /></g>
              </m.g>
            </g>
          </g>
        );
      })}

      {l.spiral.map((i, order) => {
        const tile = map.tiles[i];
        if (!tile) return null;
        const [x, y] = l.hex(i);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <m.g initial={assembling ? { x: center[0] - x, y: center[1] - y, scale: 0.5, rotate: -140, opacity: 0 } : false} animate={{ x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }} transition={{ delay: assembling ? times.tile(order) : 0, duration: 0.5, ease: "easeOut", opacity: { delay: assembling ? times.tile(order) : 0, duration: 0.12 } }}>
              <LandHex land={tile.land} />
            </m.g>
          </g>
        );
      })}
      {l.spiral.map((i, order) => {
        const n = map.tiles[i]?.number;
        if (!n) return null;
        const [x, y] = l.hex(i);
        const lit = glow.includes(i);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            {lit && <path className="lit" d={HEX_PATH} transform="scale(.95)" />}
            {map.bandit === i && <path d={HEX_PATH} fill="#1c142666" />}
            <g transform={`translate(0 ${TOKEN_Y})`}>
              <m.g initial={assembling ? { scale: 0, rotate: -180 } : false} animate={lit ? { scale: [1, 1.35, 1, 1.25, 1] } : { scale: 1, rotate: 0 }} transition={lit ? { duration: 0.9 } : assembling ? { delay: times.token(order), type: "spring", stiffness: 260, damping: 14 } : { duration: 0.2 }}>
                <NumberToken n={n} />
              </m.g>
            </g>
          </g>
        );
      })}

      {Object.entries(map.roads).map(([id, p]) => {
        const { at, angle } = l.edge(Number(id));
        return <g key={id} transform={`translate(${at}) rotate(${angle})`}><PieceArt piece="camino" color={colorOf(p)} /></g>;
      })}
      {Object.entries(map.towns).map(([id, t]) => <g key={id} transform={`translate(${l.corner(Number(id))})`}><PieceArt piece={t.city ? "ciudad" : "pueblo"} color={colorOf(t.player)} /></g>)}
      {map.bandit >= 0 && map.tiles.length > 0 && (
        <g transform={`translate(${banditAt(l, map.bandit)})`}>
          <m.g initial={assembling ? { y: -260, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ delay: assembling ? times.bandit : 0, duration: 0.45, ease: "easeIn" }}><Bandit /></m.g>
        </g>
      )}

      {choice?.ids.map((id) => {
        const [x, y] = spotAt(l, choice.what, id);
        const label = `${NAMES[choice.what]} en ${id}`;
        const pick = { role: "button", tabIndex: 0, "aria-label": label, "data-spot": id, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(id); } } };
        if (choice.what === "bandido") return <path key={id} className="spot hexagon" d={HEX_PATH} transform={`translate(${x} ${y}) scale(.9)`} {...pick} />;
        if (choice.what === "camino") return <g key={id} transform={`translate(${x} ${y}) rotate(${l.edge(id).angle})`}><rect className="spot" x={-19} y={-6} width={38} height={12} rx={6} {...pick} /></g>;
        return <circle key={id} className="spot" cx={x} cy={y} r={choice.what === "ciudad" ? 25 : 13} {...pick} />;
      })}
      {choice && ghost !== null && color && (
        <g className="ghost" transform={`translate(${choice.what === "bandido" ? banditAt(l, ghost) : spotAt(l, choice.what, ghost)}) rotate(${choice.what === "camino" ? l.edge(ghost).angle : 0})`}>
          {choice.what === "bandido" ? <Bandit /> : <PieceArt piece={choice.what} color={color} />}
        </g>
      )}
      {children}
    </svg>
  );
}

/** El mar, con olas que van y vienen. Se sale del dibujo: llena todo el marco. */
function Sea({ width, height }: { width: number; height: number }) {
  const [left, wide] = [-width, width * 3];
  const waves = Math.round((wide * height) / 9000);
  return (
    <g>
      <defs><radialGradient id="sea" gradientUnits="userSpaceOnUse" cx={width / 2} cy={height / 2} r={width * 1.1}><stop offset=".3" stopColor="#58b7cf" /><stop offset="1" stopColor="#1f6f95" /></radialGradient></defs>
      <rect x={left} y={-height} width={wide} height={height * 3} fill="url(#sea)" />
      {Array.from({ length: waves }, (_, i) => (
        <path key={i} className="wave" style={{ animationDelay: `${-scatter(i, 0.37) * 6}s` }} d={`M${(left + scatter(i) * wide).toFixed(0)} ${(((i + 0.5) / waves) * height).toFixed(0)} q7 -7 14 0 q7 7 14 0`} />
      ))}
    </g>
  );
}

/** La isla en la caja: una pila de terrenos dados vuelta. */
export function Pile({ size }: { size: Size }) {
  const l = layoutOf(size);
  return <>{[4, 3, 2, 1, 0].map((i) => <g key={i} transform={`translate(${l.width / 2 + (i % 2 ? 2 : -2)} ${l.height / 2 + i * 7 - 30}) rotate(${i * 4 - 8})`}><HexBack /></g>)}</>;
}
