// booking.js - "Book a Court" view: a grid of time slots x courts,
// plus a simulated (demo) card checkout.

const PRICE = 400; // pesos for one court rental (open games cost the same, paid by the host)

let bookingDate = todayStr(); // date currently shown in the grid

// Earliest date that still has a bookable slot: today, or tomorrow once
// the last slot of today (20:00) has already started.
function firstBookableDate() {
  const today = todayStr();
  return isPastSlot(today, LAST_HOUR) ? addDays(today, 1) : today;
}

function renderBooking() {
  const view = document.getElementById("view-booking");
  const today = todayStr();
  const minDate = firstBookableDate();
  const closedToday = minDate !== today;
  if (bookingDate < minDate) bookingDate = minDate;

  let html = '<h2 class="view-title">Book a court</h2>';
  html += '<p class="view-help">Pick a date, then choose a free slot. Courts cost ₱400 per hour, paid by card at checkout. Blue is a private booking, green is an open game.</p>';
  if (closedToday && bookingDate === minDate) {
    html += '<div class="notice">Today\'s courts are closed for the night, showing tomorrow.</div>';
  }
  if (!getPlayer()) {
    html += '<div class="notice warn">Enter your name in the top bar to book.</div>';
  }
  html += '<div class="toolbar"><label for="book-date">Date</label>';
  html += '<button class="btn btn-ghost" id="book-prev"' + (bookingDate <= minDate ? " disabled" : "") + '>&lsaquo; Prev day</button>';
  html += '<input type="date" id="book-date" value="' + bookingDate + '" min="' + minDate + '">';
  html += '<button class="btn btn-ghost" id="book-next">Next day &rsaquo;</button></div>';
  html += '<div class="table-wrap"><table class="grid"><tr><th>Time</th>';
  for (let c = 1; c <= NUM_COURTS; c++) html += "<th>Court " + c + "</th>";
  html += "</tr>";

  for (let h = FIRST_HOUR; h <= LAST_HOUR; h++) {
    html += '<tr><td class="time-label">' + formatHour(h) + "</td>";
    for (let c = 1; c <= NUM_COURTS; c++) {
      const b = findBooking(bookingDate, c, h);
      if (b) {
        // Taken slot: greyed out with the owner's name
        const extra = b.isOpenGame ? " open" : " private";
        const note = b.isOpenGame ? "<small>Open " + b.players.length + "/" + MAX_PLAYERS + "</small>" : "<small>Private</small>";
        html += '<td><div class="slot taken' + extra + (isPastSlot(bookingDate, h) ? " past" : "") + '">' +
          "<span>" + esc(b.owner) + "</span>" + note + "</div></td>";
      } else if (isPastSlot(bookingDate, h)) {
        html += '<td><div class="slot past">Past</div></td>';
      } else {
        html += '<td><button class="slot" data-court="' + c + '" data-hour="' + h + '">Book</button></td>';
      }
    }
    html += "</tr>";
  }
  html += "</table></div>";
  view.innerHTML = html;

  document.getElementById("book-date").addEventListener("change", function (e) {
    // Ignore empty or past dates
    if (!e.target.value || e.target.value < minDate) {
      toast("Please pick an available date.", "error");
    } else {
      bookingDate = e.target.value;
    }
    renderBooking();
  });

  // Day buttons (prev is disabled on the first bookable day)
  document.getElementById("book-prev").addEventListener("click", function () {
    bookingDate = addDays(bookingDate, -1);
    renderBooking();
  });
  document.getElementById("book-next").addEventListener("click", function () {
    bookingDate = addDays(bookingDate, 1);
    renderBooking();
  });

  view.querySelectorAll("button.slot").forEach(function (btn) {
    btn.addEventListener("click", function () {
      askBooking(bookingDate, Number(btn.dataset.court), Number(btn.dataset.hour));
    });
  });
}

