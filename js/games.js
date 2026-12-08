// games.js - "Open Games" and "My Games" views, plus join/leave/cancel actions.

let openFilter = "All"; // level filter on the Open play page (kept in memory only)
const FILTERS = ["All", "Beginner", "Intermediate", "Advanced"];

// ----- Open Games -----
function renderOpenGames() {
  const view = document.getElementById("view-open");
  const me = getPlayer();

  // Only open games that haven't finished yet
  const all = getBookings().filter(function (b) {
    return b.isOpenGame && !isBookingFinished(b);
  }).sort(byTime);
  // "All levels" games appear under every filter
  const games = all.filter(function (b) {
    return openFilter === "All" || bookingLevel(b) === "All levels" || bookingLevel(b) === openFilter;
  });

  let html = '<h2 class="view-title">Open play</h2>';
  html += '<p class="view-help">Games with free spots. Join one and show up ready to play doubles.</p>';
  html += '<div class="chips" role="group" aria-label="Filter by level">';
  FILTERS.forEach(function (f) {
    html += '<button class="chip' + (f === openFilter ? " active" : "") + '" data-filter="' + f + '" aria-pressed="' +
      (f === openFilter) + '">' + f + "</button>";
  });
  html += "</div>";
  if (all.length === 0) {
    html += '<div class="empty">No open games yet. Book a court and choose "Open game" to start one!</div>';
  } else if (games.length === 0) {
    html += '<div class="empty">No ' + openFilter.toLowerCase() + ' games right now. Try another level.</div>';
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
      "<strong>" + prettyDate(g.date) + ", " + bookingTimes(g) + "</strong> " + levelTag(g) +
      '<span class="game-meta">Court ' + g.court + " &middot; " + g.players.map(esc).join(", ") + "</span>" +
      playerDots(g.players.length) + "</div><div>" + button + "</div></div>";
  });
  view.innerHTML = html;

  view.querySelectorAll("[data-filter]").forEach(function (b) {
    b.addEventListener("click", function () { openFilter = b.dataset.filter; renderOpenGames(); });
  });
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

// Leaving an open game is always free.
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

// What happens to the money if the owner cancels now? (policy: free up to 24 hours before)
function refundText(b) {
  const total = bookingTotal(b);
  if (!bookingPaid(b)) return "Pay-at-desk booking: no payment was taken, so you can cancel anytime.";
  if (hoursUntilStart(b) < CANCEL_HOURS) return "Within 24 hours, no refund.";
  const method = bookingMethod(b);
  let where;
  if (method === "card") where = b.cardLast4 ? "your card ending " + b.cardLast4 : "your card";
  else where = "your " + METHOD_NAMES[method];
  return "Full refund of ₱" + total + " to " + where + " (demo).";
}

// Cancel from My Games: owner deletes the booking (after a confirm popup), others just leave.
function cancelGame(id) {
  const me = requirePlayer();
  if (!me) return;
  const g = getBookings().find(function (b) { return b.id === id; });
  if (!g) return;
  if (g.owner !== me) {
    leaveGame(id);
    return;
  }
  const others = g.players.length > 1 ? "<p>The other players will be removed from this game.</p>" : "";
  const body = "<p><strong>" + prettyDate(g.date) + ", " + bookingTimes(g) + ", Court " + g.court + "</strong></p>" +
    '<p class="cancel-note">' + esc(refundText(g)) + "</p>" + others +
    "<p>Cancelling cannot be undone.</p>";
  showModal("Cancel this booking?", body, [
    { label: "Cancel booking", cls: "btn-primary", onClick: function () {
      saveBookings(getBookings().filter(function (b) { return b.id !== id; }));
      toast("Booking cancelled.", "success");
      refreshAll();
    } },
    { label: "Keep booking", cls: "btn-ghost" }
  ], { noClose: true });
}

// ----- My Games -----
function renderMyGames() {
  const view = document.getElementById("view-mine");
  const me = getPlayer();
  let html = '<h2 class="view-title">My games</h2>';
  html += '<p class="view-help">Your upcoming bookings and the games you have joined. Free cancellation up to 24 hours before start.</p>';

  if (!me) {
    view.innerHTML = html + '<div class="empty">Enter your name in the menu bar to see your games.</div>';
    return;
  }

  const mine = getBookings().filter(function (b) {
    return b.players.indexOf(me) !== -1;
  }).sort(byTime);
  const upcoming = mine.filter(function (b) { return !isBookingFinished(b); });
  const past = mine.filter(function (b) { return isBookingFinished(b); });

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
  view.querySelectorAll("[data-ticket]").forEach(function (btn) {
    btn.addEventListener("click", function () { showTicket(btn.dataset.ticket); });
  });
}

function myGameCard(b, me, isPast) {
  const role = b.owner === me ? "Owner" : "Joined";
  const type = b.isOpenGame ? '<span class="badge open">Open game</span> ' + levelTag(b) : '<span class="badge private">Private</span>';
  const label = b.owner === me ? "Cancel booking" : "Leave game";
  // Payment line is shown to the owner only (they are the one who paid)
  const paid = b.owner === me ? '<span class="game-meta">' + esc(paymentLine(b)) +
    (b.receipt ? " &middot; " + esc(b.receipt) : "") + "</span>" : "";
  let buttons = "";
  if (!isPast) {
    buttons = '<button class="btn btn-secondary" data-ticket="' + b.id + '">View ticket</button> ' +
      '<button class="btn btn-ghost" data-cancel="' + b.id + '">' + label + "</button>";
  }
  return '<div class="game-card' + (isPast ? " past" : "") + '"><div class="game-info">' +
    "<strong>" + prettyDate(b.date) + ", " + bookingTimes(b) + "</strong> " + type +
    '<span class="game-meta">Court ' + b.court + " &middot; " + role + " &middot; " + b.players.map(esc).join(", ") + "</span>" + paid +
    playerDots(b.players.length) + '</div><div class="game-actions">' + buttons + "</div></div>";
}
