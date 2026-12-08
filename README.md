# CitiBall

A simple pickleball court scheduler built as a school project.

## Features

- **Homepage** - club-style landing page with a court-diagram hero, quick facts, how it works, sample rates (PHP), a preview of upcoming open games, and footer with demo/reset buttons. The top nav (with a menu button on phones) switches between pages.
- **Book a Court** - pick a date and click a free slot on a courts x time grid (4 courts, 7:00-21:00). Choose a private booking or an open game.
- **Open Games** - see upcoming open games, join (max 4 players) or leave.
- **Calendar** - weekly view (Mon-Sun) with colour-coded private/open games and your games highlighted. Click an entry for details.
- **Round Robin** - enter 4+ player names and a number of courts to generate a doubles schedule with rotating partners and sit-outs.
- **My Games** - your upcoming bookings and joined games, with cancel/leave buttons. Past games are shown greyed out.
- Toast messages, empty-state messages, "Load demo data" and "Reset data" buttons in the footer.
- Data is saved in the browser with `localStorage` (keys start with `citiball_`).

## How to run

Open `index.html` in a web browser (double-click it). No install or build step. Enter your name at the top before booking or joining.

## Tech used

- HTML, CSS, vanilla JavaScript (no frameworks, no npm)
- `localStorage` for saving data

## Known limitations

- Data lives only in one browser on one computer (no server, no real accounts - the "player" is just a typed name).
- Round robin guarantees different partners each round, but opponents may repeat.
