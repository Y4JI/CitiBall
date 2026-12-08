// calendar.js - weekly calendar view (Mon-Sun columns, hour rows).

let calendarMonday = mondayOf(todayStr()); // first day of the week being shown

function renderCalendar() {
  const view = document.getElementById("view-calendar");
  const me = getPlayer();
  const today = todayStr();
  const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  let html = '<h2 class="view-title">Schedule</h2>';
  html += '<p class="view-help">Every booking this week. Click a chip for details.</p>';
  html += '<div class="toolbar">' +
    '<button class="btn btn-ghost" id="cal-prev">&laquo; Prev</button>' +
    '<button class="btn btn-ghost" id="cal-today">This week</button>' +
    '<button class="btn btn-ghost" id="cal-next">Next &raquo;</button>' +
    '<strong class="week-label">Week of ' + prettyDate(calendarMonday) + "</strong></div>";
  html += '<div class="legend"><span class="badge private">Private</span>' +
    '<span class="badge open">Open game</span><span class="badge mine">Your game</span></div>';

  html += '<div class="table-wrap"><table class="cal"><tr><th>Time</th>';
  for (let i = 0; i < 7; i++) {
    const d = addDays(calendarMonday, i);
    html += '<th class="' + (d === today ? "today" : "") + '">' + names[i] + "<br>" + d.slice(5) + "</th>";
  }
  html += "</tr>";

  const all = getBookings();
  for (let h = FIRST_HOUR; h <= LAST_HOUR; h++) {
    html += '<tr><td class="time-label">' + h + ":00</td>";
    for (let i = 0; i < 7; i++) {
      const d = addDays(calendarMonday, i);
      html += '<td class="' + (d === today ? "today" : "") + '">';
      // a booking shows in every hour it covers (start .. start + hours - 1)
      all.filter(function (b) { return b.date === d && h >= b.slot && h < b.slot + bookingHours(b); })
        .sort(function (a, b) { return a.court - b.court; })
        .forEach(function (b) {
          const cls = (b.isOpenGame ? "open" : "private") + (b.players.indexOf(me) !== -1 && me ? " mine" : "");
          html += '<button class="cal-entry ' + cls + '" data-id="' + b.id + '">C' + b.court + " " + esc(b.owner) + (b.slot === h ? "" : " (cont.)") + "</button>";
        });
      html += "</td>";
    }
    html += "</tr>";
  }
  html += "</table></div>";
  view.innerHTML = html;

  document.getElementById("cal-prev").addEventListener("click", function () { calendarMonday = addDays(calendarMonday, -7); renderCalendar(); });
  document.getElementById("cal-next").addEventListener("click", function () { calendarMonday = addDays(calendarMonday, 7); renderCalendar(); });
  document.getElementById("cal-today").addEventListener("click", function () { calendarMonday = mondayOf(todayStr()); renderCalendar(); });
  view.querySelectorAll(".cal-entry").forEach(function (btn) {
    btn.addEventListener("click", function () { showBookingDetails(btn.dataset.id); });
  });
}

function showBookingDetails(id) {
  const b = getBookings().find(function (x) { return x.id === id; });
  if (!b) return;
  const body = "<p><strong>" + prettyDate(b.date) + ", " + bookingTimes(b) + "</strong></p>" +
    "<p>Court " + b.court + "</p>" +
    "<p>Type: " + (b.isOpenGame ? "Open game (" + b.players.length + "/" + MAX_PLAYERS + " players)" : "Private booking") + "</p>" +
    (b.isOpenGame ? "<p>Level: " + levelTag(b) + "</p>" : "") +
    "<p>Owner: " + esc(b.owner) + "</p>" +
    "<p>Players: " + b.players.map(esc).join(", ") + "</p>";
  showModal("Booking details", body, []);
}
