// Las piezas de cada jugador, el bandido y los dibujos de los recursos.
import type { Harbor, Resource } from "../logic/board.ts";
import type { Piece } from "../logic/state.ts";
import { PLAYER_COLORS, PLAYER_SHADES, RESOURCE_COLORS } from "./colors.ts";
import { Sheep } from "./Lands.tsx";

const LINE = "#1c1a17";

/** Un camino acostado, centrado: el tablero lo gira. */
export function Road({ color }: { color: string }) {
  return (
    <g strokeLinejoin="round">
      <rect x={-22} y={-3} width={44} height={10} rx={3} fill="#0004" />
      <rect x={-22} y={-5.5} width={44} height={11} rx={3} fill={PLAYER_SHADES[color]} stroke={LINE} strokeWidth={1.6} />
      <rect x={-20.8} y={-4.6} width={41.6} height={6} rx={2} fill={PLAYER_COLORS[color]} />
      <path d="M-11 -4.6 V1.4 M0 -4.6 V1.4 M11 -4.6 V1.4" stroke={PLAYER_SHADES[color]} strokeWidth={1.3} />
    </g>
  );
}
/** Un pueblo: dos casitas, apoyadas en el cruce. */
export function Village({ color }: { color: string }) {
  const [main, shade] = [PLAYER_COLORS[color], PLAYER_SHADES[color]];
  return (
    <g stroke={LINE} strokeWidth={1.6} strokeLinejoin="round">
      <ellipse cx={2} cy={9} rx={17} ry={5} fill="#0005" stroke="none" />
      <path d="M3 9 V-3 L9.500 -9 L16 -3 V9 Z" fill={shade} />
      <path d="M-13 9 V-5 L-4 -15 L5 -5 V9 Z" fill={main} />
      <path d="M-16 -3.500 L-4 -17 L8 -3.500 L5 -2 L-4 -11.500 L-13 -2 Z" fill={shade} />
      <path d="M-7 9 V1 H-1 V9 Z" fill={LINE} stroke="none" /><rect x={9} y={0} width={3.6} height={4} fill="#ffe08a" stroke="none" />
    </g>
  );
}
/** Una ciudad: muralla con dos torres y bandera. */
export function City({ color }: { color: string }) {
  const [main, shade] = [PLAYER_COLORS[color], PLAYER_SHADES[color]];
  return (
    <g stroke={LINE} strokeWidth={1.6} strokeLinejoin="round">
      <ellipse cx={2} cy={11} rx={24} ry={6} fill="#0005" stroke="none" />
      <path d="M7 -23 V-37" strokeWidth={2} /><path className="flag-wave" d="M7 -37 L20 -33 L7 -28 Z" fill={main} />
      <path d="M-1 11 V-18 H-3 V-24 H1.500 V-21 H5 V-24 H9 V-21 H12.500 V-24 H17 V-18 H15 V11 Z" fill={main} />
      <path d="M-21 11 V-9 L-13 -19 L-5 -9 V11 Z" fill={main} /><path d="M-23.500 -7.500 L-13 -21 L-2.500 -7.500 Z" fill={shade} />
      <path d="M-21 11 V0 H-18 V-2.500 H-14 V0 H-11 V-2.500 H-7 V0 H-3 V-2.500 H1 V0 H5 V-2.500 H9 V0 H12 V-2.500 H16 V0 H20 V11 Z" fill={shade} />
      <path d="M-5 11 V5.500 Q-1 1.500 3 5.500 V11 Z" fill={LINE} stroke="none" /><rect x={5} y={-14} width={4} height={6} rx={2} fill="#ffe08a" stroke="none" />
    </g>
  );
}
export const PieceArt = ({ piece, color }: { piece: Piece; color: string }) => (piece === "camino" ? <Road color={color} /> : piece === "pueblo" ? <Village color={color} /> : <City color={color} />);

