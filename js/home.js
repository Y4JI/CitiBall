// home.js - the homepage. Most of it is plain HTML in index.html;
// only the "open games coming up" list is built here from the real data.

function renderHome() {
  const box = document.getElementById("home-games");
  const me = getPlayer();

  const games = getBookings().filter(function (b) {
    return b.isOpenGame && !isBookingFinished(b);
  }).sort(byTime).slice(0, 3);

  if (games.length === 0) {
    box.innerHTML = '<div class="empty">No open games yet. Book a court and choose "Open game" to start one.</div>';
    return;
  }

  let html = "";
  games.forEach(function (g) {
    const canJoin = g.players.length < MAX_PLAYERS && g.players.indexOf(me) === -1;
    html += '<div class="game-card"><div class="game-info">' +
      "<strong>" + prettyDate(g.date) + ", " + bookingTimes(g) + "</strong> " + levelTag(g) +
      '<span class="game-meta">Court ' + g.court + " &middot; hosted by " + esc(g.owner) + "</span>" +
      playerDots(g.players.length) + "</div>" +
      '<button class="btn ' + (canJoin ? "btn-secondary" : "btn-ghost") + '" data-view="open">' +
      (canJoin ? "Join" : "View") + "</button></div>";
  });
  box.innerHTML = html;
}
