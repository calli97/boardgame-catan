"""Los efectos: dados, losetas, martillos y animales se calculan acá; las
melodías salen de los mismos instrumentos que la música.

  python3 efectos.py carpeta
"""
import sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from midi import *

rng = np.random.default_rng(3)


def T(sec): return np.arange(int(sec * SR)) / SR
def noise(sec): return rng.normal(0, 1, int(sec * SR))


def band(x, lo, hi, soft=0.3):
    """Deja pasar de lo a hi (Hz), con bordes suaves."""
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6
    g = 1 / (1 + (lo / f) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft))
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))


def modes(sec, parts):
    """Golpe de un objeto: suma de (frecuencia, volumen, caída en segundos)."""
    t = T(sec)
    return sum(a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / d) for f, a, d in parts)


def mix(sec, *parts):
    """Suma (cuándo, sonido, volumen)."""
    out = np.zeros(int(sec * SR))
    for at, x, g in parts:
        i = int(at * SR)
        x = x[: max(0, len(out) - i)]
        out[i : i + len(x)] += x * g
    return out


def room(x, sec=0.5, wet=0.2, tail=None):
    """Reverberación corta, para que no suene pegado al oído."""
    n = len(x) + int((tail if tail is not None else sec) * SR)
    t = T(sec)
    ir = band(rng.normal(0, 1, len(t)) * np.exp(-t * 6.9 / sec), 200, 5000)
    ir /= np.sqrt((ir**2).sum())
    size = 1 << int(np.ceil(np.log2(n + len(ir))))
    return np.pad(x, (0, n - len(x))) + wet * np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[:n]


def play(upm, *tracks, tail=1.2, drums=()):
    """Toca (instrumento, volumen, notas, fuerza[, desde]) y lo deja en un canal."""
    s = Song(upm, seed=5)
    for i, (prog, vol, notes, vel, *at) in enumerate(tracks):
        s.track(i, prog, vol, 64, 90)
        s.line(i, tune(notes), at[0] if at else 0, vel)
    if drums:
        s.drums(vol=120, reverb=80)
        for at, p, vel in drums: s.note("perc", p, at, .3, vel, 0.004)
    return s.render(0.9, tail).mean(1)


# --- Golpes sueltos -------------------------------------------------------

def click(f, hard=1.0):
    """Dado de hueso contra madera o contra otro dado."""
    n = band(noise(0.012), 1500, 9000) * np.exp(-T(0.012) / 0.002)
    return mix(0.12, (0, modes(0.12, [(f, 1, .012), (f * 1.52, .6, .008), (f * 2.31, .35, .005), (f * 0.19, .5, .02)]), 1), (0, n, .5 * hard))


def thump(f=90, sec=0.3):
    """Golpe grave: algo pesado que cae."""
    t = T(sec)
    return np.sin(2 * np.pi * (f * t + f * 0.05 * (1 - np.exp(-t / 0.02)))) * np.exp(-t / (sec / 4)) + 0.25 * band(noise(sec), 100, 900) * np.exp(-t / 0.025)


def clang(f, sec=0.9):
    """Metal contra metal: parciales que no son armónicos y un chasquido."""
    p = [(f * r * rng.uniform(.99, 1.01), a, sec * d) for r, a, d in [(1, .6, .22), (1.47, .8, .2), (2.09, 1, .17), (2.56, .7, .15), (3.39, .8, .11), (4.08, .5, .09), (5.24, .5, .06), (6.7, .3, .04)]]
    t = T(sec)
    return modes(sec, p) + 1.6 * band(noise(sec), 2500, 12000) * np.exp(-t / 0.018)


def scrape(sec, lo, hi):
    t = T(sec)
    return band(noise(sec), lo, hi) * np.sin(np.pi * t / sec) ** 2


def voice(sec, pitch_at, formants, breath=.1):
    """Un animal: zumbido con tono que varía, filtrado por la forma de la boca."""
    t = T(sec)
    ph = 2 * np.pi * np.cumsum(pitch_at(t)) / SR
    buzz = sum(np.sin(k * ph) / k for k in range(1, 28)) + breath * noise(sec)
    return sum(g * band(buzz, f / 1.25, f * 1.25, .5) for f, g in formants)