/** El bandido: capucha, pañuelo y una bolsa al hombro. */
export function Bandit() {
  return (
    <g stroke="#0c0b0f" strokeWidth={1.6} strokeLinejoin="round">
      <ellipse cx={1} cy={17} rx={16} ry={5} fill="#0006" stroke="none" />
      <path d="M10 -6 Q23 -4 20 9 Q17 16 9 12 Z" fill="#a98143" /><path d="M10 -6 q5 -5 7 0" fill="none" />
      <path d="M-13 17 Q-14 -2 -6 -9 H6 Q14 -2 13 17 Z" fill="#34313d" />
      <path d="M-10 -8 Q-11 -25 1 -27 Q12 -24 10 -8 Q0 -1 -10 -8 Z" fill="#25222c" />
      <path d="M-6 -10 Q-7 -20 0 -21 Q7 -20 6 -10 Q0 -5 -6 -10 Z" fill="#e6b98c" /><path d="M-6.500 -13 Q0 -9 6.500 -13 L4 -5 L0 -2 L-4 -5 Z" fill="#b3261e" />
      <circle cx={-2.6} cy={-15} r={1.3} fill="#0c0b0f" stroke="none" /><circle cx={2.6} cy={-15} r={1.3} fill="#0c0b0f" stroke="none" />
      <path d="M-9 5 Q0 10 9 5" fill="none" stroke="#6d5b2e" strokeWidth={2.6} />
    </g>
  );
}

/** El dibujo de un recurso, alrededor del (0, 0), de unos 40 de alto. */
export function ResourceArt({ kind }: { kind: Resource }) {
  switch (kind) {
    case "madera":
      return (
        <g stroke="#4a2c12" strokeWidth={1.4}>
          {[[-3, 9], [3, -1]].map(([x, y]) => <g key={y} transform={`translate(${x} ${y})`}><rect x={-15} y={-5.500} width={26} height={11} rx={2} fill="#9a6233" /><path d="M-11 -2 H4 M-13 2 H1" stroke="#6b4021" strokeWidth={1.2} /><ellipse cx={12} rx={4.4} ry={5.6} fill="#e9c08a" /><ellipse cx={12} rx={2} ry={2.6} fill="none" stroke="#a56f3a" /></g>)}
          <g transform="translate(-1 -11)"><rect x={-13} y={-5.500} width={24} height={11} rx={2} fill="#b0743f" /><ellipse cx={11} rx={4.4} ry={5.6} fill="#f0cd9b" /><ellipse cx={11} rx={2} ry={2.6} fill="none" stroke="#a56f3a" /></g>
        </g>
      );
    case "ladrillo":
      return (
        <g stroke="#6f2410" strokeWidth={1.4} strokeLinejoin="round">
          {[[-17, 4], [1, 4], [-8, -8]].map(([x, y]) => <g key={`${x}`} transform={`translate(${x} ${y})`}><path d="M0 0 L4 -4 H20 L16 0 Z" fill="#e88a5e" /><path d="M16 0 L20 -4 V5 L16 9 Z" fill="#8f3318" /><rect width={16} height={9} fill="#c4502b" /></g>)}
        </g>
      );
    case "lana":
      return <Sheep x={-1} y={0} s={1.6} />;
    case "trigo":
      return (
        <g>
          <path d="M-9 17 Q-1 2 -11 -10 M0 17 V-13 M9 17 Q1 2 11 -10" stroke="#a86c10" strokeWidth={2} fill="none" />
          {[[-11, -10, -22], [0, -13, 0], [11, -10, 22]].map(([x, y, r]) => <g key={x} transform={`translate(${x} ${y}) rotate(${r})`} fill="#ffd95c" stroke="#b97a12" strokeWidth={0.9}><ellipse cy={-6} rx={2.6} ry={4.5} /><ellipse cx={-3.6} cy={-1} rx={2.4} ry={4.4} transform="rotate(24 -3.600 -1)" /><ellipse cx={3.6} cy={-1} rx={2.4} ry={4.4} transform="rotate(-24 3.600 -1)" /><ellipse cx={-3.4} cy={6} rx={2.4} ry={4.4} transform="rotate(24 -3.400 6)" /><ellipse cx={3.4} cy={6} rx={2.4} ry={4.4} transform="rotate(-24 3.400 6)" /></g>)}
          <path d="M-6 8 Q0 11 6 8" stroke="#8c3b1a" strokeWidth={3} fill="none" />
        </g>
      );
    case "piedra":
      return (
        <g stroke="#424b57" strokeWidth={1.4} strokeLinejoin="round">
          <path d="M-17 12 L-15 -2 L-5 -13 L7 -11 L16 1 L15 12 L4 16 L-9 16 Z" fill="#98a3b1" /><path d="M-15 -2 L-5 -13 L7 -11 L1 -1 L-8 3 Z" fill="#ced5de" /><path d="M7 -11 L16 1 L15 12 L6 8 L1 -1 Z" fill="#6f7a88" /><path d="M-8 3 L1 -1 L6 8 L4 16" fill="none" />
        </g>
      );
  }
}

