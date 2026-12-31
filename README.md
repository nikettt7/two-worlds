# Two Sides

A 3D browser game. One man walks an endless road between a cosy town and a crystal underworld.

Run it with `node tools/serve.mjs`, then open http://localhost:5178. It needs a local server because the code uses JavaScript modules, so opening index.html directly will not work.

- `src/config.js` holds every tuning number.
- `vendor/` holds Three.js 0.188 (MIT). Everything else, pictures and sound, is generated in code.
- `tools/` holds the dev server and test helpers. The game does not need the helpers.

Keys: W walk, A/D cross over, Space attack, Shift dodge, E talk or sit, Esc pause. S steps back in the underworld.

Debug keys: `[` `]` heart, `;` `'` peace, V villain, B story villain, N evolve, K clear, backquote for the overlay.