# --- Armar la isla ---------------------------------------------------------

def mar():
    """Una ola que rompe en la playa y se retira."""
    n, t = 5.6, T(5.6)
    wash = band(noise(n), 250, 3500) * (np.exp(-((t - 1.3) / .6) ** 2) + .6 * np.exp(-((t - 3.7) / .8) ** 2))
    deep = band(noise(n), 40, 300) * (.5 + .5 * np.sin(2 * np.pi * t / 2.6 - 1))
    foam = band(noise(n), 3000, 10000) * np.exp(-((t - 1.9) / .7) ** 2)
    return mix(n, (0, wash, .8), (0, deep, .5), (0, foam, .35)) * np.minimum(1, t / .3) * np.minimum(1, (n - t) / .8)


def loseta():
    """Un terreno de cartón grueso que cae en la mesa."""
    t = T(.12)
    return room(mix(.3, (0, thump(150, .16), .9), (0, band(noise(.12), 400, 2600) * np.exp(-t / .012), 1), (.05, click(420), .15)), .2, .15)


def ficha(): return room(mix(.25, (0, click(900), .8), (.045, click(1050), .35), (.08, click(1120), .15)), .15, .15)


def campana_barco():
    """Dos toques de la campana de a bordo."""
    bell = modes(1.6, [(1180, 1, .5), (1187, .6, .55), (2360, .5, .3), (3230, .35, .2), (4900, .2, .1), (590, .25, .6)])
    return room(mix(2, (0, bell, 1), (.32, bell, .8)), .7, .2, .3)


# --- Dados y carteles ------------------------------------------------------

def dado(k):
    parts, at, gap = [], 0, .1 + .02 * k
    for i in range(6):
        parts.append((at, click(rng.uniform(640, 900) * (1 + .12 * k)), .95 ** i * rng.uniform(.6, 1) * .8 ** i))
        at += gap * .78 ** i + .02
    return room(mix(.65, *parts, (0, thump(190, .1), .35)), .2, .18)


def cubilete():
    """Los dados se sacuden en el cubilete y salen."""
    parts = [(i * .058 + rng.uniform(0, .015), click(rng.uniform(480, 760), .6), rng.uniform(.4, .9)) for i in range(8)]
    return room(mix(.75, *parts, (.44, scrape(.24, 500, 3000), .3)), .12, .25)


def turno(): return play(120, (KALIMBA, 120, "E5:.5 A5:1", 92), tail=.6)
def mi_turno(): return play(150, (FLAUTA_DULCE, 112, "A4:.5 C#5:.5 E5:.5 A5:1.5", 100), (KALIMBA, 120, "A4:.5 C#5:.5 E5:.5 A5:1.5", 100), (GUITARRA, 118, "r:1.5 A3:1.5", 90), tail=.8)
def empieza(): return play(150, (ACORDEON, 104, "E5:.5 E5:.5 F#5:.5 G#5:.5 A5:2", 98), (GUITARRA, 122, "A3:1 E3:1 A3:2", 100), (TAIKO, 120, "E2:1 E2:1 A2:2", 100), tail=.9)
def nada(): return play(120, (PIZZICATO, 124, "E4:.5 C4:.5 A3:1", 88), tail=.5)
def siete(): return room(play(110, (CELLO, 120, "A2:.5 Bb2:.5 A2:.5 G#2:1.6", 108), (TIMBAL, 120, "r:1.5 E2:1.6", 112), (PIZZICATO, 110, "A3:.5 Bb3:.5 A3:.5 G#3:1", 100), tail=.6), .4, .1)
def premio(): return play(160, (TROMPETA, 96, "E4:.5 A4:.5 C#5:.5 E5:1 C#5:.5 E5:2", 98), (CORNO, 100, "C#4:.5 E4:.5 A4:.5 C#5:1 A4:.5 C#5:2", 92), (TIMBAL, 118, "A2:1.5 E2:1.5 A2:2", 104), (KALIMBA, 100, "r:3 A5:.25 C#6:.25 E6:.25 A6:1", 90), tail=1)


