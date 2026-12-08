// roundrobin.js - doubles round-robin generator.
//
// How it works (circle method):
//  1. Put the players in a circle. If the count is odd, add a "bye" (empty) player.
//  2. In each round, pair the player at position i with the one at position n-1-i.
//     These pairs are the PARTNERS. Rotating the circle every round gives
//     different partners each time (everyone partners with everyone once).
//  3. Pairs that include the bye mean that player sits out.
//  4. Two pairs play each other on a court. If there aren't enough courts or
//     the pairs don't divide evenly, the extra pairs sit out. We rotate which
//     pairs sit out each round so it is fairly shared.

function generateRoundRobin(players, numCourts) {
  const list = players.slice();
  if (list.length % 2 === 1) list.push(null); // null = bye
  const n = list.length;
  const rounds = [];

  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    const sitting = [];

    // Build partner pairs for this round
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a === null) sitting.push(b);
      else if (b === null) sitting.push(a);
      else pairs.push([a, b]);
    }

    // Rotate the pair list so different pairs sit out in different rounds
    const courtsUsed = Math.min(numCourts, Math.floor(pairs.length / 2));
    const offset = (r * courtsUsed * 2) % Math.max(pairs.length, 1);
    const rotated = pairs.slice(offset).concat(pairs.slice(0, offset));

    const matches = [];
    for (let c = 0; c < courtsUsed; c++) {
      matches.push({ court: c + 1, team1: rotated[c * 2], team2: rotated[c * 2 + 1] });
    }
    // Everyone in leftover pairs sits out too
    rotated.slice(courtsUsed * 2).forEach(function (p) { sitting.push(p[0], p[1]); });

    rounds.push({ number: r + 1, matches: matches, sitOut: sitting });

    // Rotate the circle: keep list[0] fixed, move the last player to position 1
    list.splice(1, 0, list.pop());
  }
  return rounds;
}

function renderRoundRobin() {
  const view = document.getElementById("view-roundrobin");
  const saved = loadData("roundrobin", { names: "", courts: 2, rounds: [] });

  let html = '<h2 class="view-title">Round robin</h2>';
  html += '<p class="view-help">Enter your group and we will rotate partners and courts for doubles.</p>';
  html += '<div class="panel rr-form">' +
    '<label for="rr-names"><strong>Player names</strong> (one per line or separated by commas, at least 4)</label>' +
    '<textarea id="rr-names">' + esc(saved.names) + "</textarea>" +
    '<div class="toolbar rr-toolbar"><label for="rr-courts">Courts</label>' +
    '<input type="number" id="rr-courts" min="1" max="' + NUM_COURTS + '" value="' + saved.courts + '">' +
    '<button class="btn btn-primary" id="rr-go">Generate schedule</button>' +
    '<button class="btn btn-ghost" id="rr-clear">Clear</button></div></div>';

  if (saved.rounds.length === 0) {
    html += '<div class="empty">No schedule yet. Enter at least 4 players and press Generate.</div>';
  }
  html += '<div class="rounds">';
  saved.rounds.forEach(function (round) {
    html += '<div class="round"><h3>Round ' + round.number + "</h3>";
    round.matches.forEach(function (m) {
      html += "<p>Court " + m.court + ": <strong>" + esc(m.team1[0]) + " &amp; " + esc(m.team1[1]) +
        "</strong> vs <strong>" + esc(m.team2[0]) + " &amp; " + esc(m.team2[1]) + "</strong></p>";
    });
    if (round.sitOut.length > 0) {
      html += '<p class="sitout">Sitting out: ' + round.sitOut.map(esc).join(", ") + "</p>";
    }
    html += "</div>";
  });
  html += "</div>";
  view.innerHTML = html;

  document.getElementById("rr-go").addEventListener("click", function () {
    const text = document.getElementById("rr-names").value;
    // Split on new lines or commas, trim, drop empties and duplicates
    const names = text.split(/[\n,]+/).map(function (s) { return s.trim(); })
      .filter(function (s, i, arr) { return s !== "" && arr.indexOf(s) === i; });
    const courts = Number(document.getElementById("rr-courts").value);

    if (names.length < 4) { toast("Enter at least 4 different player names.", "error"); return; }
    if (!(courts >= 1 && courts <= NUM_COURTS)) { toast("Courts must be between 1 and " + NUM_COURTS + ".", "error"); return; }

    saveData("roundrobin", { names: names.join("\n"), courts: courts, rounds: generateRoundRobin(names, courts) });
    toast("Schedule created!", "success");
    renderRoundRobin();
  });

  document.getElementById("rr-clear").addEventListener("click", function () {
    saveData("roundrobin", { names: "", courts: 2, rounds: [] });
    renderRoundRobin();
  });
}
