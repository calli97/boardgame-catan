// Los terrenos: cada uno dibujado alrededor del (0, 0), con lugar abajo al
// medio para la ficha del número.
import { memo } from "react";
import { pips, type Land } from "../logic/board.ts";
import { LAND_COLORS } from "./colors.ts";
import { HEX_PATH } from "./geometry.ts";

const LANDS: Land[] = ["bosque", "cantera", "pradera", "trigal", "sierra", "desierto"];

/** Degradés compartidos: van una sola vez en cada dibujo. */
export function LandDefs() {
  return (
    <defs>
      {LANDS.map((l) => (
        <linearGradient key={l} id={"land-" + l} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={LAND_COLORS[l][0]} /><stop offset="1" stopColor={LAND_COLORS[l][1]} />
        </linearGradient>
      ))}
      <linearGradient id="rock" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d5dbe4" /><stop offset="1" stopColor="#6b7685" /></linearGradient>
      <clipPath id="hex-clip"><path d={HEX_PATH} /></clipPath>
    </defs>
  );
}

const Pine = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={3} cy={1} rx={9} ry={3} fill="#0003" />
    <rect x={-1.7} y={-5} width={3.4} height={6} fill="#6b4423" />
    <path d="M0 -29 L6 -18 H3.5 L8.5 -10.5 H5 L10.5 -3 H-10.5 L-5 -10.5 H-8.5 L-3.5 -18 H-6 Z" fill="#1f5a2c" />
    <path d="M0 -29 L-6 -18 H-3.5 L-8.5 -10.5 H-5 L-10.5 -3 H-2 Z" fill="#3c8543" />
  </g>
);
const Oak = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={3} cy={1} rx={10} ry={3} fill="#0003" />
    <rect x={-2} y={-8} width={4} height={9} fill="#6b4423" />
    <path d="M-10 -9 Q-14 -17 -6 -19 Q-3 -27 4 -23 Q12 -23 10 -15 Q14 -8 6 -7 H-6 Q-9 -7 -10 -9 Z" fill="#377a35" />
    <path d="M-8 -11 Q-10 -17 -4 -18 Q-1 -23 4 -21 Q0 -16 -8 -11 Z" fill="#69ab55" />
  </g>
);
export const Sheep = ({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <ellipse cy={6.5} rx={10} ry={2.4} fill="#0002" />
    <path d="M-5 2 V7 M-1 3 V7 M4 3 V7 M7 2 V7" stroke="#3a322b" strokeWidth={1.8} strokeLinecap="round" />
    <path d="M-8 3 Q-12 -1 -8 -4 Q-7 -9 -2 -7 Q2 -11 5 -7 Q10 -7 9 -2 Q12 2 7 4 Q3 6 0 4 Q-5 6 -8 3 Z" fill="#fffdf6" stroke="#b9b2a0" strokeWidth={0.8} />
    <path d="M8 -6 Q13 -8 14 -3 Q14 1 10 0 Q7 -2 8 -6 Z" fill="#3a322b" /><circle cx={11.4} cy={-3.8} r={0.8} fill="#fff" />
  </g>
);
const Sheaf = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={1} cy={1} rx={8} ry={2.4} fill="#0002" />
    <path d="M-6 0 Q-1 -8 -7 -18 M-3 0 Q0 -8 -3 -21 M0 0 V-22 M3 0 Q0 -8 3 -21 M6 0 Q1 -8 7 -18" stroke="#b97a12" strokeWidth={1.8} fill="none" />
    {[[-7, -18, -20], [-3, -21, -8], [0, -23, 0], [3, -21, 8], [7, -18, 20]].map(([a, b, r]) => <ellipse key={a} cx={a} cy={b} rx={2} ry={4.6} fill="#ffe58a" stroke="#c98d1c" strokeWidth={0.7} transform={`rotate(${r} ${a} ${b})`} />)}
    <path d="M-4 -7 Q0 -5 4 -7" stroke="#8c3b1a" strokeWidth={2.4} fill="none" />
  </g>
);
const Mountain = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-26 0 L-6 -36 L0 -30 L5 -34 L27 0 Z" fill="url(#rock)" stroke="#4f5966" strokeWidth={1} strokeLinejoin="round" />
    <path d="M5 -34 L27 0 H8 L3 -14 L7 -20 Z" fill="#525d6b" opacity={0.65} />
    <path d="M-6 -36 L0 -30 L5 -34 L11 -24 L6 -26 L2 -20 L-3 -25 L-8 -19 L-14 -21.5 Z" fill="#fff" />
  </g>
);
const Bricks = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={2} cy={1} rx={15} ry={3} fill="#0003" />
    {[[-14, -6], [-4, -6], [6, -6], [-9, -12], [1, -12], [-4, -18]].map(([a, b]) => (
      <g key={`${a}${b}`}><rect x={a} y={b} width={9.4} height={5.6} rx={0.8} fill="#a83c1e" stroke="#6f2410" strokeWidth={0.7} /><path d={`M${a! + 1} ${b! + 1.2} h7`} stroke="#e08a62" strokeWidth={1} /></g>
    ))}
  </g>
);