// Ask the player: private booking or open game?
function askBooking(date, court, hour) {
  const player = requirePlayer();
  if (!player) return;
  const text = "<p>" + prettyDate(date) + ", " + formatHour(hour) + ", Court " + court + "</p>" +
    "<p><strong>Price: ₱" + PRICE + " per hour</strong>, paid by card on the next step (demo only).</p>" +
    "<p>Private booking, or an open game that other players can join?</p>";
  showModal("Book this slot", text, [
    { label: "Private · pay ₱" + PRICE, cls: "btn-secondary", onClick: function () { openCheckout(date, court, hour, false); } },
    { label: "Open game · pay ₱" + PRICE, cls: "btn-primary", onClick: function () { openCheckout(date, court, hour, true); } }
  ]);
}

// pay = { receipt, cardLast4 } (optional). Returns true if the booking was saved.
function createBooking(date, court, hour, isOpen, pay) {
  const player = requirePlayer();
  if (!player) return false;
  // Double-check the slot is still free and not in the past
  if (findBooking(date, court, hour)) { toast("Sorry, that slot was just taken.", "error"); refreshAll(); return false; }
  if (isPastSlot(date, hour)) { toast("You can't book a time in the past.", "error"); refreshAll(); return false; }

  const list = getBookings();
  list.push({
    id: newId(),
    date: date,
    court: court,
    slot: hour,
    owner: player,
    isOpenGame: isOpen,
    players: [player] // the owner is always the first player
  });
  // Only the receipt number and last 4 digits are kept, never the full card
  if (pay) {
    list[list.length - 1].receipt = pay.receipt;
    list[list.length - 1].cardLast4 = pay.cardLast4;
  }
  saveBookings(list);
  toast(isOpen ? "Open game created!" : "Court booked!", "success");
  refreshAll();
  return true;
}

// ----- Demo checkout -----
// Nothing here is a real payment. Card details live only in the input fields
// while the modal is open: they are never saved, logged or sent anywhere.

// Group digits in fours: "4242424242424242" -> "4242 4242 4242 4242"
function groupDigits(d) {
  return d.replace(/(\d{4})(?=\d)/g, "$1 ");
}

// "1229" -> "12/29"
function formatExpiry(d) {
  return d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d;
}

function checkoutField(id, label, extra) {
  return '<div class="co-field"><label for="' + id + '">' + label + '</label><input id="' + id + '" ' + extra +
    ' autocomplete="off"><span class="co-error" id="' + id + '-err"></span></div>';
}

function openCheckout(date, court, hour, isOpen) {
  if (!requirePlayer()) return;
  const type = isOpen ? "Open game (you host)" : "Private booking";
  let body = '<dl class="co-summary">' +
    "<div><dt>Date</dt><dd>" + prettyDate(date) + "</dd></div>" +
    "<div><dt>Time</dt><dd>" + formatHour(hour) + "</dd></div>" +
    "<div><dt>Court</dt><dd>Court " + court + "</dd></div>" +
    "<div><dt>Type</dt><dd>" + type + "</dd></div>" +
    "<div><dt>Price</dt><dd>&#8369;" + PRICE + "</dd></div></dl>";
  body += '<p class="co-demo">Demo checkout. No real payment is made. Use test card 4242 4242 4242 4242.</p>';
  // The drawn card, updated live as the user types
  body += '<div class="cc" aria-hidden="true"><div class="cc-chip"></div>' +
    '<div class="cc-number" id="cc-number">&bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull;</div>' +
    '<div class="cc-row"><div class="cc-name" id="cc-name">Your name</div>' +
    '<div class="cc-small"><span>Expires</span><b id="cc-exp">MM/YY</b></div>' +
    '<div class="cc-small"><span>CVC</span><b id="cc-cvc">&bull;&bull;&bull;</b></div></div></div>';
  body += checkoutField("co-number", "Card number", 'inputmode="numeric" placeholder="4242 4242 4242 4242" maxlength="19"');
  body += checkoutField("co-name", "Name on card", 'type="text" maxlength="26" placeholder="Name on card"');
  body += '<div class="co-two">' +
    checkoutField("co-exp", "Expiry (MM/YY)", 'inputmode="numeric" placeholder="MM/YY" maxlength="5"') +
    checkoutField("co-cvc", "CVC", 'type="password" inputmode="numeric" placeholder="123" maxlength="3"') + "</div>";

  showModal("Checkout", body, [
    { label: "Cancel", cls: "btn-ghost", id: "co-cancel" },
    { label: "Pay ₱" + PRICE, cls: "btn-primary", id: "co-pay", keepOpen: true,
      onClick: function () { submitCheckout(date, court, hour, isOpen); } }
  ], { noClose: true });

  const num = document.getElementById("co-number");
  const name = document.getElementById("co-name");
  const exp = document.getElementById("co-exp");
  const cvc = document.getElementById("co-cvc");

  // Keep only digits, then reformat the field and the card preview
  num.addEventListener("input", function () {
    const d = num.value.replace(/\D/g, "").slice(0, 16);
    num.value = groupDigits(d);
    const shown = (d + "•".repeat(16 - d.length)).replace(/(.{4})(?=.)/g, "$1 ");
    document.getElementById("cc-number").textContent = shown;
  });
  name.addEventListener("input", function () {
    document.getElementById("cc-name").textContent = name.value.trim() || "Your name";
  });
  exp.addEventListener("input", function () {
    const d = exp.value.replace(/\D/g, "").slice(0, 4);
    exp.value = formatExpiry(d);
    document.getElementById("cc-exp").textContent = exp.value || "MM/YY";
  });
  cvc.addEventListener("input", function () {
    cvc.value = cvc.value.replace(/\D/g, "").slice(0, 3);
    document.getElementById("cc-cvc").textContent = cvc.value ? "•".repeat(cvc.value.length) : "•••";
  });
  num.focus();
}

