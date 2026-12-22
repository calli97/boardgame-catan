// Las cartas de desarrollo.
import type { CardKind } from "../logic/board.ts";
import { CARD_NAMES } from "../logic/game.ts";
import { ResourceArt, Road } from "./Pieces.tsx";

export const CARD_TEXT: Record<CardKind, string> = {
  guardia: "Mové al bandido y sacale una carta a un vecino.",
  cuadrilla: "Poné dos caminos gratis.",
  cosecha: "Llevate dos cartas del banco, las que quieras.",
  bando: "Nombrá un recurso: todos te dan los que tengan.",
  monumento: "Vale 1 punto. Queda en secreto hasta el final.",
};
const TINT: Record<CardKind, string> = { guardia: "#7b4bb3", cuadrilla: "#a8652c", cosecha: "#5c9440", bando: "#b13a45", monumento: "#c08a1e" };

function Art({ kind }: { kind: CardKind }) {
  switch (kind) {
    case "guardia":
      return (
        <g stroke="#2a2433" strokeWidth={1.8} strokeLinejoin="round">
          <path d="M24 34 V-32" stroke="#7a4a24" strokeWidth={4} /><path d="M24 -44 L30 -30 H18 Z" fill="#dfe5ec" />
          <path d="M-22 34 V14 Q-20 4 -4 3 Q12 4 14 14 V34 Z" fill="#7b4bb3" /><path d="M-17 2 V-12 Q-17 -28 -4 -29 Q9 -28 9 -12 V2 L-1 8 H-7 Z" fill="#c4ccd6" /><path d="M-13 -11 H5 M-4 -11 V4" strokeWidth={4} /><path d="M-4 -29 Q-8 -42 8 -42 Q4 -36 -1 -29 Z" fill="#c0392b" />
          <path d="M-29 8 L-13 4 L3 8 Q3 27 -13 35 Q-29 27 -29 8 Z" fill="#f2c24b" /><path d="M-13 11 V28 M-21 18 H-5" strokeWidth={3} />
        </g>
      );
    case "cuadrilla":
      return (
        <g>
          <g transform="translate(-4 22) rotate(-14) scale(1.1)"><Road color="naranja" /></g><g transform="translate(5 2) rotate(-14) scale(1.1)"><Road color="naranja" /></g>
          <g stroke="#2f2013" strokeWidth={1.8} strokeLinejoin="round"><path d="M-22 6 L14 -38" stroke="#7a4a24" strokeWidth={5} /><path d="M-6 -42 Q12 -44 28 -24 Q12 -34 -2 -32 Z" fill="#aeb7c2" /><path d="M22 6 L-12 -32" stroke="#936033" strokeWidth={5} /><path d="M-10 -28 L-24 -30 Q-28 -46 -18 -48 L-5 -36 Z" fill="#c4ccd6" /></g>
        </g>
      );
    case "cosecha":
      return (
        <g>
          <g transform="translate(-14 -20) scale(.95)"><ResourceArt kind="trigo" /></g><g transform="translate(15 -18) scale(.8)"><ResourceArt kind="piedra" /></g><g transform="translate(0 -4) scale(.75)"><ResourceArt kind="ladrillo" /></g>
          <path d="M-32 4 H32 L25 32 Q0 38 -25 32 Z" fill="#c98f4a" stroke="#5e3a1c" strokeWidth={2} /><path d="M-30 13 H30 M-28 22 H28 M-16 5 L-12 34 M0 5 V36 M16 5 L12 34" stroke="#8a5a2b" strokeWidth={2} fill="none" />
        </g>
      );
    case "bando":
      return (
        <g stroke="#5e3a1c" strokeWidth={1.8} strokeLinejoin="round">
          <path d="M-24 -34 H22 Q30 -34 28 -25 H20 V22 Q20 32 10 32 H-28 Q-18 30 -18 20 V-26 Q-18 -34 -24 -34 Z" fill="#fff3d3" /><path d="M-28 32 Q-34 24 -26 22 H12 Q8 30 14 32" fill="#ecd9a8" />
          <path d="M-10 -22 H12 M-10 -13 H12 M-10 -4 H12 M-10 5 H4" stroke="#8b6a3c" strokeWidth={3} /><path d="M8 14 L4 32 L12 27 L20 32 L16 14 Z" fill="#8e1f2b" /><circle cx={12} cy={11} r={9} fill="#c0392b" /><path d="M12 5.500 L13.700 9 L17.500 9.500 L14.800 12 L15.500 16 L12 14 L8.500 16 L9.200 12 L6.500 9.500 L10.300 9 Z" fill="#f6c95a" stroke="none" />
        </g>
      );
    case "monumento":
      return (
        <g stroke="#4a3d2c" strokeWidth={1.8} strokeLinejoin="round">
          <path d="M-4 -30 L-40 -40 V-18 Z M4 -30 L40 -40 V-18 Z" fill="#ffe58a" stroke="none" opacity={0.85} />
          <path d="M-32 34 Q-20 20 0 22 Q22 20 32 34 Z" fill="#8f9a6e" /><path d="M-13 26 L-8 -20 H8 L13 26 Z" fill="#fffaf0" /><path d="M-11.500 12 L-10 0 H10 L11.500 12 Z M-9 -9 L-8 -20 H8 L9 -9 Z" fill="#c0392b" />
          <rect x={-11} y={-23} width={22} height={4} fill="#4a3d2c" /><rect x={-6.500} y={-36} width={13} height={13} fill="#ffe08a" /><path d="M-9 -36 L0 -46 L9 -36 Z" fill="#8e1f2b" /><path d="M-3.500 26 V18 Q0 14 3.500 18 V26 Z" fill="#4a3d2c" />
        </g>
      );
  }
}

/** Una carta de desarrollo. Con `kind` null, el dorso. */
export function DevCardFace({ kind }: { kind: CardKind | null }) {
  return (
    <svg className="dev-card" viewBox="-52 -72 104 144" role="img" aria-label={kind ? CARD_NAMES[kind] : "Carta de desarrollo"}>
      <rect x={-50} y={-70} width={100} height={140} rx={10} fill="#fffaf0" stroke="#4a3d2c" strokeWidth={2} />
      {kind ? (
        <><rect x={-44} y={-64} width={88} height={128} rx={6} fill={TINT[kind]} /><rect x={-40} y={-60} width={80} height={96} rx={5} fill="#f8edcf" /><g transform="translate(0 -11) scale(.92)"><Art kind={kind} /></g><text y={54} textAnchor="middle" className="dev-name">{CARD_NAMES[kind]}</text></>
      ) : (
        <><rect x={-44} y={-64} width={88} height={128} rx={6} fill="#23425c" /><rect x={-38} y={-58} width={76} height={116} rx={4} fill="none" stroke="#e6c069" strokeWidth={2} /><circle r={25} fill="none" stroke="#e6c069" strokeWidth={2} /><path d="M0 -36 L6 -6 L36 0 L6 6 L0 36 L-6 6 L-36 0 L-6 -6 Z" fill="#e6c069" /></>
      )}
    </svg>
  );
}
