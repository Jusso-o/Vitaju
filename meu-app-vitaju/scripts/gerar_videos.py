#!/usr/bin/env python3
"""
Gera videos de exercicios (estilo pictograma dourado) para idosos.
Uso:  python3 gen.py [nome_do_exercicio ...]   (sem argumentos = todos)
Requer: pillow, numpy, ffmpeg
"""
import math, subprocess, sys, os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, SS, FPS = 720, 1280, 2, 24
GROUND = 1010
K = 1.3
CX = W / 2
OUT = str(Path(__file__).resolve().parents[1] / "assets" / "videos")

# medidas do boneco (antes da escala K)
TORSO, SHW, HPW = 170, 88, 54
UP, FO, TH, SN = 95, 85, 130, 125
HEAD, NECK = 34, 14
STAND_HIP = 245
FW = 58  # meia-distancia entre os pes

WINDOWS_FONTS = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
F_BOLD = str(WINDOWS_FONTS / "arialbd.ttf") if os.name == "nt" else "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
F_REG = str(WINDOWS_FONTS / "arial.ttf") if os.name == "nt" else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def ease(u):
    return 0.5 * (1 - math.cos(2 * math.pi * u))


# ---------------------------------------------------------------- poses
def pose_arms(u):
    e = ease(u)
    return dict(armR=(6 + 166 * e, 0), armL=(6 + 166 * e, 0))


def pose_side_bend(u):
    lean = 16 * math.sin(2 * math.pi * u)
    return dict(lean=lean, hx=-lean * 1.3, armR=(172, 0), armL=(172, 0))


def pose_march(u):
    s = math.sin(2 * math.pi * u)
    R, Lf = max(0, s) ** 0.9, max(0, -s) ** 0.9
    return dict(
        hy=3 * (R + Lf),
        armR=(36, -52), armL=(36, -52),
        footR=(0, 85 * R), footL=(0, 85 * Lf),
        thR=1 - 0.55 * R, thL=1 - 0.55 * Lf,
    )


def pose_leg_lift(u):
    half = 0.5
    if u < half:
        e, side = ease(u / half), "R"
    else:
        e, side = ease((u - half) / half), "L"
    p = dict(armR=(28, 0), armL=(28, 0))
    if side == "R":
        p["footR"] = (100 * e, 40 * e)
        p["lean"] = -4 * e
    else:
        p["footL"] = (100 * e, 40 * e)
        p["lean"] = 4 * e
    return p


def pose_squat(u):
    e = ease(u)
    return dict(hy=70 * e, armR=(20 + 40 * e, 0), armL=(20 + 40 * e, 0),
                thR=1 - 0.3 * e, thL=1 - 0.3 * e, snR=1 - 0.1 * e, snL=1 - 0.1 * e)


# ---------------------------------------------------------------- dicas de respiracao
def cue_arms(u):
    return ("Inspire", "suba os braços") if u < 0.5 else ("Expire", "desça os braços")


def cue_side(u):
    if u < 0.25 or 0.5 <= u < 0.75:
        return ("Expire", "incline para o lado")
    return ("Inspire", "volte ao centro")


def cue_march(u):
    return ("Respire normalmente", "costas retas, passos suaves")


def cue_leg(u):
    return ("Apoie-se numa cadeira", "levante a perna de lado")


def cue_squat(u):
    return ("Inspire", "desça devagar") if u < 0.5 else ("Expire", "suba empurrando o chão")


EXERCISES = {
    "01_elevacao_bracos": dict(title="Elevação de braços", sub="Alongamento com respiração",
                               period=4, reps=3, pose=pose_arms, cue=cue_arms),
    "02_inclinacao_lateral": dict(title="Inclinação lateral", sub="Mobilidade da coluna",
                                  period=4, reps=3, pose=pose_side_bend, cue=cue_side),
    "03_marcha_no_lugar": dict(title="Marcha no lugar", sub="Aquecimento e equilíbrio",
                               period=2, reps=4, pose=pose_march, cue=cue_march),
    "04_elevacao_lateral_perna": dict(title="Elevação lateral da perna", sub="Equilíbrio e quadril",
                                      period=4, reps=3, pose=pose_leg_lift, cue=cue_leg),
    "05_agachamento_parcial": dict(title="Agachamento parcial", sub="Fortalecimento das pernas",
                                   period=4, reps=3, pose=pose_squat, cue=cue_squat),
}


# ---------------------------------------------------------------- esqueleto
def vec(phi_deg):
    r = math.radians(phi_deg)
    return np.array([math.sin(r), math.cos(r)])


def ik(hip, foot, side, l1, l2):
    d = foot - hip
    n = np.linalg.norm(d)
    dist = min(max(n, abs(l1 - l2) + 1), l1 + l2 - 0.5)
    dirv = d / n
    foot = hip + dirv * dist
    a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(l1 * l1 - a * a, 0))
    perp = np.array([-dirv[1], dirv[0]])
    if perp[0] * side < 0:
        perp = -perp
    return hip + dirv * a + perp * h, foot


