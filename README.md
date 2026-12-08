# CitiBall

CitiBall is a pickleball court booking website, built as a school project. Players pick a court and time, book privately or open a game for others to join, and "pay" with a simulated checkout.

## Features

- **Book a Court** - courts x time grid (4 courts, 7:00-21:00). Book 1 to 3 hours in a row, as a private booking or an open game.
- **Peak / off-peak pricing** - ₱300/hour before 5 PM, ₱400/hour from 5 PM, with a live total and breakdown (calculated by the server).
- **Open Games** - see upcoming open games with a skill level (Beginner, Intermediate, Advanced, All levels), filter by level, join (max 4 players) or leave.
- **Checkout (demo)** - Card, GCash, Maya or Pay at the desk. Nothing is really charged and only the last 4 card digits are ever sent.
- **Booking ticket** - a pass with a check-in QR code.
- **Cancellation policy** - free cancellation up to 24 hours before start; within 24 hours paid bookings are not refunded; pay-at-desk bookings can be cancelled anytime.
- **Calendar** and **My Games** pages, plus demo data and reset buttons.

## Tech stack

- Backend: ASP.NET Core Web API (.NET 10, C#)
- Database: Google Cloud Firestore (falls back to in-memory storage if no key is set up)
- Frontend: vanilla HTML, CSS and JavaScript served from `src/CitiBall.Api/wwwroot`
- Tests: xUnit

## Project structure

```
CitiBall.slnx
Dockerfile
docs/api-contract.md          API contract (endpoints and JSON shapes)
src/CitiBall.Api/
  Program.cs                  app setup, error handling, picks the storage
  Controllers/                HTTP endpoints (bookings, open games, players, demo)
  Services/                   booking rules, pricing, club clock (Manila time), demo seed
  Data/                       IBookingRepository + Firestore and in-memory versions
  Models/                     Booking and request/response classes
  wwwroot/                    the frontend
tests/CitiBall.Tests/         unit tests
```

## Run locally

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download).

```
dotnet run --project src/CitiBall.Api
```

Then open http://localhost:5080. Without a Firebase key the app prints
`Firebase key not found, using in-memory storage` and keeps data in memory, which is fine for trying it out.

## Firebase setup

1. Go to the [Firebase console](https://console.firebase.google.com) and create a project.
2. Build > Firestore Database > Create database. Choose the location `asia-southeast1` (Singapore).
3. Project settings > Service accounts > Generate new private key. Save the downloaded file as
   `secrets/firebase-key.json` in the repo root. Create the `secrets` folder yourself: it is in `.gitignore`, so the key is never committed. Never share this file.
4. Run the app again. It finds the key automatically and uses Firestore. The project id is read from the key file (or set `Firebase:ProjectId` in `appsettings.json`).

To use a different key location, set `Firebase:KeyPath` (or the `GOOGLE_APPLICATION_CREDENTIALS` environment variable).

## Run the tests

```
dotnet test
```

## Deploy to Render

1. Push the repo to GitHub.
2. On [Render](https://render.com) create a **Web Service** from the repo and choose **Docker** as the runtime (it uses the `Dockerfile`).
3. Under Environment > Secret Files add a file named `firebase-key.json` (Render places it at `/etc/secrets/firebase-key.json`) and paste your key's contents.
4. Add the environment variable `Firebase__KeyPath` = `/etc/secrets/firebase-key.json`.
5. Deploy. The app reads the `PORT` variable Render provides.

## API summary

Full details are in [docs/api-contract.md](docs/api-contract.md). Errors are `{ "error": "message" }`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/bookings` | List bookings (`?date=` or `?from=&to=`) |
| GET | `/api/open-games` | Upcoming open games (`?level=`) |
| GET | `/api/players/{name}/games` | Games a player owns or joined |
| POST | `/api/bookings/quote` | Price and breakdown |
| POST | `/api/bookings` | Create a booking |
| POST | `/api/bookings/{id}/join` | Join an open game |
| POST | `/api/bookings/{id}/leave` | Leave a game |
| DELETE | `/api/bookings/{id}?player=NAME` | Cancel (owner only) |
| POST | `/api/demo/seed` | Add demo bookings |
| DELETE | `/api/demo` | Delete all bookings |