def victoria():
    s = play(150, (TROMPETA, 98, "A4:.5 A4:.5 A4:.5 E5:1.5 C#5:.5 D5:.5 E5:1 F#5:1 G#5:1 A5:4", 104), (CORNO, 104, "E4:.5 E4:.5 E4:.5 C#5:1.5 A4:.5 A4:.5 C#5:1 D5:1 B4:1 C#5:4", 98),
             (CUERDAS, 110, "A3:3 D4:1 E4:1 D4:1 E4:1 A3:4", 96), (ACORDEON, 92, "C#5:3 F#5:1 E5:1 A5:1 B5:1 A5:4", 88), (TIMBAL, 122, "A2:1.5 E2:1.5 A2:1 A2:1 D3:1 E2:1 A2:4", 112), tail=1.6,
             drums=[(x, 54, 90) for x in (0, 1.5, 3, 4, 5, 6, 7, 7.5, 8, 8.5)] + [(7, 49, 100)])
    n = len(s) / SR
    t = T(n)[: len(s)]
    crowd = sum(voice(n, lambda t, f=f: f * (1 + .03 * np.sin(2 * np.pi * rng.uniform(3, 5) * t)), [(700, 1), (1200, .6)], .6)[: len(s)] for f in (180, 235, 290, 340))
    crowd = crowd / np.abs(crowd).max() * np.minimum(1, np.maximum(0, t - 2.6) / .5) * np.minimum(1, (n - t) / 1.6)
    return mix(n, (0, s / np.abs(s).max(), 1), (0, crowd, .16))


# --- Construir -------------------------------------------------------------

def hammer(f=520): return mix(.2, (0, click(f), 1), (0, thump(170, .12), .6), (0, modes(.15, [(2900, .25, .02), (4100, .15, .015)]), 1))
def stone(f=310): return mix(.25, (0, thump(95, .22), 1), (0, band(noise(.15), 300, 2200) * np.exp(-T(.15) / .018), .8), (.02, click(f), .5))


def camino():
    """Tablones que se apoyan uno tras otro."""
    return room(mix(.6, (0, hammer(430), 1), (.13, hammer(480), .7), (.25, hammer(520), .8)), .2, .16)


def pueblo():
    """Martillazos y la puerta que se cierra."""
    return room(mix(.95, (0, thump(110, .25), 1), (0, hammer(560), .7), (.17, hammer(620), .8), (.32, hammer(620), .8), (.5, thump(130, .2), .7), (.5, click(380), .8)), .25, .18)


def ciudad():
    """Piedra sobre piedra y la campana de la torre."""
    bell = modes(1.7, [(523, 1, .55), (1046, .6, .4), (1254, .45, .35), (1568, .4, .25), (2090, .25, .18), (262, .4, .7)])
    return room(mix(2.1, (0, stone(), 1), (.15, stone(280), .9), (.3, stone(330), .9), (.46, bell, .55)), .5, .2, .3)


# --- Recursos --------------------------------------------------------------

def madera():
    """Dos hachazos y el tronco que cruje."""
    chop = mix(.25, (0, thump(180, .14), .9), (0, band(noise(.1), 700, 5000) * np.exp(-T(.1) / .012), 1), (0, click(340), .8))
    crack = [(rng.uniform(.34, .62), band(noise(.02), 900, 6000) * np.exp(-T(.02) / .004), rng.uniform(.2, .7)) for _ in range(14)]
    return room(mix(.85, (0, chop, 1), (.2, chop, .9), *crack), .35, .18)


def ladrillo():
    """Ladrillos que se apilan."""
    brick = lambda f: mix(.2, (0, modes(.2, [(f, 1, .025), (f * 1.83, .7, .018), (f * 2.9, .4, .01)]), 1), (0, scrape(.1, 1200, 5000), .35), (0, thump(140, .12), .5))
    return room(mix(.62, (0, brick(980), 1), (.14, brick(1120), .9), (.28, brick(1050), .95)), .2, .16)