def joints(p):
    lean = p.get("lean", 0)
    hipc = np.array([CX + p.get("hx", 0) * K, GROUND - (STAND_HIP - p.get("hy", 0)) * K])
    hips = {s: hipc + np.array([s * HPW / 2 * K, 0]) for s in (-1, 1)}
    lr = math.radians(lean)
    sc = hipc + TORSO * K * np.array([math.sin(lr), -math.cos(lr)])
    sh = {s: sc + s * SHW / 2 * K * np.array([math.cos(lr), math.sin(lr)]) for s in (-1, 1)}
    J = dict(hipc=hipc, sc=sc, sh=sh, hips=hips)
    # bracos
    arms = {}
    for s, key in ((1, "armR"), (-1, "armL")):
        a, b = p.get(key, (6, 0))
        phi = -lean + s * a
        el = sh[s] + UP * K * vec(phi)
        hand = el + FO * K * vec(phi + s * b)
        arms[s] = (el, hand)
    J["arms"] = arms
    # pernas
    legs = {}
    for s, kf, kt, ks in ((1, "footR", "thR", "snR"), (-1, "footL", "thL", "snL")):
        fx, fy = p.get(kf, (0, 0))
        foot = np.array([CX + s * (FW + fx) * K, GROUND - fy * K])
        l1 = TH * K * p.get(kt, 1)
        l2 = SN * K * p.get(ks, 1)
        knee, foot = ik(hips[s], foot, s, l1, l2)
        legs[s] = (knee, foot)
    J["legs"] = legs
    # cabeca
    u = np.array([math.sin(lr), -math.cos(lr)])
    J["head"] = sc + u * (NECK + HEAD) * K
    return J


# ---------------------------------------------------------------- desenho
def capsule(d, p1, p2, w, fill):
    p1, p2 = p1 * SS, p2 * SS
    w = max(2, w * K * SS)
    d.line([tuple(p1), tuple(p2)], fill=fill, width=int(w))
    r = w / 2
    for q in (p1, p2):
        d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=fill)


def paint(d, J, grow, fill, off=(0, 0)):
    o = np.array(off, dtype=float)
    sh, hips = J["sh"], J["hips"]
    # tronco
    tw = 34 + grow
    pts = [sh[-1] + o, sh[1] + o, hips[1] + o, hips[-1] + o]
    d.polygon([tuple(q * SS) for q in pts], fill=fill)
    for i in range(4):
        capsule(d, pts[i], pts[(i + 1) % 4], tw, fill)
    # bracos
    for s in (-1, 1):
        el, hand = J["arms"][s]
        capsule(d, sh[s] + o, el + o, 36 + grow, fill)
        capsule(d, el + o, hand + o, 32 + grow, fill)
    # pernas
    for s in (-1, 1):
        knee, foot = J["legs"][s]
        capsule(d, hips[s] + o, knee + o, 44 + grow, fill)
        capsule(d, knee + o, foot + o, 38 + grow, fill)
    # cabeca
    c = (J["head"] + o) * SS
    r = (HEAD * K + grow / 2 * K) * SS
    d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=fill)


def centered(draw, y, text, font, fill):
    w = draw.textlength(text, font=font)
    draw.text(((W - w) / 2, y), text, font=font, fill=fill)


FONTS = {}


def font(path, size):
    k = (path, size)
    if k not in FONTS:
        FONTS[k] = ImageFont.truetype(path, size)
    return FONTS[k]


def render(args):
    name, i = args
    ex = EXERCISES[name]
    t = i / FPS
    cyc = t / ex["period"]
    rep = int(cyc)
    u = cyc - rep
    J = joints(ex["pose"](u))

    img = Image.new("RGB", (W, H), (255, 255, 255))
    d0 = ImageDraw.Draw(img)
    # sombra no chao
    d0.ellipse([CX - 190, GROUND + 6, CX + 190, GROUND + 38], fill=(238, 232, 215))

    # brilho
    mask = Image.new("L", (W * SS, H * SS), 0)
    paint(ImageDraw.Draw(mask), J, 30, 255)
    mask = mask.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(15))
    mask = mask.point(lambda v: int(v * 0.9))
    img = Image.composite(Image.new("RGB", (W, H), (255, 196, 0)), img, mask)

    # corpo em camadas
    body = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    bd = ImageDraw.Draw(body)
    paint(bd, J, 0, (255, 232, 90, 255))
    paint(bd, J, -8, (240, 150, 0, 255))
    paint(bd, J, -20, (205, 110, 0, 255), off=(2, 3))
    paint(bd, J, -26, (228, 130, 0, 255), off=(1, 2))
    body = body.resize((W, H), Image.LANCZOS)
    img = img.convert("RGBA")
    img.alpha_composite(body)
    img = img.convert("RGB")

    # textos
    d = ImageDraw.Draw(img)
    centered(d, 62, ex["title"], font(F_BOLD, 44), (70, 45, 0))
    centered(d, 122, ex["sub"], font(F_REG, 28), (140, 110, 40))
    big, small = ex["cue"](u)
    centered(d, 1100, big, font(F_BOLD, 46), (215, 120, 0))
    centered(d, 1162, small, font(F_REG, 30), (110, 90, 40))
    centered(d, 1218, f"Repetição {min(rep + 1, ex['reps'])} de {ex['reps']}", font(F_REG, 24), (150, 130, 80))
    # barra de progresso
    total = ex["period"] * ex["reps"]
    pw = 480
    x0 = (W - pw) / 2
    d.rounded_rectangle([x0, 1262, x0 + pw, 1270], 4, fill=(240, 232, 210))
    d.rounded_rectangle([x0, 1262, x0 + max(8, pw * t / total), 1270], 4, fill=(240, 160, 0))
    return img.tobytes()


def make(name):
    ex = EXERCISES[name]
    n = int(ex["period"] * ex["reps"] * FPS)
    out = os.path.join(OUT, name + ".mp4")
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium",
           "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(n):
        p.stdin.write(render((name, i)))
    p.stdin.close()
    return_code = p.wait()
    if return_code:
        raise subprocess.CalledProcessError(return_code, cmd)
    print("ok", out, flush=True)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    names = sys.argv[1:] or list(EXERCISES)
    for nm in names:
        make(nm)
