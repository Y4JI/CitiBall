# CitiBall

A simple pickleball court scheduler built as a school project.

## Features

- **Homepage** - club-style landing page with a court-diagram hero, quick facts, how it works, sample rates (PHP), a preview of upcoming open games, and footer with demo/reset buttons. The top nav (with a menu button on phones) switches between pages.
- **Book a Court** - pick a date and click a free slot on a courts x time grid (4 courts, 7:00-21:00). Choose a private booking or an open game, and book 1 to 3 hours in a row. Peak/off-peak pricing: ₱300/hour before 5 PM, ₱400/hour from 5 PM, with a live total and breakdown. Multi-hour bookings occupy every hour they cover.
- **Open Games** - see upcoming open games with a skill level tag (Beginner, Intermediate, Advanced, All levels), filter by level, join (max 4 players) or leave.
- **Checkout (demo)** - choose Card, GCash, Maya or Pay at the desk. Everything is simulated: no real payment is made and card numbers are never stored (only the last 4 digits).
- **Booking ticket** - a pass with a real, scannable check-in QR code (made with the qrcode-generator library from cdnjs; shows the code as text if offline). Open it after checkout or with "View ticket" in My Games.
- **Cancellation policy** - free cancellation up to 24 hours before start; within 24 hours paid bookings are non-refundable; pay-at-desk bookings can be cancelled anytime. Leaving an open game is always free.
- **Calendar** - weekly view (Mon-Sun) with colour-coded private/open games and your games highlighted. Click an entry for details.
- **My Games** - your upcoming bookings and joined games, with cancel/leave buttons. Past games are shown greyed out.
- Toast messages, empty-state messages, "Load demo data" and "Reset data" buttons in the footer.
- Data is saved in the browser with `localStorage` (keys start with `citiball_`).

## How to run

Open `index.html` in a web browser (double-click it). No install or build step. Enter your name at the top before booking or joining.

## Tech used

- HTML, CSS, vanilla JavaScript (no frameworks, no npm)
- `localStorage` for saving data

## Known limitations

- The QR code library is loaded from the internet (cdnjs), so the QR image needs a connection the first time.
- Data lives only in one browser on one computer (no server, no real accounts - the "player" is just a typed name).
