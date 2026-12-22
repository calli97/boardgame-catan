// Cuánto dura cada animación, en segundos. Los sonidos usan estos mismos
// tiempos: si cambia uno, cambian los dos.
import { useEffect, useRef } from "react";

/** Llama a `fn` cuando pasan esos segundos desde que cambió `key`. Con null, no hace nada. */
export function useTimeout(fn: () => void, seconds: number | null, key: string) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => {
    if (seconds === null) return;
    const t = setTimeout(() => latest.current(), seconds * 1000);
    return () => clearTimeout(t);
  }, [seconds, key]);
}

/** El armado de la isla: caen los terrenos, después las fichas, llegan los barcos y al final el bandido. */
export function assembly(tiles: number, harbors: number) {
  const tile = (i: number) => 0.1 + (i * 2.3) / tiles;
  const token = (i: number) => 2.8 + (i * 1) / tiles;
  const boat = (i: number) => 4 + (i * 0.7) / harbors;
  return { tile, token, boat, bandit: 4.9, total: 5.7 };
}

/** Las cartas que salen volando de los terrenos a los pueblos. */
export function harvest(cards: number) {
  if (!cards) return { at: () => 0, fly: 0, total: 1.1 };
  const gap = Math.min(0.11, 0.8 / cards);
  const fly = 0.75;
  return { at: (i: number) => 0.25 + i * gap, fly, total: 0.25 + cards * gap + fly + 0.35 };
}

export const DROP = 0.85;
/** Los dados ruedan, paran, y sale el total. */
export const THROW = { stop: 0.95, total: 1.75 };
export const HOP = 1;
export const SECONDS = { sorteo: 1.3, ronda: 1.9, turno: 1.5, siete: 1.9, premio: 2.3, descarte: 1.3, robo: 2.1, compra: 1.7, carta: 2.1, recibe: 1.7, banco: 1.4, trueque: 1.9, victoria: 6 };
