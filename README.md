# Rasoi Cloud Kitchen

A live demo for the hackathon theme "A company for a day". A small team of AI agents runs a busy cloud kitchen in Ahmedabad while people act as customers.

- **Customer tab:** menu, cart, live order tracker, one-tap complaints, star ratings.
- **Kitchen tab:** revenue, orders, delivery time, refunds, rating, live queue, stock, offers, complaints, and the demo controls (rush hour, simulated customers, restock, reset).
- **Agent Room:** Chef Kavya (kitchen), Rohan (marketing) and Meera (support) argue about what to do; Manager Arjun rules, and his decision changes the shop (offers, refunds, pauses, restocks, price changes). Search, filters, a decision log and an "Ask the team" box are included.

Everything is in one file: `index.html`.

## Run it

### Option 1: just open the file (no Claude, no account)

Download `index.html` and open it in a browser. You need an internet connection because React, htm and the fonts load from public CDNs.

In this mode the whole shop works, and the agents use their built-in scripted debates. Nothing is shared between devices.

### Option 2: as a Claude artifact (debates written live by Claude, on your own plan)

The page has **no API key and never asks for one**. Live debates use the Claude access that Claude's artifact viewer gives a page, so they run on the Claude subscription of whoever has the page open.

1. Start a chat in Claude and attach `index.html`.
2. Ask: "Publish this HTML file as an artifact exactly as it is. It needs the Claude (`sample`) capability for live debates and the shared database (`db`) capability for sharing state between viewers."
3. Open the artifact. The first debate asks you to allow the page to use Claude. Until you allow it, or if you decline, the scripted debates are used instead.

Notes for this mode:

- Each debate is one Claude call with an 8 second timeout. If the call fails, times out or returns something invalid, a scripted debate takes over, so the feed never stops.
- Claude calls pause when the tab is hidden or nobody has clicked for 5 minutes, so an idle page does not use your plan.
- Shared state (orders from a phone showing on a laptop dashboard) needs the `db` capability and viewers who are allowed to write to the artifact's data. Viewers without write access get their own local copy, marked "This device only".

## How it works

- `index.html` is the complete page. It is built by concatenating the files in `src/` (`sh build.sh` inside `src` after copying the files side by side; no bundler, no dependencies to install).
- `src/engine.js`: menu data, the single state reducer, the order engine, debate prompts, validation, scripted fallback debates, and the optional shared-state sync.
- `src/ui.js`: the three tabs, written with React and htm (no build step, no JSX).
- `src/head.html`: markup shell and styles. `src/loader.js`: loads the libraries with CDN fallbacks and starts the app.

The demo clock runs 3x fast: one real second is three kitchen seconds.

## Privacy and secrets

This repository contains no API keys, tokens or credentials. The page stores a random customer id and the name you type in your own browser's local storage, and nothing else.