// Put an error message under a field ("" clears it). Returns true if there is an error.
function fieldError(id, msg) {
  document.getElementById(id + "-err").textContent = msg;
  document.getElementById(id).classList.toggle("bad", msg !== "");
  return msg !== "";
}

function submitCheckout(date, court, hour, isOpen) {
  const digits = document.getElementById("co-number").value.replace(/\D/g, "");
  const name = document.getElementById("co-name").value.trim();
  const expText = document.getElementById("co-exp").value;
  const cvc = document.getElementById("co-cvc").value;

  // Expiry must be MM/YY, month 1-12, and this month or later
  let expMsg = "";
  const m = /^(\d\d)\/(\d\d)$/.exec(expText);
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) {
    expMsg = "Enter a valid expiry as MM/YY.";
  } else {
    const now = new Date();
    if (Number(m[2]) * 12 + Number(m[1]) < (now.getFullYear() % 100) * 12 + now.getMonth() + 1) expMsg = "This card has expired.";
  }

  // Run every check (no short-circuit) so all errors show at once
  const errors = [
    fieldError("co-number", digits.length === 16 ? "" : "Card number must be 16 digits."),
    fieldError("co-name", name === "" ? "Enter the name on the card." : ""),
    fieldError("co-exp", expMsg),
    fieldError("co-cvc", /^\d{3}$/.test(cvc) ? "" : "CVC must be 3 digits.")
  ];
  if (errors.indexOf(true) !== -1) {
    const ids = ["co-number", "co-name", "co-exp", "co-cvc"];
    document.getElementById(ids[errors.indexOf(true)]).focus();
    return;
  }

  // Fake processing for about 1.5 seconds
  const last4 = digits.slice(-4); // the only card detail we ever keep
  modalLocked = true;
  const pay = document.getElementById("co-pay");
  pay.textContent = "Processing…";
  pay.disabled = true;
  document.getElementById("co-cancel").disabled = true;
  document.querySelectorAll("#modal-body input").forEach(function (i) { i.disabled = true; });

  setTimeout(function () {
    const receipt = "CB-" + Math.random().toString(36).slice(2, 8).toUpperCase();
    const ok = createBooking(date, court, hour, isOpen, { receipt: receipt, cardLast4: last4 });
    if (!ok) { closeModal(); return; } // slot was taken meanwhile; createBooking showed why
    showModal("Payment successful", '<div class="co-done"><p>Demo payment of &#8369;' + PRICE + ' received.</p>' +
      '<p class="receipt">' + receipt + "</p>" +
      "<p>Paid &middot; &bull;&bull;&bull;&bull; " + last4 + "</p>" +
      "<p>" + (isOpen ? "Your open game is booked: " : "Your court is booked: ") +
      prettyDate(date) + ", " + formatHour(hour) + ", Court " + court + ".</p></div>",
      [{ label: "Done", cls: "btn-primary" }], { noClose: true });
  }, 1500);
}
