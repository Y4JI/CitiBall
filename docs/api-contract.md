# CitiBall API contract

All JSON uses camelCase. Errors return `{ "error": "message" }` with a 4xx status.
Times use the club's time zone, Asia/Manila (UTC+8), for "past" and "24 hours before" checks.

## Booking object

```json
{
  "id": "b_abc123",
  "date": "2026-12-09",
  "court": 1,
  "slot": 17,
  "hours": 2,
  "owner": "Yoji",
  "isOpenGame": true,
  "level": "Intermediate",
  "players": ["Yoji"],
  "method": "gcash",
  "total": 800,
  "paid": true,
  "receipt": "CB-07GET7",
  "cardLast4": null,
  "createdAt": "2026-12-08T15:10:00Z"
}
```

- `court`: 1 to 4. `slot`: start hour, 7 to 20. `hours`: 1 to 3, and `slot + hours` must be 21 or less.
- `level`: "Beginner", "Intermediate", "Advanced" or "All levels" (private bookings use "All levels").
- `method`: "card", "gcash", "maya" or "desk". `paid` is false only for "desk".
- `total`: computed by the server. Off-peak ₱300/hour for hours starting before 17:00, peak ₱400/hour from 17:00.
- `cardLast4`: only for "card". The full card number is never sent to the server.
- Max 4 players (doubles). The owner is always the first player.

## Endpoints

| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/api/bookings` | optional `?date=YYYY-MM-DD` or `?from=YYYY-MM-DD&to=YYYY-MM-DD` | `Booking[]` sorted by date, slot, court |
| GET | `/api/open-games` | optional `?level=` | upcoming open games, "All levels" games match every level |
| GET | `/api/players/{name}/games` | | bookings the player owns or joined |
| POST | `/api/bookings/quote` | `{ slot, hours }` | `{ total, breakdown }`, e.g. `"2 × ₱400 peak"` |
| POST | `/api/bookings` | `{ date, court, slot, hours, owner, isOpenGame, level, method, cardLast4 }` | `201 Booking`; `409` if any hour overlaps another booking on that court; `400` if invalid or in the past |
| POST | `/api/bookings/{id}/join` | `{ player }` | `Booking`; `409` if full or already joined; `404` |
| POST | `/api/bookings/{id}/leave` | `{ player }` | `Booking`; `400` if the owner tries to leave |
| DELETE | `/api/bookings/{id}?player=NAME` | | `{ cancelled: true, refund: bool, amount, message }`; `403` if not the owner |
| POST | `/api/demo/seed` | | `{ added }` (skips overlaps) |
| DELETE | `/api/demo` | | `204`, deletes all bookings |

## Cancellation rule

Free cancellation (full refund) up to 24 hours before start. Within 24 hours, paid bookings get no refund. Pay-at-desk bookings (`paid: false`) can be cancelled anytime with nothing to refund.