function Scenery({ land }: { land: Land }) {
  switch (land) {
    case "bosque":
      return (
        <>
          <path d="M-60 -20 Q-30 -34 0 -22 T60 -26 V60 H-60 Z" fill="#2c6532" opacity={0.35} />
          <Pine x={-12} y={-28} s={0.8} /><Pine x={12} y={-30} s={0.75} /><Oak x={0} y={-24} s={0.7} />
          <Pine x={-34} y={-12} /><Oak x={33} y={-11} /><Pine x={-17} y={-8} s={0.95} /><Pine x={18} y={-10} s={0.9} />
          <Oak x={-37} y={15} s={0.95} /><Pine x={38} y={16} /><Pine x={-27} y={33} s={0.85} /><Oak x={27} y={34} s={0.8} /><Pine x={-3} y={50} s={0.6} />
        </>
      );
    case "pradera":
      return (
        <>
          <path d="M-60 -14 Q-30 -36 4 -18 T60 -22 V60 H-60 Z" fill="#9ccb5e" /><path d="M-60 14 Q-20 -10 20 12 T60 6 V60 H-60 Z" fill="#82b84c" />
          <path d="M-44 -4 V-12 M-34 -7 V-15 M-24 -8 V-16 M-46 -8 L-22 -13" stroke="#8a6236" strokeWidth={1.8} strokeLinecap="round" />
          <Sheep x={3} y={-28} s={0.85} /><Sheep x={28} y={-13} flip /><Sheep x={-33} y={13} s={1.05} /><Sheep x={35} y={22} s={0.8} /><Sheep x={-14} y={42} s={0.7} flip />
          {[[-15, -14], [15, -3], [-42, 28], [27, 38], [44, 4], [9, 48]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r={2} fill="#fff" /><circle cx={x} cy={y} r={0.9} fill="#f2b632" /></g>)}
        </>
      );
    case "trigal":
      return (
        <>
          {[-34, -20, -6, 8, 22, 36, 50].map((y, i) => <path key={y} d={`M-60 ${y} Q-20 ${y - 11} 10 ${y - 2} T60 ${y - 7} V${y + 5} Q20 ${y + 1} -10 ${y + 8} T-60 ${y + 7} Z`} fill={i % 2 ? "#e9b437" : "#fbe08a"} opacity={0.75} />)}
          <Sheaf x={-15} y={-20} s={0.85} /><Sheaf x={-36} y={0} /><Sheaf x={-33} y={29} s={0.9} /><Sheaf x={34} y={31} s={0.9} />
          <g transform="translate(24 -8)">
            <ellipse cx={3} cy={1} rx={13} ry={3} fill="#0003" />
            <path d="M-8 0 L-5 -22 H5 L8 0 Z" fill="#fbf1dc" stroke="#8b6a3c" strokeWidth={1} /><path d="M-6.5 -21 L0 -30 L6.5 -21 Z" fill="#a4492a" stroke="#6f2c14" strokeWidth={1} /><rect x={-2.4} y={-8} width={4.8} height={8} fill="#7a4a24" />
            <g className="mill"><path d="M0 -21 L-13 -31 M0 -21 L10 -34 M0 -21 L13 -11 M0 -21 L-10 -8" stroke="#5e3a1c" strokeWidth={1.6} /><path d="M-13 -31 l4 -3 l7 9 z M10 -34 l3 4 l-9 7 z M13 -11 l-4 3 l-7 -9 z M-10 -8 l-3 -4 l9 -7 z" fill="#fffaf0" stroke="#8b6a3c" strokeWidth={0.7} /></g>
          </g>
        </>
      );
    case "cantera":
      return (
        <>
          <path d="M-60 -22 L-30 -38 L-8 -30 L16 -42 L60 -20 V60 H-60 Z" fill="#c56a3f" /><path d="M-60 -6 L-26 -20 L0 -12 L30 -22 L60 -6 V60 H-60 Z" fill="#d98558" /><path d="M-60 16 L-34 6 L0 14 L34 4 L60 14 V60 H-60 Z" fill="#c26236" />
          <path d="M-60 -6 L-26 -20 L0 -12 L30 -22 L60 -6 M-60 16 L-34 6 L0 14 L34 4 L60 14" stroke="#8f3f20" strokeWidth={1.4} fill="none" />
          <Bricks x={-29} y={1} /><Bricks x={33} y={33} s={0.85} />
          <g transform="translate(26 -4)">
            <ellipse cx={2} cy={1} rx={15} ry={3} fill="#0003" /><path d="M-13 0 V-10 Q-13 -20 0 -20 Q13 -20 13 -10 V0 Z" fill="#8d4a2e" stroke="#5a2a17" strokeWidth={1} /><path d="M-5 0 V-6 Q-5 -11 0 -11 Q5 -11 5 -6 V0 Z" fill="#2a130a" /><path d="M-3 0 Q-4 -5 0 -8 Q4 -4 3 0 Z" fill="#ffae2e" />
            <rect x={3} y={-29} width={6} height={12} fill="#7a3c24" stroke="#5a2a17" strokeWidth={1} /><path className="smoke" d="M6 -31 q-5 -4 0 -8 q5 -4 0 -9" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.6} />
          </g>
          <path d="M-36 34 l12 -14 M-39 24 q6 -6 13 0" stroke="#4a3426" strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </>
      );
    case "sierra":
      return (
        <>
          <path d="M-60 -8 Q-20 -24 20 -12 T60 -12 V60 H-60 Z" fill="#8f9a6e" /><path d="M-60 24 Q-10 6 60 22 V60 H-60 Z" fill="#7c8a5f" />
          <Mountain x={1} y={-14} s={0.95} /><Mountain x={-27} y={5} s={0.95} /><Mountain x={28} y={6} s={0.9} />
          <path d="M-42 32 l7 -9 l9 3 l3 8 z M25 38 l6 -8 l9 2 l2 7 z M-12 50 l5 -6 l8 2 l1 5 z" fill="#c3cad4" stroke="#5c6673" strokeWidth={1} strokeLinejoin="round" />
        </>
      );
    case "desierto":
      return (
        <>
          <path d="M-60 -8 Q-30 -30 0 -12 T60 -18 V60 H-60 Z" fill="#e8cb8a" /><path d="M-60 16 Q-24 -8 10 12 T60 6 V60 H-60 Z" fill="#dcb975" /><path d="M-60 40 Q-14 18 24 36 T60 30 V60 H-60 Z" fill="#cfa85f" />
          {[[-26, 4, 1], [30, -2, 0.75], [27, 38, 0.6]].map(([x, y, s]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><ellipse cx={4} cy={0} rx={12} ry={2.6} fill="#0002" /><path d="M0 0 V-28 M0 -10 H-9 V-19 M0 -14 H8 V-23" stroke="#4d8544" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d="M-1 -2 V-27" stroke="#8fc07c" strokeWidth={1.4} strokeLinecap="round" /></g>
          ))}
          <path d="M-8 30 q5 -6 11 -1 q6 -5 9 2 q-10 5 -20 -1 z" fill="#fff8e6" stroke="#a88a52" strokeWidth={1} />
        </>
      );
  }
}

