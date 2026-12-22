// Qué animar en cada jugada. Una jugada puede tener varios pasos (los dados y
// después la cosecha), y cada paso dice cómo se ve la isla mientras dura.
import type { GameEvent, Table, View } from "../logic/state.ts";

type Of<T extends GameEvent["type"]> = Extract<GameEvent, { type: T }>;
/** Lo que se dibuja en el tablero. */
export type Scene = Pick<Table, "tiles" | "harbors" | "roads" | "towns" | "bandit">;
type Draw = Table["draw"]["dice"];
/** Un cartel grande sobre la isla, que ven todos. */
export type Notice =
  | { kind: "turno"; player: string; founding: boolean }
  | { kind: "siete"; player: string; owed: Record<string, number> }
  | { kind: "premio"; event: Of<"premio"> };
export type Step = { map: Scene } & (
  | { type: "armado" }
  | { type: "sorteo"; event: Of<"sorteo">; draw: Draw }
  | { type: "ronda"; why: "desempate" | "empieza"; players: string[]; draw: Draw }
  | { type: "cartel"; notice: Notice }
  | { type: "construir"; event: Of<"construir"> }
  | { type: "dados"; event: Of<"dados"> }
  /** `number` es null en la cosecha del segundo pueblo. */
  | { type: "cosecha"; event: Of<"cosecha">; number: number | null }
  | { type: "descarte"; event: Of<"descarte"> }
  | { type: "bandido"; event: Of<"bandido"> }
  | { type: "robo"; event: Of<"robo">; cards: number }
  | { type: "compra"; event: Of<"compra"> }
  | { type: "carta"; event: Of<"carta"> }
  | { type: "recibe"; event: Of<"recibe"> }
  | { type: "banco"; event: Of<"banco"> }
  | { type: "trueque"; event: Of<"trueque"> }
  | { type: "victoria"; player: string }
);
export type Effect = Step[];

const scene = ({ tiles, harbors, roads, towns, bandit }: Scene): Scene => ({ tiles, harbors, roads, towns, bandit });

function beginsTurn(prev: View, next: View): Notice | null {
  if (next.phase === "fundar" && (prev.phase !== "fundar" || prev.founding.queue.length !== next.founding.queue.length)) return { kind: "turno", player: next.turn, founding: true };
  return next.phase === "tirar" && prev.turns !== next.turns ? { kind: "turno", player: next.turn, founding: false } : null;
}

export function planEffect(prev: View, next: View): Effect | null {
  // Cómo se ve la isla hasta acá: cada suceso le suma lo suyo.
  let now = scene(prev);
  let draw: Draw = prev.draw.dice;
  let number: number | null = null;
  const steps: Step[] = [];
  for (const e of next.events) {
    switch (e.type) {
      case "armado":
        now = scene(next);
        steps.push({ type: "armado", map: now });
        break;
      case "sorteo":
        draw = { ...draw, [e.player]: e.dice };
        steps.push({ type: "sorteo", event: e, draw, map: now });
        break;
      case "desempate":
        steps.push({ type: "ronda", why: "desempate", players: e.players, draw, map: now });
        break;
      case "empieza":
        steps.push({ type: "ronda", why: "empieza", players: [e.player], draw, map: now });
        break;
      case "construir": {
        // La ciudad cae sobre el pueblo, que ya no se ve.
        const { [e.at]: _, ...others } = now.towns;
        steps.push({ type: "construir", event: e, map: e.piece === "ciudad" ? { ...now, towns: others } : now });
        now = e.piece === "camino" ? { ...now, roads: { ...now.roads, [e.at]: e.player } } : { ...now, towns: { ...now.towns, [e.at]: { player: e.player, city: e.piece === "ciudad" } } };
        break;
      }
      case "dados":
        number = e.dice[0] + e.dice[1];
        steps.push({ type: "dados", event: e, map: now });
        if (number === 7) steps.push({ type: "cartel", notice: { kind: "siete", player: e.player, owed: next.owed }, map: now });
        break;
      case "bandido":
        steps.push({ type: "bandido", event: e, map: { ...now, bandit: -1 } });
        now = { ...now, bandit: e.to };
        break;
      case "robo":
        steps.push({ type: "robo", event: e, cards: prev.handCount[e.from]!, map: now });
        break;
      case "cosecha":
        if (number !== null || e.gains.length) steps.push({ type: "cosecha", event: e, number, map: now });
        break;
      case "premio":
        if (e.player) steps.push({ type: "cartel", notice: { kind: "premio", event: e }, map: now });
        break;
      case "descarte":
      case "compra":
      case "carta":
      case "recibe":
      case "banco":
      case "trueque":
        steps.push({ type: e.type, event: e, map: now } as Step);
        break;
    }
  }
  // La oferta y las respuestas no pasan por acá: se ven al momento, sin frenar a quien contesta.
  const turn = beginsTurn(prev, next);
  if (turn) steps.push({ type: "cartel", notice: turn, map: now });
  if (next.winner && !prev.winner) steps.push({ type: "victoria", player: next.winner, map: now });
  return steps.length ? steps : null;
}

/** Dónde pasa el paso, para llevar el mapa hasta ahí en pantallas chicas. */
export function focusOf(step: Step): { kind: "hex" | "corner" | "edge"; id: number } | null {
  if (step.type === "construir") return { kind: step.event.piece === "camino" ? "edge" : "corner", id: step.event.at };
  if (step.type === "bandido") return { kind: "hex", id: step.event.to };
  return null;
}
