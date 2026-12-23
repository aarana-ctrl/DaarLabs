"""Smaller copies of the site's photos and screenshots, and a list of them for the pages.

Run it after adding or changing a picture in public/projects or public/founders:

    python3 scripts/make-pictures.py        (needs Pillow: pip install pillow)

The originals stay as they are. Next to each one it writes name-<width>.webp, and it writes
src/lib/pictures.ts, which Pic.tsx reads to pick the right size. A picture that is not on the list
is simply shown as it is.
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
sources = sorted(
    p
    for folder in ("projects", "founders")
    for p in (PUBLIC / folder).rglob("*")
    if p.suffix in {".png", ".jpg", ".jpeg"}
)
rows = []
for src in sources:
    im = Image.open(src).convert("RGB")
    w, h = im.size
    # a phone's screen is shown small; a desktop's can fill the page
    small = 420 if h > w and "projects" in src.parts else 800
    widths = [small, w] if w > small * 1.3 else [w]
    for x in widths:
        out = im if x == w else im.resize((x, round(h * x / w)), Image.LANCZOS)
        out.save(src.with_name(f"{src.stem}-{x}.webp"), quality=84, method=6)
    rows.append(f'  "/{src.relative_to(PUBLIC).as_posix()}": [{w}, {h}, {widths}],')

(ROOT / "src/lib/pictures.ts").write_text(
    "// Written by scripts/make-pictures.py: each picture's size, and the widths it also comes in.\n"
    "export const pictures: Record<string, [number, number, number[]] | undefined> = {\n"
    + "\n".join(rows)
    + "\n};\n"
)
print(len(rows), "pictures")