/** El hexágono con su dibujo. */
export const LandHex = memo(function LandHex({ land }: { land: Land }) {
  return (
    <g>
      <path d={HEX_PATH} fill={`url(#land-${land})`} />
      <g clipPath="url(#hex-clip)"><Scenery land={land} /></g>
      <path d={HEX_PATH} fill="none" stroke="#f3dfae" strokeWidth={5} strokeLinejoin="round" />
      <path d={HEX_PATH} fill="none" stroke="#6b4d2399" strokeWidth={1} strokeLinejoin="round" />
    </g>
  );
});

/** El dorso, antes de armar la isla. */
export const HexBack = () => (
  <g>
    <path d={HEX_PATH} fill="#2f6f86" stroke="#f3dfae" strokeWidth={5} strokeLinejoin="round" />
    <path d={HEX_PATH} transform="scale(.8)" fill="none" stroke="#f3dfae88" strokeWidth={2} strokeDasharray="6 5" />
    <path d="M0 -24 L5 -5 L24 0 L5 5 L0 24 L-5 5 L-24 0 L-5 -5 Z" fill="#f3dfae" /><circle r={5} fill="#2f6f86" />
  </g>
);

/** Dónde va la ficha adentro del terreno. */
export const TOKEN_Y = 12;
export function NumberToken({ n }: { n: number }) {
  const hot = n === 6 || n === 8;
  const dots = pips(n);
  return (
    <g>
      <ellipse cx={1} cy={3} rx={18} ry={17} fill="#0004" />
      <circle r={17.5} fill="#fdf3d9" stroke={hot ? "#b3261e" : "#8b6a3c"} strokeWidth={hot ? 2.2 : 1.4} />
      <text className="token-n" y={5} textAnchor="middle" fontSize={hot ? 21 : 13 + dots} fill={hot ? "#c0261c" : "#2b2118"}>{n}</text>
      {Array.from({ length: dots }, (_, i) => <circle key={i} cx={(i - (dots - 1) / 2) * 4.2} cy={11} r={1.5} fill={hot ? "#c0261c" : "#2b2118"} />)}
    </g>
  );
}
