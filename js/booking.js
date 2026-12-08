// booking.js - "Book a Court" view: a grid of time slots x courts.

let bookingDate = todayStr(); // date currently shown in the grid

function renderBooking() {
  const view = document.getElementById("view-booking");
  const today = todayStr();
  if (bookingDate < today) bookingDate = today;

  let html = '<h2 class="view-title">Book a court</h2>';
  html += '<p class="view-help">Pick a date, then choose a free slot. Blue is a private booking, green is an open game.</p>';
  html += '<div class="toolbar"><label for="book-date">Date</label>';
  html += '<input type="date" id="book-date" value="' + bookingDate + '" min="' + today + '"></div>';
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
    if (!e.target.value || e.target.value < today) {
      toast("Please pick today or a future date.", "error");
    } else {
      bookingDate = e.target.value;
    }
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
    "<p>Private booking, or an open game that other players can join?</p>";
  showModal("Book this slot", text, [
    { label: "Private booking", cls: "btn-secondary", onClick: function () { createBooking(date, court, hour, false); } },
    { label: "Open game", cls: "btn-primary", onClick: function () { createBooking(date, court, hour, true); } }
  ]);
}

function createBooking(date, court, hour, isOpen) {
  const player = requirePlayer();
  if (!player) return;
  // Double-check the slot is still free and not in the past
  if (findBooking(date, court, hour)) { toast("Sorry, that slot was just taken.", "error"); refreshAll(); return; }
  if (isPastSlot(date, hour)) { toast("You can't book a time in the past.", "error"); refreshAll(); return; }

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
  saveBookings(list);
  toast(isOpen ? "Open game created!" : "Court booked!", "success");
  refreshAll();
}
