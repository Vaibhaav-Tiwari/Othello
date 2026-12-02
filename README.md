# Othello — A Game in Black & White

A beautiful, artsy Othello (Reversi) game. No build step or package installation required.

`index.html` loads the presentation from `styles.css` and the game logic from `game.js`. Keep all three files together.

Live: connect this repo to Netlify (see below).

## Play locally

From the repository directory, run a static server with Python 3:

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000/> in your browser. Stop the server with `Ctrl+C`.

You can also double-click `index.html` to play directly in a browser. Google Fonts needs an internet connection; fallback fonts work offline.

Choose Noir (black), Blanc (white), or **2 Players** for a game with a friend on the same device.

## Rules

- The 8 × 8 board starts with two black and two white discs in the centre. Black moves first by default; the settings also allow white to start.
- Place a disc on an empty square so that one or more opposing discs lie between it and another disc of your colour, horizontally, vertically, or diagonally. All discs outflanked by that move flip to your colour.
- Players alternate turns. You can pass only when you have no legal move; the game automatically skips such turns.
- The game ends when neither player can move. The player with more discs wins; equal counts are a tie.

## Features

- Full Othello rules: legal moves, flipping, passes, game-over detection
- AI opponent (minimax + alpha-beta, 3 depths: Muse / Scholar / Oracle)
- Modes: play as Noir (black), as Blanc (white), or 2-player local
- Hint dots (toggle with button or `H` key), on-demand "Hint a move", undo, pass, move chronicle, copy PGN
- Particles, WebAudio sounds, responsive layout

## Deploy to Netlify

- Option A (git): Netlify Dashboard → Add new site → Import from GitHub → pick `Othello` → build command empty, publish directory `.`
- Option B (CLI): `netlify deploy --prod --dir .`
