export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>This page didn't load</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      :root { color-scheme: dark; }
      body { font: 17px/1.5 system-ui, -apple-system, sans-serif; background: #040506; color: #eef4fb; display: grid; align-content: end; min-height: 100vh; min-height: 100svh; margin: 0; padding: clamp(20px, 3.4vw, 56px); box-sizing: border-box; }
      h1 { font: 900 clamp(42px, 6.6vw, 108px)/.95 "Arial Black", system-ui, sans-serif; letter-spacing: -.045em; max-width: 9ch; margin: 0 0 16px; }
      p { max-width: 34ch; color: #b9c3cd; margin: 0 0 28px; }
      .actions { display: flex; gap: 10px; flex-wrap: wrap; }
      a, button { display: inline-flex; align-items: center; min-height: 48px; padding: 0 20px; border-radius: 999px; font: 600 15px system-ui, sans-serif; cursor: pointer; text-decoration: none; border: 1px solid rgb(224 238 252 / .28); background: none; color: inherit; }
      .primary { background: #eef4fb; color: #06080a; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>This page didn't load</h1>
      <p>Something went wrong on our end. You can try refreshing or head back home.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Try again</button>
        <a class="secondary" href="/">Go home</a>
      </div>
    </div>
  </body>
</html>`;
}
