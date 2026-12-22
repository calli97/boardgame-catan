// Qué suena en cada paso de la animación, y a los cuántos segundos. Los tiempos
// son los de `timing.ts`: si cambia una animación, cambia sola.
import type { GameEvent } from "../../logic/state.ts";
import type { CardKind, Resource } from "../../logic/board.ts";
import type { Step } from "../effects.ts";
import { assembly, harvest, HOP, THROW } from "../timing.ts";

export type Sound =
  | "loseta" | "ficha" | "mar" | "campanaBarco" | "dado1" | "dado2" | "cubilete" | "turno" | "miTurno" | "empieza"
  | "camino" | "pueblo" | "ciudad" | "madera" | "ladrillo" | "lana" | "trigo" | "piedra" | "nada" | "siete" | "bandido" | "salto" | "robo"
  | "carta" | "guardia" | "cuadrilla" | "cosecha" | "bando" | "monedas" | "oferta" | "acepta" | "rechaza" | "trato" | "premio" | "victoria";

export interface Cue {
  sound: Sound;
  /** Segundos desde que empieza el paso. */
  at: number;
  gain?: number;
}

const CARD: Record<Exclude<CardKind, "monumento">, Sound> = { guardia: "guardia", cuadrilla: "cuadrilla", cosecha: "cosecha", bando: "bando" };

export function cuesOf(step: Step, me: string | null): Cue[] {
  switch (step.type) {
    case "armado": {
      const { tiles, harbors } = step.map;
      const t = assembly(tiles.length, harbors.length);
      return [
        { sound: "mar", at: 0 },
        ...tiles.map((_, i): Cue => ({ sound: "loseta", at: t.tile(i) + 0.4, gain: 0.55 + (i % 3) * 0.15 })),
        // Las fichas caen muy seguidas: suena una de cada dos.
        ...tiles.flatMap((_, i): Cue[] => (i % 2 ? [] : [{ sound: "ficha", at: t.token(i) + 0.1, gain: 0.7 }])),
        { sound: "campanaBarco", at: t.boat(0) + 0.3 },
        { sound: "bandido", at: t.bandit + 0.1 },
      ];
    }
    case "sorteo":
      return [{ sound: "dado1", at: 0.35 }, { sound: "dado2", at: 0.42 }];
    case "ronda":
      return [{ sound: step.why === "empieza" ? "empieza" : "turno", at: 0.1 }];
    case "cartel": {
      const n = step.notice;
      if (n.kind === "siete") return [{ sound: "siete", at: 0 }];
      if (n.kind === "premio") return [{ sound: "premio", at: 0 }];
      return [{ sound: n.player === me ? "miTurno" : "turno", at: 0 }];
    }
    case "construir":
      return [{ sound: step.event.piece, at: 0.28 }];
    case "dados":
      return [{ sound: "cubilete", at: 0 }, { sound: "dado1", at: THROW.stop * 0.45 }, { sound: "dado2", at: THROW.stop * 0.6 }];
    case "cosecha": {
      const cards = step.event.gains.reduce((a, g) => a + g.n, 0);
      if (!cards) return [{ sound: "nada", at: 0.1 }];
      const t = harvest(cards);
      // Cada recurso suena una vez, cuando sale su primera carta.
      const seen: Resource[] = [];
      const out: Cue[] = [];
      let i = 0;
      for (const g of step.event.gains) {
        if (!seen.includes(g.resource)) {
          seen.push(g.resource);
          out.push({ sound: g.resource, at: t.at(i) + 0.05 });
        }
        i += g.n;
      }
      return out;
    }
    case "descarte":
      return [{ sound: "carta", at: 0.1 }, { sound: "carta", at: 0.55 }];
    case "bandido":
      return [...[1, 2, 3, 4].map((i): Cue => ({ sound: "salto", at: (i * HOP) / 4 - 0.03 })), { sound: "bandido", at: HOP * 0.9 }];
    case "robo":
      return [{ sound: "robo", at: 0.25 }, { sound: "carta", at: 0.95 }];
    case "compra":
      return [{ sound: "monedas", at: 0 }, { sound: "carta", at: 0.4 }];
    case "carta":
      return [{ sound: "carta", at: 0.1 }, { sound: CARD[step.event.kind as keyof typeof CARD], at: 0.4 }];
    case "recibe":
      return [{ sound: "carta", at: 0.1 }, { sound: "carta", at: 0.35 }];
    case "banco":
      return [{ sound: "monedas", at: 0.25 }];
    case "trueque":
      return [{ sound: "trato", at: 0.1 }, { sound: "carta", at: 0.7 }];
    case "victoria":
      return [{ sound: "victoria", at: 0.1 }];
  }
}

/** Las ofertas y las respuestas, que no pasan por los pasos. */
export function tableCues(events: GameEvent[]): Cue[] {
  return events.flatMap((e): Cue[] => (e.type === "oferta" ? [{ sound: "oferta", at: 0 }] : e.type === "respuesta" ? [{ sound: e.accept ? "acepta" : "rechaza", at: 0 }] : []));
}
