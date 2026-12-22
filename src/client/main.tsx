import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./style.css";

async function main() {
  // `npm run dev` abre la página sola: arranca el host de prueba (corre las
  // reglas acá y muestra esta misma UI en un iframe). En el host real, o
  // dentro de ese iframe, se muestra el juego. `?n=6` cambia cuántos juegan.
  if (import.meta.env.DEV && window.parent === window) {
    const [{ startDevHarness }, { makePlayers }, game, { COLORS }] = await Promise.all([
      import("@boardgames/react/dev"), import("@boardgames/testing/browser"), import("../logic/game.ts"), import("../logic/state.ts"),
    ]);
    const n = Number(new URLSearchParams(location.search).get("n")) || 4;
    startDevHarness({ game: game.default, players: makePlayers(n, COLORS), options: { tablero: "azar" } });
    return;
  }
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
main();
