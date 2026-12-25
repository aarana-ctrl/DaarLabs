# The devices the products run on

`public/devices/*.webp` are renders of these models, built from published measurements and path traced. Nothing in
them is a manufacturer's artwork.

The lens is moved aside, not turned, so a screen stays a true rectangle and a live page can sit in it. `shoot.mjs`
prints where that rectangle is; `src/styles/live.css` holds the same numbers (`--ratio`, `--screen`).

    npm i three@0.178 three-mesh-bvh three-gpu-pathtracer@0.0.23 playwright-core   # in a folder with these files
    node shoot.mjs 150 1400 silver && python3 cut.py 700 silver      # samples, width, names; then the final width

| Model | File |
|---|---|
| `silver`, `glacier` | `phone.webp`, `phone-blue.webp` (iPhone 18 Pro, 150.0 × 71.9 × 8.75 mm) |
| `tablet` | `tablet.webp` |
| `mac`, `xps` | `laptop.webp`, `ultrabook.webp` |
| `desktop` | `desktop.webp` |
