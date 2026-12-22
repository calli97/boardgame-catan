"""Las dos piezas de fondo, compuestas para este juego.

  python3 musica.py carpeta
"""
import sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from midi import *

ACORDEON, CLARINETE, PIZZICATO, KALIMBA = 21, 71, 45, 108

CHORDS = {
    "G": "G2 D3 G3 B3 D4", "C": "C3 G3 C4 E4 G4", "D": "D3 A3 D4 F#4 A4", "Em": "E2 B2 E3 G3 B3", "Am": "A2 E3 A3 C4 E4", "Bm": "B2 F#3 B3 D4 F#4",
    "A": "A2 E3 A3 C#4 E4", "E": "E2 B2 E3 G#3 B3", "F#m": "F#2 C#3 F#3 A3 C#4", "Bb": "Bb2 F3 Bb3 D4 F4", "F": "F2 C3 F3 A3 C4",
}
CHORDS = {k: [pitch(n) for n in v.split()] for k, v in CHORDS.items()}


def fade(a, i, o):
    """Entra y sale suave: entre una pieza y la otra hay un respiro."""
    n, m = int(i * SR), int(o * SR)
    a[:n] *= np.linspace(0, 1, n)[:, None]
    a[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.5
    return a


def low(chord):
    """La nota del bajo, siempre en el registro grave."""
    r = CHORDS[chord][0]
    return r - 12 if r > pitch("E2") + 7 else r


def bahia():
    """La bahía: un vals lento en sol mayor, de mar calmo. La unidad es la negra."""
    s = Song(126, seed=21)
    s.track("guitarra", LAUD, 98, 46, 80); s.track("arpa", ARPA, 84, 84, 90); s.track("flauta", FLAUTA, 84, 70, 90); s.track("clarinete", CLARINETE, 82, 54, 85)
    s.track("acordeon", ACORDEON, 60, 40, 80); s.track("cuerdas", CUERDAS, 92, 64, 95); s.track("cello", CELLO, 82, 78, 80); s.track("bajo", CONTRABAJO, 96, 64, 50); s.drums(vol=70)

    A = "G D Em C G Bm C D G D Em C Am D G G".split()
    B = "Em Bm C G Am Em A D Em Bm C G Am D G G".split()
    C = "C G Am Em C G D D C G Am Em C D G G".split()
    mA = tune("B4:2 D5:1 A4:2 F#4:1 G4:1 A4:1 B4:1 C5:3 B4:2 G4:1 F#4:2 D4:1 E4:1 F#4:1 G4:1 A4:3 "
              "B4:2 D5:1 F#5:2 E5:1 E5:1 D5:1 B4:1 C5:2 E5:1 D5:1 C5:1 A4:1 F#4:1 G4:1 A4:1 G4:5 r:1")
    mB = tune("G5:2 F#5:1 F#5:1 E5:1 D5:1 E5:3 D5:2 B4:1 C5:1 D5:1 E5:1 G5:2 E5:1 C#5:1 D5:1 E5:1 D5:3 "
              "G5:2 A5:1 B5:1 A5:1 F#5:1 G5:2 E5:1 D5:3 E5:1 D5:1 C5:1 A4:1 B4:1 F#4:1 G4:5 r:1")
    mC = tune("E4:3 G4:2 D4:1 C4:1 E4:1 A4:1 G4:3 E4:2 G4:1 B4:3 A4:6 "
              "G4:3 B4:2 G4:1 C5:2 A4:1 B4:3 E5:2 D5:1 A4:2 F#4:1 G4:6")

    def strum(at, prog, vel, name="guitarra"):
        """Bajo y dos rasgueos abiertos, cuerda por cuerda."""
        for i, c in enumerate(prog):
            n, t = CHORDS[c], at + i * 3
            s.note(name, n[0], t, 2.6, vel + 8)
            for x, notes in ((1, n[1:4]), (2, n[2:5] if i % 2 else n[1:4])):
                for k, p in enumerate(notes): s.note(name, p, t + x + k * .045, 1.2, vel - 6)

    def waves(at, prog, vel):
        """El arpa sube y baja como una ola."""
        for i, c in enumerate(prog):
            n = CHORDS[c]
            for k, j in enumerate([0, 2, 4, 3, 2, 1] if i % 2 else [0, 1, 2, 3, 4, 3]):
                s.note("arpa", n[j] + 12, at + i * 3 + k / 2, 1.6, vel + (8 if k == 0 else 0))

    def pads(at, prog, vel, name="cuerdas"):
        for i, c in enumerate(prog):
            for p in CHORDS[c][1:4]: s.note(name, p, at + i * 3, 3.05, vel, 0.03)

    def bass(at, prog, vel):
        for i, c in enumerate(prog):
            s.note("bajo", low(c), at + i * 3, 1.9, vel)
            s.note("bajo", low(c) + 7, at + i * 3 + 2, .8, vel - 14)

    def brush(at, bars, vel):
        """Un sacudidor suave: la arena."""
        for b in range(bars):
            for k in range(6): s.note("perc", 70, at + b * 3 + k / 2, .2, vel + (10 if k in (2, 4) else 0))

    t = 0
    waves(t, ["G", "C", "G", "D"], 54); pads(t, ["G", "C", "G", "D"], 38)
    t += 12
    strum(t, A, 62); bass(t, A, 56); s.line("flauta", mA, t, 78, accent=3)
    t += 48
    strum(t, B, 62); bass(t, B, 62); waves(t, B, 42); pads(t, B, 40); brush(t, 16, 30); s.line("clarinete", mB, t, 78, -12, accent=3)
    t += 48
    strum(t, C, 58); bass(t, C, 62); pads(t, C, 48); brush(t, 16, 34); s.line("cello", mC, t, 86); s.line("acordeon", mC, t, 46, 12)
    t += 48
    strum(t, A, 66); bass(t, A, 68); pads(t, A, 48); waves(t, A, 44); brush(t, 16, 38); s.line("clarinete", mA, t, 74, accent=3); s.line("flauta", mA, t, 62, 12)
    t += 48
    strum(t, B, 66); bass(t, B, 70); pads(t, B, 54); brush(t, 16, 38); s.line("flauta", mB, t, 82, accent=3); s.line("acordeon", mB, t, 56, -12)
    t += 48
    waves(t, C, 56); bass(t, C, 50); pads(t, C, 40); s.line("clarinete", mC, t, 70)
    t += 48
    end = ["C", "D", "Em", "C", "G", "D", "G"]
    strum(t, end[:6], 54); waves(t, end[:6], 42); bass(t, end[:6], 50); pads(t, end[:6], 36)
    s.line("flauta", tune("E5:2 D5:1 C5:1 B4:1 A4:1 B4:2 G4:1 C5:3 B4:2 D5:1 A4:2 F#4:1 G4:6"), t, 66)
    for i, p in enumerate(("G2", "D3", "G3", "B3", "D4", "G4", "B4")): s.note("arpa", pitch(p), t + 18 + i * .22, 6, 58)
    for p in ("G3", "D4"): s.note("cuerdas", pitch(p), t + 18, 6, 38)
    return fade(s.render(), 1, 4)


def feria():
    """La feria: una danza alegre en la mayor, con violín, pizzicato, kalimba y pandereta. La unidad es la negra."""
    s = Song(116, seed=33)
    s.track("guitarra", LAUD, 100, 48, 70); s.track("pizz", PIZZICATO, 98, 82, 75); s.track("kalimba", KALIMBA, 100, 78, 80); s.track("dulce", FLAUTA_DULCE, 82, 68, 80)
    s.track("fidula", 40, 78, 46, 80); s.track("acordeon", ACORDEON, 62, 88, 75); s.track("cuerdas", CUERDAS, 86, 64, 90); s.track("bajo", CONTRABAJO, 100, 64, 45); s.track("bombo", TAIKO, 96, 60, 70); s.drums(vol=88)

    A = "A D A E A D E A".split()
    B = "F#m D A E F#m D E A".split()
    C = "D A Bm F#m D A E E".split()
    mA = tune("A4 C#5 E5 C#5 A4 C#5 E5:2  F#5 E5 D5 F#5 E5:2 D5:2  C#5 E5 A5 E5 C#5 B4 A4 C#5  B4:3 C#5 B4:2 E4:2 "
              "A4 C#5 E5 C#5 A4 C#5 E5:2  F#5 G#5 A5 F#5 D5:2 F#5:2  E5 D5 C#5 B4 G#4 B4 C#5 D5  A4:3 E4 A4:4")
    mB = tune("C#5:3 A4 C#5:2 F#5:2  A5:3 F#5 D5:4  E5:3 C#5 A4:2 C#5:2  B4:4 G#4:2 B4:2  C#5:3 A4 C#5:2 F#5:2  A5:2 G#5:2 F#5:2 D5:2  E5:2 F#5 E5 D5:2 B4:2  A4:8")
    mC = tune("F#4:2 A4:2 D5:4  C#5:2 B4:2 A4:4  D5:2 C#5:2 B4:4  A4:2 G#4:2 F#4:4  F#4:2 A4:2 D5:2 E5:2  C#5:4 A4:4  B4:2 C#5:2 D5:2 B4:2  G#4:4 B4:4")
    # Se escriben en corcheas.
    mA, mB, mC = [[(p, d / 2) for p, d in m] for m in (mA, mB, mC)]

    def strum(at, prog, vel):
        for i, c in enumerate(prog):
            n, t = CHORDS[c], at + i * 4
            for x, hard, notes in ((0, 8, n[:3]), (1, 0, n[1:]), (1.5, -12, n[2:]), (2, 4, n[:3]), (2.5, -12, n[2:]), (3, 0, n[1:]), (3.5, -10, n[2:])):
                for k, p in enumerate(notes): s.note("guitarra", p, t + x + k * .025, .55, vel + hard)

    def hop(at, prog, vel, name="pizz"):
        """Contratiempos saltarines."""
        for i, c in enumerate(prog):
            for k in range(4):
                for p in CHORDS[c][2:4 + k % 2]: s.note(name, p + 12, at + i * 4 + k + .5, .35, vel + (6 if k % 2 else 0))

    def bass(at, prog, vel):
        for i, c in enumerate(prog):
            r = low(c)
            for x, p, d in ((0, r, 1.2), (1.5, r, .4), (2, r + 7, 1), (3, r + 12 if i % 2 else r + 7, .8)): s.note("bajo", p, at + i * 4 + x, d, vel - (10 if x == 1.5 else 0))

    def pads(at, prog, vel):
        for i, c in enumerate(prog):
            for p in CHORDS[c][1:4]: s.note("cuerdas", p, at + i * 4, 4.05, vel, 0.03)

    def beat(at, bars, power):
        for b in range(bars):
            t = at + b * 4
            for x, v in ((0, 74), (2, 60), (2.5, 40)): s.note("bombo", pitch("E2"), t + x, .4, v - 12 + power * 8)
            for x in (1, 3): s.note("perc", 39 if power > 2 else 54, t + x, .2, 40 + power * 8)  # palmas o pandereta
            for k in range(8): s.note("perc", 54, t + k / 2, .2, (44 if k % 2 else 28) - 6 + power * 4)
            if power > 2 and b % 4 == 3:
                for k in range(4): s.note("bombo", pitch("A2"), t + 3 + k / 4, .2, 50 + k * 8)

    t = 0
    hop(t, ["A", "D", "A", "E"], 54); beat(t, 4, 1); s.line("kalimba", tune("E5 C#5 A4 C#5 F#5 D5 A4 D5 E5 C#5 A4 C#5 D5 B4 G#4 B4"), t, 60)
    t += 16
    strum(t, A, 58); hop(t, A, 44); bass(t, A, 62); beat(t, 8, 1); s.line("dulce", mA, t, 80, accent=2)
    t += 32
    strum(t, A, 62); hop(t, A, 48); bass(t, A, 68); beat(t, 8, 2); s.line("fidula", mA, t, 82, accent=2); s.line("kalimba", mA, t, 48)
    t += 32
    strum(t, B, 60); bass(t, B, 70); pads(t, B, 46); beat(t, 8, 2); s.line("acordeon", mB, t, 78); s.line("dulce", mB, t, 58)
    t += 32
    hop(t, C, 50); bass(t, C, 56); pads(t, C, 42); beat(t, 8, 1); s.line("kalimba", mC, t, 82, 12); s.line("fidula", mC, t, 56)
    t += 32
    strum(t, A, 64); hop(t, A, 50); bass(t, A, 74); pads(t, A, 44); beat(t, 8, 3); s.line("fidula", mA, t, 88, accent=2); s.line("dulce", mA, t, 70, 12)
    t += 32
    strum(t, B, 64); hop(t, B, 48); bass(t, B, 74); pads(t, B, 52); beat(t, 8, 3); s.line("fidula", mB, t, 88); s.line("acordeon", mB, t, 66, -12)
    t += 32
    strum(t, C, 52); bass(t, C, 58); beat(t, 8, 1); pads(t, C, 38); s.line("dulce", mC, t, 74)
    t += 32
    strum(t, A, 62); hop(t, A, 48); bass(t, A, 72); beat(t, 8, 2); s.line("fidula", mA, t, 80, accent=2); s.line("kalimba", mA, t, 54)
    t += 32
    for p in ("A2", "E3", "A3", "C#4", "E4", "A4"): s.note("guitarra", pitch(p), t, 4, 66)
    s.note("bajo", pitch("A1"), t, 4, 70); s.note("fidula", pitch("A4"), t, 3, 66); s.note("bombo", pitch("E2"), t, 1, 74)
    return fade(s.render(), .6, 3)


def make(f, title, out):
    save(f(), f"{out}/{f.__name__}.mp3", 112, title, lufs=-25)


if __name__ == "__main__":
    out = sys.argv[1]
    # Bajita, para que quede de fondo y los efectos se oigan por encima.
    with ProcessPoolExecutor(2) as ex:
        for r in [ex.submit(make, f, title, out) for f, title in ((bahia, "La bahía"), (feria, "La feria"))]: r.result()
