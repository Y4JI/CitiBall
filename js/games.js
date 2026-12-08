// games.js - "Open Games" and "My Games" views, plus join/leave/cancel actions.

// ----- Open Games -----
function renderOpenGames() {
  const view = document.getElementById("view-open");
  const me = getPlayer();

  // Only open games that haven't finished yet
  const games = getBookings().filter(function (b) {
    return b.isOpenGame && !isFinished(b.date, b.slot);
  }).sort(byTime);

  let html = '<h2 class="view-title">Open play</h2>';
  html += '<p class="view-help">Games with free spots. Join one and show up ready to play doubles.</p>';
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
      button = '<button class="btn btn-ghost" data-leave="' + g.id + '">Leave</button>';
    } else if (full) {
      button = '<button class="btn" disabled>Full</button>';
    } else {
      button = '<button class="btn btn-secondary" data-join="' + g.id + '">Join</button>';
    }
    html += '<div class="game-card"><div class="game-info">' +
      "<strong>" + prettyDate(g.date) + ", " + formatHour(g.slot) + "</strong>" +
      '<span class="game-meta">Court ' + g.court + " &middot; " + g.players.map(esc).join(", ") + "</span>" +
      playerDots(g.players.length) + "</div><div>" + button + "</div></div>";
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
  let html = '<h2 class="view-title">My games</h2>';
  html += '<p class="view-help">Your upcoming bookings and the games you have joined.</p>';

  if (!me) {
    view.innerHTML = html + '<div class="empty">Enter your name in the menu bar to see your games.</div>';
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
    html += '<h3 class="list-title">Past games</h3>';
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
  // Bookings paid through the demo checkout show only the last 4 digits
  const paid = b.cardLast4 ? '<span class="game-meta">Paid &middot; &bull;&bull;&bull;&bull; ' + esc(b.cardLast4) +
    (b.receipt ? " &middot; " + esc(b.receipt) : "") + "</span>" : "";
  const button = isPast ? "" : '<button class="btn btn-ghost" data-cancel="' + b.id + '">' + label + "</button>";
  return '<div class="game-card' + (isPast ? " past" : "") + '"><div class="game-info">' +
    "<strong>" + prettyDate(b.date) + ", " + formatHour(b.slot) + "</strong> " + type +
    '<span class="game-meta">Court ' + b.court + " &middot; " + role + " &middot; " + b.players.map(esc).join(", ") + "</span>" + paid +
    playerDots(b.players.length) + "</div><div>" + button + "</div></div>";
}
