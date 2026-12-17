"""Gera os ícones do app (placa amarela em losango com o Cruzeiro do Sul). Uso: python3 scripts/make-icons.py"""
from PIL import Image, ImageDraw
import math, os
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'icons')
AMARELO, PRETO, AZUL = (246, 192, 0), (17, 20, 24), (12, 33, 72)


def estrela(d, cx, cy, r, cor):
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * .42
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=cor)


def icone(tam, margem):
    s = 4
    T = tam * s
    im = Image.new('RGBA', (T, T), AZUL if margem else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if not margem:
        d.rounded_rectangle([0, 0, T - 1, T - 1], radius=int(T * .18), fill=AZUL)
    m = T * (margem + .08)
    c = T / 2
    h = c - m
    d.polygon([(c, c - h), (c + h, c), (c, c + h), (c - h, c)], fill=PRETO)
    b = T * .03
    d.polygon([(c, c - h + b * 1.5), (c + h - b * 1.5, c), (c, c + h - b * 1.5), (c - h + b * 1.5, c)], fill=AMARELO)
    k = h * .5
    for dx, dy, r in [(0, -.62, .17), (-.42, -.05, .15), (.38, .02, .14), (.04, .66, .19), (.16, .18, .08)]:
        estrela(d, c + dx * k, c + dy * k, r * k, PRETO)
    return im.resize((tam, tam), Image.LANCZOS)


os.makedirs(OUT, exist_ok=True)
icone(192, 0).save(os.path.join(OUT, 'icon-192.png'))
icone(512, 0).save(os.path.join(OUT, 'icon-512.png'))
icone(512, .1).save(os.path.join(OUT, 'icon-maskable-512.png'))
print('ícones ok')
