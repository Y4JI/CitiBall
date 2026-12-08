// booking.js - "Book a Court" view: a grid of time slots x courts,
// plus a simulated (demo) checkout with card, GCash, Maya or pay at the desk.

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
  html += '<p class="view-help">Pick a date, then choose a free slot. You can book 1 to 3 hours in a row. Blue is a private booking, green is an open game.</p>';
  html += '<p class="rate-legend">Off-peak ₱' + RATE_OFFPEAK + '/hr before 5 PM &middot; Peak ₱' + RATE_PEAK + '/hr from 5 PM</p>';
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
    // Peak rows get a small "Peak" tag in the time column
    const peakTag = h >= PEAK_START ? ' <span class="peak-tag">Peak</span>' : "";
    html += '<tr><td class="time-label">' + formatHour(h) + peakTag + "</td>";
    for (let c = 1; c <= NUM_COURTS; c++) {
      const b = findBooking(bookingDate, c, h);
      if (b) {
        // Taken slot: greyed out with the owner's name. Later hours of a
        // multi-hour booking show "(cont.)".
        const extra = b.isOpenGame ? " open" : " private";
        const first = b.slot === h;
        let note;
        if (b.isOpenGame) note = "<small>Open " + b.players.length + "/" + MAX_PLAYERS + " &middot; " + esc(bookingLevel(b)) + "</small>";
        else note = "<small>Private</small>";
        html += '<td><div class="slot taken' + extra + (isPastSlot(bookingDate, h) ? " past" : "") + '">' +
          "<span>" + esc(b.owner) + (first ? "" : " (cont.)") + "</span>" + (first ? note : "") + "</div></td>";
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

// A row of radio buttons drawn as segmented buttons.
// options = [{value, label, disabled}]
function segmented(name, options, selected) {
  let html = '<div class="seg" role="radiogroup">';
  options.forEach(function (o) {
    html += '<label class="seg-opt"><input type="radio" name="' + name + '" value="' + o.value + '"' +
      (String(o.value) === String(selected) ? " checked" : "") + (o.disabled ? " disabled" : "") + ">" +
      "<span>" + o.label + "</span></label>";
  });
  return html + "</div>";
}

// Value of the checked radio button with this name (inside the popup)
function checkedValue(name) {
  const el = document.querySelector('#modal-body input[name="' + name + '"]:checked');
  return el ? el.value : "";
}

// Step 1: choose type, level (open games only) and duration, then go to checkout.
function askBooking(date, court, hour) {
  const player = requirePlayer();
  if (!player) return;
  const maxH = maxBookableHours(date, court, hour);

  const hourOptions = [];
  for (let n = 1; n <= MAX_HOURS; n++) {
    hourOptions.push({ value: n, label: n + (n === 1 ? " hour" : " hours"), disabled: n > maxH });
  }
  const levelOptions = LEVELS.map(function (l) { return { value: l, label: l }; });

  let body = "<p>" + prettyDate(date) + ", starting " + hour + ":00, Court " + court + "</p>";
  body += '<p class="co-label">Booking type</p>' +
    segmented("bk-type", [{ value: "private", label: "Private" }, { value: "open", label: "Open game" }], "private");
  body += '<div id="bk-level-box" class="hidden"><p class="co-label">Skill level</p>' +
    segmented("bk-level", levelOptions, "All levels") + "</div>";
  body += '<p class="co-label">Duration</p>' + segmented("bk-hours", hourOptions, 1);
  body += '<div class="bk-total" id="bk-total"></div>';

  // Recalculate the total and show/hide the level choice
  function update() {
    if (!document.getElementById("bk-total")) return; // popup was replaced
    const isOpen = checkedValue("bk-type") === "open";
    document.getElementById("bk-level-box").classList.toggle("hidden", !isOpen);
    const hours = Number(checkedValue("bk-hours")) || 1;
    document.getElementById("bk-total").innerHTML = "<span>" + priceBreakdown(hour, hours) + "</span>" +
      "<strong>Total ₱" + priceFor(hour, hours) + "</strong>";
  }

  showModal("Book this slot", body, [
    { label: "Continue to checkout", cls: "btn-primary", keepOpen: true, onClick: function () {
      const hours = Number(checkedValue("bk-hours")) || 1;
      const isOpen = checkedValue("bk-type") === "open";
      const level = isOpen ? (checkedValue("bk-level") || "All levels") : "";
      openCheckout({ date: date, court: court, hour: hour, hours: hours, isOpen: isOpen, level: level, total: priceFor(hour, hours) });
    } }
  ]);
  document.getElementById("modal-body").onchange = update; // assignment, so old handlers are replaced
  update();
}

// Send a new booking to the server. order = {date, court, hour, hours, isOpen, level, total}
// pay = {method, cardLast4}. Returns the booking the server saved (with its own
// receipt and total), or null if the slot was taken meanwhile. Other errors are thrown.
async function createBooking(order, pay) {
  const player = requirePlayer();
  if (!player) return null;

  // Only the last 4 digits of a card are sent, never the full number, expiry or CVC
  const body = {
    date: order.date,
    court: order.court,
    slot: order.hour,
    hours: order.hours,
    owner: player,
    isOpenGame: order.isOpen,
    level: order.isOpen ? (order.level || "All levels") : "All levels",
    method: pay.method
  };
  if (pay.method === "card" && pay.cardLast4) body.cardLast4 = pay.cardLast4;

  let booking;
  try {
    booking = await api("POST", "/api/bookings", body);
  } catch (err) {
    if (err.status === 409) {
      toast("That time was just taken", "error");
      await refreshAll();
      return null;
    }
    throw err;
  }
  toast(order.isOpen ? "Open game created!" : "Court booked!", "success");
  await refreshAll();
  return booking;
}

// ----- Demo checkout -----
// Nothing here is a real payment. Card details live only in the input fields
// while the modal is open: they are never saved, logged or sent anywhere.

let checkoutMethod = "card"; // tab currently chosen in the checkout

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

// A fake QR-like picture: a seeded grid of squares plus the three corner finder squares.
// It is only decoration and cannot be scanned.
function fakeQrSvg(seed, color) {
  const n = 25;
  let s = seed || 1;
  function rand() { // tiny seeded random number generator
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  }
  let cells = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const inCorner = (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
      if (!inCorner && rand() < 0.5) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
    }
  }
  // finder square: 7x7 ring, white gap, 3x3 centre
  function finder(x, y) {
    return '<rect x="' + x + '" y="' + y + '" width="7" height="7" fill="' + color + '"/>' +
      '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="5" height="5" fill="#fff"/>' +
      '<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3" fill="' + color + '"/>';
  }
  return '<svg viewBox="-1 -1 ' + (n + 2) + " " + (n + 2) + '" shape-rendering="crispEdges" role="img" aria-label="Demo QR code">' +
    '<rect x="-1" y="-1" width="' + (n + 2) + '" height="' + (n + 2) + '" fill="#fff"/>' +
    '<g fill="' + color + '">' + cells + "</g>" + finder(0, 0) + finder(n - 7, 0) + finder(0, n - 7) + "</svg>";
}

// Panel for a wallet (GCash or Maya): coloured header, fake QR, instructions
function walletPanel(method, order) {
  const name = METHOD_NAMES[method];
  const color = method === "gcash" ? "#007DFE" : "#00B464";
  return '<div class="wallet" style="--brand:' + color + '"><div class="wallet-head">' + name + "</div>" +
    '<div class="wallet-qr">' + fakeQrSvg(order.total * 31 + order.court * 7 + order.hour + (method === "gcash" ? 1 : 2), color) + "</div>" +
    '<p class="wallet-amount">&#8369;' + order.total + "</p>" +
    "<p>Scan with your " + name + " app, then tap I've paid.</p></div>";
}

function openCheckout(order) {
  if (!requirePlayer()) return;
  checkoutMethod = "card";
  const type = order.isOpen ? "Open game (you host), " + order.level : "Private booking";
  let body = '<dl class="co-summary">' +
    "<div><dt>Date</dt><dd>" + prettyDate(order.date) + "</dd></div>" +
    "<div><dt>Time</dt><dd>" + formatRange(order.hour, order.hours) + "</dd></div>" +
    "<div><dt>Court</dt><dd>Court " + order.court + "</dd></div>" +
    "<div><dt>Type</dt><dd>" + esc(type) + "</dd></div>" +
    "<div><dt>Price</dt><dd>" + priceBreakdown(order.hour, order.hours).replace(/ = .*/, "") + "</dd></div>" +
    "<div><dt>Total</dt><dd>&#8369;" + order.total + "</dd></div></dl>";
  body += '<p class="co-policy">Free cancellation up to 24 hours before start. After that, paid bookings are non-refundable. Pay-at-desk bookings can be cancelled anytime.</p>';
  body += '<p class="co-demo">Demo checkout. No real payment is made. Use test card 4242 4242 4242 4242.</p>';

  // Payment method tabs
  body += '<div class="pay-tabs" role="group" aria-label="Payment method">';
  ["card", "gcash", "maya", "desk"].forEach(function (m) {
    body += '<button type="button" class="pay-tab' + (m === "card" ? " active" : "") + '" data-method="' + m + '" aria-pressed="' +
      (m === "card") + '">' + METHOD_NAMES[m] + "</button>";
  });
  body += "</div>";

  // Card panel: the drawn card, updated live as the user types, and the form
  body += '<div class="pay-panel" id="panel-card">' +
    '<div class="cc" aria-hidden="true"><div class="cc-chip"></div>' +
    '<div class="cc-number" id="cc-number">&bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull;</div>' +
    '<div class="cc-row"><div class="cc-name" id="cc-name">Your name</div>' +
    '<div class="cc-small"><span>Expires</span><b id="cc-exp">MM/YY</b></div>' +
    '<div class="cc-small"><span>CVC</span><b id="cc-cvc">&bull;&bull;&bull;</b></div></div></div>' +
    checkoutField("co-number", "Card number", 'inputmode="numeric" placeholder="4242 4242 4242 4242" maxlength="19"') +
    checkoutField("co-name", "Name on card", 'type="text" maxlength="26" placeholder="Name on card"') +
    '<div class="co-two">' +
    checkoutField("co-exp", "Expiry (MM/YY)", 'inputmode="numeric" placeholder="MM/YY" maxlength="5"') +
    checkoutField("co-cvc", "CVC", 'type="password" inputmode="numeric" placeholder="123" maxlength="3"') + "</div></div>";

  body += '<div class="pay-panel hidden" id="panel-gcash">' + walletPanel("gcash", order) + "</div>";
  body += '<div class="pay-panel hidden" id="panel-maya">' + walletPanel("maya", order) + "</div>";
  body += '<div class="pay-panel hidden" id="panel-desk"><p>Your slot is held until 30 minutes before start time. ' +
    "Pay &#8369;" + order.total + " at the front desk on arrival.</p></div>";

  showModal("Checkout", body, [
    { label: "Cancel", cls: "btn-ghost", id: "co-cancel" },
    { label: "Pay ₱" + order.total, cls: "btn-primary", id: "co-pay", keepOpen: true,
      onClick: function () { submitCheckout(order); } }
  ], { noClose: true });

  // Text on the main button for each method
  const payLabels = {
    card: "Pay ₱" + order.total,
    gcash: "I've paid ₱" + order.total,
    maya: "I've paid ₱" + order.total,
    desk: "Reserve, pay at desk"
  };
  document.querySelectorAll(".pay-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      checkoutMethod = tab.dataset.method;
      document.querySelectorAll(".pay-tab").forEach(function (t) {
        const on = t === tab;
        t.classList.toggle("active", on);
        t.setAttribute("aria-pressed", on ? "true" : "false");
      });
      ["card", "gcash", "maya", "desk"].forEach(function (m) {
        document.getElementById("panel-" + m).classList.toggle("hidden", m !== checkoutMethod);
      });
      document.getElementById("co-pay").textContent = payLabels[checkoutMethod];
    });
  });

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

