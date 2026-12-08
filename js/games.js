// games.js - "Open Games" and "My Games" views, plus join/leave/cancel actions.

// ----- Open Games -----
function renderOpenGames() {
  const view = document.getElementById("view-open");
  const me = getPlayer();

  // Only open games that haven't finished yet
  const games = getBookings().filter(function (b) {
    return b.isOpenGame && !isFinished(b.date, b.slot);
  }).sort(byTime);

  let html = "<h2>Open Games</h2>";
  if (games.length === 0) {
    html += '<div class="empty">No open games yet. Book a court and choose "Open game" to start one!</div>';
  }

  games.forEach(function (g) {
    const joined = g.players.indexOf(me) !== -1;
    const full = g.players.length >= MAX_PLAYERS;
    let button;
    if (g.owner === me) {
      button = '<span class="badge">Your game</span>';
    } else if (joined) {
      button = '<button class="btn btn-grey" data-leave="' + g.id + '">Leave</button>';
    } else if (full) {
      button = '<button class="btn" disabled>Full</button>';
    } else {
      button = '<button class="btn btn-pink" data-join="' + g.id + '">Join</button>';
    }
    html += '<div class="card"><div class="game-row"><div class="game-info">' +
      "<strong>" + prettyDate(g.date) + ", " + formatHour(g.slot) + "</strong><br>" +
      "Court " + g.court + " &bull; Players " + g.players.length + "/" + MAX_PLAYERS +
      "<br>" + g.players.map(esc).join(", ") + "</div><div>" + button + "</div></div></div>";
  });
  view.innerHTML = html;

  view.querySelectorAll("[data-join]").forEach(function (b) {
    b.addEventListener("click", function () { joinGame(b.dataset.join); });
  });
  view.querySelectorAll("[data-leave]").forEach(function (b) {
    b.addEventListener("click", function () { leaveGame(b.dataset.leave); });
  });
}

function joinGame(id) {
  const me = requirePlayer();
  if (!me) return;
  const list = getBookings();
  const g = list.find(function (b) { return b.id === id; });
  if (!g) return;
  if (g.players.indexOf(me) !== -1) { toast("You already joined this game.", "error"); return; }
  if (g.players.length >= MAX_PLAYERS) { toast("That game is full.", "error"); refreshAll(); return; }
  g.players.push(me);
  saveBookings(list);
  toast("You joined the game!", "success");
  refreshAll();
}

function leaveGame(id) {
  const me = requirePlayer();
  if (!me) return;
  const list = getBookings();
  const g = list.find(function (b) { return b.id === id; });
  if (!g) return;
  g.players = g.players.filter(function (p) { return p !== me; });
  saveBookings(list);
  toast("You left the game.", "success");
  refreshAll();
}

// Cancel from My Games: owner deletes the booking, others just leave.
function cancelGame(id) {
  const me = requirePlayer();
  if (!me) return;
  const g = getBookings().find(function (b) { return b.id === id; });
  if (!g) return;
  if (g.owner === me) {
    if (!confirm("Cancel this booking? It will be deleted for everyone.")) return;
    saveBookings(getBookings().filter(function (b) { return b.id !== id; }));
    toast("Booking cancelled.", "success");
    refreshAll();
  } else {
    leaveGame(id);
  }
}

// ----- My Games -----
function renderMyGames() {
  const view = document.getElementById("view-mine");
  const me = getPlayer();
  let html = "<h2>My Games</h2>";

  if (!me) {
    view.innerHTML = html + '<div class="empty">Enter your name at the top to see your games.</div>';
    return;
  }

  const mine = getBookings().filter(function (b) {
    return b.players.indexOf(me) !== -1;
  }).sort(byTime);
  const upcoming = mine.filter(function (b) { return !isFinished(b.date, b.slot); });
  const past = mine.filter(function (b) { return isFinished(b.date, b.slot); });

  if (upcoming.length === 0) {
    html += '<div class="empty">You have no upcoming games. Go book a court or join an open game!</div>';
  }
  upcoming.forEach(function (b) { html += myGameCard(b, me, false); });

  if (past.length > 0) {
    html += "<h3>Past games</h3>";
    past.forEach(function (b) { html += myGameCard(b, me, true); });
  }
  view.innerHTML = html;

  view.querySelectorAll("[data-cancel]").forEach(function (btn) {
    btn.addEventListener("click", function () { cancelGame(btn.dataset.cancel); });
  });
}

function myGameCard(b, me, isPast) {
  const role = b.owner === me ? "Owner" : "Joined";
  const type = b.isOpenGame ? '<span class="badge open">Open game</span>' : '<span class="badge private">Private</span>';
  const label = b.owner === me ? "Cancel booking" : "Leave game";
  const button = isPast ? "" : '<button class="btn btn-orange" data-cancel="' + b.id + '">' + label + "</button>";
  return '<div class="card' + (isPast ? " past" : "") + '"><div class="game-row"><div class="game-info">' +
    "<strong>" + prettyDate(b.date) + ", " + formatHour(b.slot) + "</strong> " + type + "<br>" +
    "Court " + b.court + " &bull; " + role + " &bull; Players: " + b.players.map(esc).join(", ") +
    "</div><div>" + button + "</div></div></div>";
}
