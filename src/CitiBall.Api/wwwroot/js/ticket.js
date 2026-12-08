// ticket.js - the booking ticket (a pass with a check-in QR code).

// The text stored inside the QR code, e.g. "CITIBALL|CB-4F2K9A|2026-12-08|2|18"
function ticketCode(b) {
  return "CITIBALL|" + (b.receipt || b.id) + "|" + b.date + "|" + b.court + "|" + b.slot;
}

function ticketRow(label, value) {
  return '<div class="tk-row"><span>' + label + "</span><strong>" + value + "</strong></div>";
}

// Show the ticket popup for a booking id.
function showTicket(id) {
  const b = getBookings().find(function (x) { return x.id === id; });
  if (!b) return;
  const me = getPlayer();
  const code = ticketCode(b);
  const qr = qrSvg(code);
  const type = b.isOpenGame ? "Open game · " + bookingLevel(b) : "Private";
  // The owner paid (or will pay); joined players just show up
  const payment = b.owner === me || !me ? paymentLine(b) : "Joined game · hosted by " + b.owner;

  let html = '<div class="ticket">' +
    '<div class="tk-head"><span class="tk-brand">CitiBall</span><span class="tk-pass">Court pass</span></div>' +
    '<div class="tk-body">' +
    ticketRow("Date", prettyDate(b.date)) +
    ticketRow("Time", bookingTimes(b)) +
    ticketRow("Court", "Court " + b.court) +
    ticketRow("Type", esc(type)) +
    ticketRow("Player", esc(me || b.owner));
  if (b.isOpenGame) html += ticketRow("Players", b.players.map(esc).join(", "));
  html += ticketRow("Receipt", esc(b.receipt || b.id)) +
    ticketRow("Payment", esc(payment)) + "</div>" +
    '<div class="tk-cut"></div>' +
    '<div class="tk-qr">';
  if (qr) {
    html += '<div class="tk-qr-img">' + qr + "</div>";
  } else {
    // The QR library did not load (offline): show the code as text instead
    html += '<p class="tk-fallback">QR code unavailable. Give this code at the desk:</p>';
  }
  html += '<code class="tk-code">' + esc(code) + "</code>" +
    "<p>Show this at the front desk to check in.</p></div></div>";

  showModal("Your ticket", html, []);
}