/** Una carta de recurso: el dibujo sobre su color. Con `back`, dada vuelta. */
export function ResourceCard({ kind }: { kind: Resource | null }) {
  return (
    <svg className="res-card" viewBox="-28 -38 56 76" aria-hidden="true">
      <rect x={-26} y={-36} width={52} height={72} rx={7} fill="#fffaf0" stroke="#6b5532" strokeWidth={1.6} />
      {kind ? (
        <><rect x={-21.5} y={-31.5} width={43} height={63} rx={4} fill={RESOURCE_COLORS[kind]} /><circle r={19.5} cy={-1} fill="#fff8e6" opacity={0.92} /><g transform="translate(0 -1) scale(.86)"><ResourceArt kind={kind} /></g></>
      ) : (
        <><rect x={-21.5} y={-31.5} width={43} height={63} rx={4} fill="#2f6f86" /><path d="M0 -18 L4 -4 L18 0 L4 4 L0 18 L-4 4 L-18 0 L-4 -4 Z" fill="#f3dfae" /></>
      )}
    </svg>
  );
}
export const ResourceIcon = ({ kind }: { kind: Resource }) => (
  <svg className="res-icon" viewBox="-22 -22 44 44" aria-hidden="true"><circle r={21} fill={RESOURCE_COLORS[kind]} stroke="#0005" /><circle r={17} fill="#fff8e6" /><g transform="scale(.76)"><ResourceArt kind={kind} /></g></svg>
);

/** El barco de un puerto, con lo que cambia pintado en la vela. */
export function Boat({ kind }: { kind: Harbor["kind"] }) {
  return (
    <g strokeLinejoin="round">
      <path d="M-24 15 Q0 26 24 15" stroke="#fff9" strokeWidth={2.4} fill="none" />
      <path d="M0 11 V-27" stroke="#5e3a1c" strokeWidth={2.6} />
      <path d="M-19 -23 Q0 -30 19 -23 Q23 -6 19 6 Q0 0 -19 6 Q-15 -8 -19 -23 Z" fill={kind === "todo" ? "#fffaf0" : RESOURCE_COLORS[kind]} stroke="#5e3a1c" strokeWidth={1.4} />
      {kind === "todo" ? <text className="boat-n" y={-4} textAnchor="middle" fontSize={19}>?</text> : <><circle cy={-11.5} r={11} fill="#fff8e6" /><g transform="translate(0 -11.5) scale(.5)"><ResourceArt kind={kind} /></g></>}
      <path d="M-20 7 H20 Q17 18 9 18 H-9 Q-17 18 -20 7 Z" fill="#8a5a30" stroke="#4a2c12" strokeWidth={1.4} />
      <rect x={-11.500} y={7} width={23} height={10.5} rx={3} fill="#fffaf0" stroke="#4a2c12" strokeWidth={1} /><text className="boat-n" y={15.6} textAnchor="middle" fontSize={9.5}>{kind === "todo" ? "3:1" : "2:1"}</text>
    </g>
  );
}
