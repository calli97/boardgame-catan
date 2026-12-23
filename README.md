# Colonos de la Isla

Un juego de poblar, juntar recursos y comerciar, de 3 a 6 jugadores, para
[Boardgames-host](https://github.com/calli97/Boardgames-host). Se instala desde
el panel del admin con `calli97/boardgame-catan`.

Usa mecánicas clásicas del género. El nombre, los textos, los dibujos, los
sonidos y la música son propios; no está asociado a ninguna marca.

## Reglas (tal como están implementadas)

- **Objetivo:** llegar a 10 puntos en el turno propio. Un pueblo da 1, una
  ciudad 2, la ruta más larga 2, la guardia mayor 2 y cada monumento 1.
- **Tablero:** la isla se arma al azar en cada partida, con una animación. Nunca
  quedan juntos dos terrenos con 6 u 8. En la sala se puede elegir uno fijo.
- **Preparación:** empieza quien saca más con los dados. Cada uno funda un
  pueblo con su camino, y en la segunda vuelta, que va al revés, otro más, que
  ya le da una carta por cada terreno que toca.
- **Turno:** tirar los dados y después comerciar y construir en cualquier orden,
  las veces que se quiera.
- **Cosecha:** los terrenos con el número que salió dan 1 carta por pueblo y 2
  por ciudad. Si el banco no alcanza para todos los que cobran un recurso, no
  cobra nadie; si es para uno solo, se lleva lo que haya.
- **Con un 7:** quien tenga más de 7 cartas devuelve la mitad, a elección. Quien
  tiró mueve al bandido, que frena la cosecha de ese terreno, y le saca una
  carta a un vecino.
- **Comercio entre jugadores:** solo ofrece quien tiene el turno, cuando quiera
  después de tirar: elige qué da y qué pide. Los demás aceptan o no, y él
  decide con quién cierra.
- **Comercio con el banco:** 4 iguales por 1; con puertos, 3 o 2.
- **Construcción:** los pueblos van a dos bordes o más de cualquier otro. Cada
  uno tiene 15 caminos, 5 pueblos y 4 ciudades.
- **Cartas de desarrollo:** una por turno y nunca la recién comprada. Se pueden
  usar antes de tirar.

| Carta | Qué hace |
|---|---|
| Guardia | Mueve al bandido y le saca una carta a un vecino |
| Cuadrilla | Dos caminos gratis |
| Buen año | Dos cartas del banco, a elección |
| Bando real | Todos entregan lo que tengan de un recurso |
| Monumento | 1 punto secreto |

La **ruta más larga** pide 5 caminos seguidos y la **guardia mayor** 3 guardias
usadas; las dos pasan de mano solo si alguien las supera. Un pueblo ajeno corta
la ruta.

### Con 5 o 6 jugadores

La isla pasa sola de 19 a 30 terrenos y de 9 a 11 puertos, y hay más cartas: 24
de cada recurso y 34 de desarrollo. No hay ronda extra de construcción: solo
construye quien tiene el turno.

### Opciones de la sala

| Opción | Por defecto |
|---|---|
| Tablero: al azar en cada partida o fijo | al azar |

De los demás se ve cuántas cartas tienen, no cuáles. Qué se robó lo ven solo
los dos que participan.

## En la mesa

Cada cosa la hace un jugador con la mano y la ven todos:

- Cualquiera arma la isla y cada uno tira sus dados.
- Las piezas se ponen tocando la isla; alcanza con tocar cerca. En el celular,
  el primer toque muestra la pieza y "Poner acá" la confirma.
- Para robar se elige a quién y cuál de sus cartas, dadas vuelta.
- La oferta queda sobre la isla hasta que se cierra o se retira.
- Si alguien no está, a los 10 segundos cualquiera puede tirar por él en el
  sorteo, y a los 30 devolver al azar las cartas que debe por el 7.

## Animaciones y sonido

Qué se anima sale de los sucesos de la última jugada (`src/client/effects.ts`),
cuánto dura está en `src/client/timing.ts` y qué suena en
`src/client/sound/cues.ts`. El botón "Animar" las
apaga. Se anima aunque el sistema pida "reducir movimiento", porque un escritorio
remoto lo pide solo (`animated.ts`).

Cada animación empieza cuando el navegador está dibujando la ventana
(`drawing.ts`). Si otra ventana la tapa, espera y se ve al volver. Si la partida
avanzó más de tres jugadas mientras tanto, va directo a las últimas.

La música y los efectos tienen cada uno un botón para apagarlos y una barra de
volumen. Todo arranca con el primer toque, porque el navegador no deja sonar
nada antes. Al recargar vuelven prendidos y al máximo: el juego corre sin acceso
al almacenamiento.

Las dos piezas y los efectos se generan con `scripts/sonidos/`. Los
instrumentos salen de FluidR3 GM, de Frank Wen (licencia MIT).

```bash
sudo apt install fluidsynth fluid-soundfont-gm ffmpeg && pip install numpy
python3 scripts/sonidos/musica.py src/client/sound/musica
python3 scripts/sonidos/efectos.py src/client/sound/efectos
```

## Desarrollo

```bash
npm install
npm run dev      # host de prueba: cambiá de jugador arriba; ?n=6 para 6
npm test
npm run build    # dist/ + chequeo de logic.js
```

Publicar: subir `version` en `boardgame.json` y `package.json` y pushear el tag
`vX.Y.Z`; la Action arma el zip y crea el release.