def lana():
    """Una oveja."""
    bleat = lambda sec, f: voice(sec, lambda t: f * (1 + .06 * np.sin(2 * np.pi * 9.5 * t) - .12 * t / sec), [(720, 1), (1300, .8), (2500, .35)]) * np.minimum(1, T(sec) / .04) * np.minimum(1, (sec - T(sec)) / .12) * (1 + .45 * np.sin(2 * np.pi * 9.5 * T(sec)))
    return room(mix(.8, (0, bleat(.62, 330), 1)), .3, .15)


def trigo():
    """La guadaña en el trigal."""
    rustle = band(noise(.75), 2500, 9000) * np.repeat(rng.uniform(.2, 1, 60), int(.75 * SR / 60) + 1)[: int(.75 * SR)]
    return room(mix(.8, (0, scrape(.3, 2500, 9500), 1), (.02, modes(.4, [(3900, .15, .1), (5200, .1, .07)]), 1), (.32, scrape(.34, 2200, 9000), .9), (0, rustle * np.sin(np.pi * T(.75) / .75), .3)), .2, .12)


def piedra():
    """El pico contra la roca, y cascotes."""
    bits = [(rng.uniform(.3, .75), click(rng.uniform(700, 1500)), rng.uniform(.06, .22)) for _ in range(10)]
    return room(mix(.95, (0, clang(1650, .4), .55), (0, stone(500), .8), (.24, clang(1720, .4), .5), (.24, stone(520), .8), *bits), .4, .2)


# --- El bandido y las cartas -----------------------------------------------

def salto():
    crunch = band(noise(.12), 500, 3600) * np.exp(-T(.12) / .024)
    return room(mix(.2, (0, thump(85, .14), .9), (.01, crunch, .4)), .1, .12)


def bandido():
    """Unas monedas que no son suyas y un clarinete bajo que se ríe."""
    laugh = play(170, (71, 118, "E3:.5 C3:.5 E3:.5 C3:.5 Bb2:1.4", 104), tail=.5)
    return mix(len(laugh) / SR, (0, laugh / np.abs(laugh).max(), 1), (0, thump(75, .3), .5))


def robo():
    """Una mano rápida."""
    return room(mix(.75, (0, scrape(.3, 900, 7000), 1), (.26, band(noise(.05), 900, 7000) * np.exp(-T(.05) / .009), 1.1), (.33, modes(.4, [(1900, .3, .06), (2850, .2, .05)]), .5)), .2, .15)


def carta():
    flap = band(noise(.05), 900, 7000) * np.exp(-T(.05) / .009)
    return room(mix(.36, (0, scrape(.17, 2000, 8500), .5), (.17, flap, 1), (.19, flap[::-1], .35)), .12, .15)


def guardia(): return play(170, (CORNO, 116, "A3:.5 A3:.5 E4:2", 110), (TAIKO, 122, "A2:.5 A2:.5 E2:2", 112), tail=.8)
def cuadrilla(): return room(mix(1.1, *[(i * .17, hammer(420 + 70 * (i % 2)), .9) for i in range(5)], (0, play(210, (GUITARRA, 122, "A3:.5 C#4:.5 E4:.5 A4:1.5", 104), tail=.4), 2)), .2, .15)
def cosecha(): return play(170, (KALIMBA, 122, "E5:.25 A5:.25 C#6:.25 E6:.25 C#6:.5 E6:1.2", 98), (FLAUTA_DULCE, 96, "r:1 E5:.5 A5:1.3", 90), tail=.7)
def bando(): return play(150, (TROMPETA, 104, "E4:.33 E4:.33 E4:.34 A4:.75 E4:.25 A4:1.5", 106), (TIMBAL, 116, "r:1 A2:1 A2:1.5", 100), tail=.8)


