"""Draws the hot ground as pictures, in the same layers of cut paper as the scene (heat.ts).

  ground-tile.webp  the ground itself; repeats downwards with no seam. ground-tile-2x.webp is for large screens
  shore.webp        the storm torn back over it: laid across the top of every hot part of a page
  sheet.webp        one sheet of the ground lying over another

Run: python3 scripts/make-ground.py   (needs numpy, scipy and Pillow)
"""
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, gaussian_filter1d, zoom

OUT = "public/trident/"
rng = np.random.default_rng(7)
# the shapes are made at one size and cut at K times it, so that their edges are sharp on any screen
K = 2


def field(h, w, size, wrap_y=False):
    """Smooth noise, as large as `size` pixels. The row direction can join up with itself."""
    n = rng.standard_normal((h, w))
    mode = ("wrap" if wrap_y else "reflect", "reflect")
    out = np.zeros((h, w))
    for k, amp in ((1, 1), (0.5, 0.45), (0.25, 0.2)):
        f = gaussian_filter(np.roll(n, int(977 * k), 0), size * k, mode=mode)
        out += amp * f / f.std()
    return out / out.std()


def lit(step, soft, wrap=False):
    """How dark each place is from the layer above it, and how lit the lip of its own layer is."""
    pad = 160 * K
    s = np.pad(step, ((pad, pad), (0, 0)), "wrap" if wrap else "edge")
    s = np.pad(s, ((0, 0), (pad, pad)), "edge")
    dark = np.zeros(s.shape)
    lip = np.zeros(s.shape)
    for i in range(int(s.min()) + 1, int(s.max()) + 1):
        over = (s >= i).astype(float)
        below = (s < i).astype(float)
        for blur, dx, dy, a in ((2.2, 2, 3, 0.34), (soft, 7, 11, 0.24)):
            sh = gaussian_filter(np.roll(over, (dy * K, dx * K), (0, 1)), blur * K) * below
            dark = np.maximum(dark, sh * a) if blur > 3 else dark + sh * a * (dark < 0.3)
        edge = distance_transform_edt(over)
        gy, gx = np.gradient(gaussian_filter(over, 2 * K))
        up = np.clip((gx * 0.55 + gy * 0.83) * 9 * K, 0, 1)
        lip = np.maximum(lip, up * np.exp(-np.maximum(edge - 1, 0) / (1.4 * K)) * over)
    return dark[pad:-pad, pad:-pad], lip[pad:-pad, pad:-pad]


def grain(h, w):
    fibre = gaussian_filter(rng.standard_normal((h, w)), (6, 0.6), mode="wrap")
    return 1 + 0.008 * rng.standard_normal((h, w)) + 0.007 * fibre / fibre.std()


def save(rgb, name, alpha=None, quality=80):
    px = np.clip(rgb, 0, 1)
    if alpha is not None:
        px = np.dstack([px, np.clip(alpha, 0, 1)])
    Image.fromarray((px * 255 + 0.5).astype(np.uint8)).save(OUT + name, quality=quality, method=6)


FAR = np.array([0.98, 0.212, 0.078])


def tile():
    h, w = 2400, 1600
    v = field(h, w, 150, wrap_y=True) * 1.15 + field(h, w, 460, wrap_y=True) * 0.9
    v = zoom(v, K, order=3, mode="grid-wrap", grid_mode=True)
    h, w = v.shape
    step = np.floor(v * 1.25)
    dark, lip = lit(step, 11, wrap=True)
    t = np.clip((step - step.min()) / (step.max() - step.min()), 0, 1)[..., None]
    base = np.array([0.958, 0.19, 0.075]) * (1 - t) + np.array([1.0, 0.226, 0.078]) * t
    rgb = base * (1 - dark * 0.62)[..., None] + np.array([0.13, 0.1, 0.05]) * (lip * 0.5)[..., None]
    rgb = rgb * grain(h, w)[..., None]
    save(rgb, "ground-tile-2x.webp", quality=66)
    save(rgb.reshape(h // K, K, w // K, K, 3).mean((1, 3)), "ground-tile.webp", quality=74)


def cut(w, mean, swing, sizes):
    """The edge of a torn sheet: how far down it reaches at each place across."""
    y = np.zeros(w)
    for s, a in sizes:
        n = gaussian_filter1d(rng.standard_normal(w), s, mode="wrap")
        y += a * n / n.std()
    return zoom(mean + swing * y / np.abs(y).max(), K, order=3) * K


def shore():
    h, w = 340, 2400
    y = np.arange(h * K)[:, None]
    shape = [(190, 1.0), (70, 0.42), (24, 0.14)]
    first = cut(w, 0, 1, shape)
    colours = [(4, 5, 6), (38, 5, 12), (92, 9, 18), (160, 20, 16), (216, 38, 16)]
    step = np.zeros((h * K, w * K))
    for i, reach in enumerate((78, 116, 152, 190, 232)):
        # each sheet follows the one over it, and strays a little further
        edge = reach * K + 46 * first + cut(w, 0, 10 + 5 * i, shape[1:])
        step = np.maximum(step, (y < edge) * (5 - i))
    dark, lip = lit(step, 12)
    rgb = np.zeros((h * K, w * K, 3))
    for i, c in enumerate(colours):
        rgb[step == 5 - i] = np.array(c) / 255
    bare = step == 0
    rgb *= (1 - dark * 0.9)[..., None]
    rgb += np.array([0.16, 0.05, 0.03]) * (lip * 0.7 * (step < 5))[..., None]
    rgb[bare] = np.array([0.16, 0.0, 0.0])
    save(rgb, "shore.webp", np.where(bare, dark * 1.15, 1), 84)


def sheet():
    h, w = 260, 2400
    y = np.arange(h * K)[:, None]
    shape = [(230, 1.0), (80, 0.4), (26, 0.12)]
    first = cut(w, 0, 1, shape)
    step = np.zeros((h * K, w * K))
    for i, reach in enumerate((96, 132, 172)):
        step += y > reach * K + 44 * first + cut(w, 0, 8 + 4 * i, shape[1:])
    dark, lip = lit(step, 12)
    rgb = np.ones((h * K, w * K, 3)) * FAR * grain(h * K, w * K)[..., None]
    rgb = rgb * (1 - dark * 0.7)[..., None] + np.array([0.13, 0.1, 0.05]) * (lip * 0.6)[..., None]
    bare = step == 0
    rgb[bare] = np.array([0.2, 0.0, 0.0])
    save(rgb, "sheet.webp", np.where(bare, dark, 1), 80)


tile()
shore()
sheet()