// Check the card form. Returns the last 4 digits, or "" if something is wrong.
function validateCard() {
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
    return "";
  }
  return digits.slice(-4); // the only card detail we ever keep
}

async function submitCheckout(order) {
  if (busy) return; // a request is already running
  const method = checkoutMethod;
  let last4 = "";
  if (method === "card") {
    last4 = validateCard();
    if (last4 === "") return;
  }

  // Lock the popup while the (fake) payment and the real request run
  busy = true;
  modalLocked = true;
  const pay = document.getElementById("co-pay");
  const oldLabel = pay.textContent;
  pay.disabled = true;
  document.getElementById("co-cancel").disabled = true;
  document.querySelectorAll("#modal-body input, #modal-body .pay-tab").forEach(function (i) { i.disabled = true; });
  try {
    if (method !== "desk") {
      // Fake processing for about 1.5 seconds (pay at the desk has nothing to process)
      pay.textContent = "Processing…";
      await new Promise(function (resolve) { setTimeout(resolve, 1500); });
    }
    await finishCheckout(order, method, last4);
  } catch (err) {
    // Not saved: unlock the form so the user can try again
    toast(err.message, "error");
    modalLocked = false;
    if (document.getElementById("co-pay")) {
      pay.textContent = oldLabel;
      pay.disabled = false;
      document.getElementById("co-cancel").disabled = false;
      document.querySelectorAll("#modal-body input, #modal-body .pay-tab").forEach(function (i) { i.disabled = false; });
    }
  } finally {
    busy = false;
  }
}

// Save the booking on the server and show the success popup with a "View ticket" button.
async function finishCheckout(order, method, last4) {
  const booking = await createBooking(order, { method: method, cardLast4: last4 });
  if (!booking) { closeModal(); return; } // slot was taken meanwhile; createBooking showed why

  const paid = booking.paid;
  const receipt = booking.receipt;
  const total = booking.total;
  const when = prettyDate(booking.date) + ", " + formatRange(booking.slot, booking.hours) + ", Court " + booking.court + ".";
  const what = booking.isOpenGame ? "Your open game is booked: " : "Your court is booked: ";
  const title = paid ? "Payment successful" : "Slot reserved";
  const msg = paid ? "<p>Demo payment of &#8369;" + total + " received.</p>"
                   : "<p>Pay &#8369;" + total + " at the front desk on arrival.</p>";
  showModal(title, '<div class="co-done">' + msg + '<p class="receipt">' + esc(receipt) + "</p>" +
    "<p>" + esc(paymentLine(booking)) + "</p><p>" + what + when + "</p></div>",
    [{ label: "View ticket", cls: "btn-primary", onClick: function () { showTicket(booking.id); } },
     { label: "Done", cls: "btn-ghost" }], { noClose: true });
}