def monedas():
    parts = []
    for at in [0, .06, .1, .19, .27, .41]:
        f = rng.uniform(2500, 4300)
        parts.append((at, modes(.45, [(f, 1, .09), (f * 1.57, .7, .06), (f * 2.32, .4, .035), (f * .51, .2, .03)]), rng.uniform(.4, 1)))
    return room(mix(.9, *parts), .3, .2)


def oferta(): return play(150, (ACORDEON, 108, "E5:.33 A5:.33 C#6:.9", 96), (KALIMBA, 112, "E5:.33 A5:.33 C#6:1", 92), tail=.6)
def acepta(): return play(170, (KALIMBA, 124, "C#5:.3 E5:.3 A5:1", 104), tail=.5)
def rechaza(): return play(150, (PIZZICATO, 124, "C4:.4 A3:.8", 96), tail=.4)
def trato():
    """Un apretón de manos y monedas."""
    s = play(160, (GUITARRA, 124, "A3:.25 C#4:.25 E4:.25 A4:.25 E5:1", 104), (KALIMBA, 112, "r:1 A5:1", 96), tail=.7)
    return mix(len(s) / SR, (0, s / np.abs(s).max(), .8), (0, thump(140, .12), .6), (.3, monedas(), .35))


GUITARRA, ACORDEON, PIZZICATO, KALIMBA = LAUD, 21, 45, 108

# Nombre: (función, volumen percibido). La música está a -25.
ALL = {
    "mar": (mar, -25), "loseta": (loseta, -21), "ficha": (ficha, -23), "campanaBarco": (campana_barco, -23),
    "dado1": (lambda: dado(0), -20), "dado2": (lambda: dado(1), -20), "cubilete": (cubilete, -20),
    "turno": (turno, -22), "miTurno": (mi_turno, -18), "empieza": (empieza, -18), "nada": (nada, -23), "siete": (siete, -17), "premio": (premio, -17), "victoria": (victoria, -15),
    "camino": (camino, -19), "pueblo": (pueblo, -18), "ciudad": (ciudad, -18),
    "madera": (madera, -20), "ladrillo": (ladrillo, -21), "lana": (lana, -22), "trigo": (trigo, -22), "piedra": (piedra, -21),
    "salto": (salto, -22), "bandido": (bandido, -18), "robo": (robo, -20), "carta": (carta, -22),
    "guardia": (guardia, -18), "cuadrilla": (cuadrilla, -18), "cosecha": (cosecha, -19), "bando": (bando, -18),
    "monedas": (monedas, -21), "oferta": (oferta, -19), "acepta": (acepta, -20), "rechaza": (rechaza, -21), "trato": (trato, -18),
}


def make(name, out):
    global rng
    rng = np.random.default_rng(sum(map(ord, name)))
    f, lufs = ALL[name]
    a = f()
    a -= a.mean()
    a = a / np.abs(a).max()
    a = a[int(np.argmax(np.abs(a) > .004)):]  # sin silencio al principio: tiene que caer justo
    end = len(a) - int(np.argmax(np.abs(a[::-1]) > .003))
    a = a[:end]
    m = min(len(a) // 4, int(.08 * SR))
    a[-m:] *= np.linspace(1, 0, m)
    # Para medir los cortos se repiten: el medidor necesita casi medio segundo.
    long = np.tile(a, int(np.ceil(1.2 * SR / len(a))))
    a = a * 10 ** ((lufs - loudness(np.stack([long, long], 1))) / 20)
    # Los golpes tienen picos altos: se redondean en vez de bajar todo.
    a = np.where(np.abs(a) > .5, np.sign(a) * (.5 + .4 * np.tanh((np.abs(a) - .5) / .4)), a)
    save(a, f"{out}/{name}.mp3", 80, name, mono=True)
    return f"{name:11} {len(a) / SR:5.2f} s  pico {np.abs(a).max():.2f}  {loudness(np.stack([np.tile(a, len(long) // len(a))] * 2, 1)):6.1f} LUFS"


if __name__ == "__main__":
    with ProcessPoolExecutor() as ex:
        for r in ex.map(make, ALL, [sys.argv[1]] * len(ALL)): print(r)
