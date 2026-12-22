import type { Land, Resource } from "../logic/board.ts";

export const PLAYER_COLORS: Record<string, string> = {
  rojo: "#d0392f", azul: "#2f6fcf", blanco: "#f7f4ec", naranja: "#f0801f", violeta: "#8a4fd0", negro: "#34373d",
};
/** El mismo color en sombra, para los techos y los costados. */
export const PLAYER_SHADES: Record<string, string> = {
  rojo: "#8c1f18", azul: "#1c4687", blanco: "#b9b2a0", naranja: "#a8520a", violeta: "#57298f", negro: "#15171a",
};
/** Color del texto encima de cada uno. */
export const inkOn = (color: string): string => (color === "blanco" ? "#1f2328" : "#fff");

export const RESOURCE_COLORS: Record<Resource, string> = { madera: "#3f7d3a", ladrillo: "#c0562f", lana: "#8fbf5a", trigo: "#e3ad2b", piedra: "#7d8796" };
export const RESOURCE_NAMES: Record<Resource, string> = { madera: "Madera", ladrillo: "Ladrillo", lana: "Lana", trigo: "Trigo", piedra: "Piedra" };
export const LAND_NAMES: Record<Land, string> = { bosque: "Bosque", cantera: "Cantera", pradera: "Pradera", trigal: "Trigal", sierra: "Sierra", desierto: "Desierto" };
export const LAND_COLORS: Record<Land, [string, string]> = {
  bosque: ["#4d8f47", "#2c6532"], cantera: ["#dd8a5a", "#b3562f"], pradera: ["#b4d977", "#84b64d"],
  trigal: ["#f6d265", "#dfa42a"], sierra: ["#aab4c2", "#77828f"], desierto: ["#f0dca6", "#d9b974"],
};
