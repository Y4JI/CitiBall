// app.js - starts the app: tab switching, header name, demo/reset buttons.

let currentView = "home";

// Which function draws which view
const renderers = {
  home: renderHome,
  booking: renderBooking,
  open: renderOpenGames,
  calendar: renderCalendar,
  mine: renderMyGames
};

// Redraw the view that is currently showing
function refreshAll() {
  renderers[currentView]();
}

function showView(name) {
  currentView = name;
  document.querySelectorAll(".view").forEach(function (v) {
    v.classList.toggle("hidden", v.id !== "view-" + name);
  });
  document.querySelectorAll(".nav-link").forEach(function (t) {
    t.classList.toggle("active", t.dataset.view === name);
  });
  // close the phone menu and jump to the top of the new page
  document.getElementById("nav-panel").classList.remove("open");
  document.getElementById("nav-toggle").setAttribute("aria-expanded", "false");
  window.scrollTo(0, 0);
  refreshAll();
}

// Add some example bookings in the current week so the app looks good in a demo.
function loadDemoData() {
  const monday = mondayOf(todayStr());
  // [day offset from Monday, court, start hour, hours, owner, open?, level, other players, payment method]
  const demo = [
    [0, 1, 9,  1, "Maya",  true,  "Beginner",     ["Leo"],               "gcash"],
    [0, 2, 18, 2, "Sam",   false, "All levels",   [],                    "card"],
    [1, 1, 17, 1, "Priya", true,  "Intermediate", ["Maya", "Jon"],       "maya"],
    [2, 3, 19, 1, "Leo",   true,  "Advanced",     ["Sam", "Priya", "Jon"], "card"],
    [3, 2, 8,  1, "Jon",   false, "All levels",   [],                    "desk"],
    [3, 4, 18, 1, "Maya",  true,  "All levels",   [],                    "desk"],
    [4, 1, 20, 1, "Sam",   true,  "Intermediate", ["Leo"],               "gcash"],
    [5, 2, 10, 2, "Priya", true,  "Beginner",     ["Jon"],               "maya"],
    [5, 3, 11, 1, "Leo",   false, "All levels",   [],                    "card"],
    [6, 1, 15, 3, "Jon",   true,  "Advanced",     ["Maya", "Sam"],       "card"]
  ];
  const list = getBookings();
  let added = 0;
  demo.forEach(function (d) {
    const date = addDays(monday, d[0]);
    // skip if any hour of this booking is already used
    for (let i = 0; i < d[3]; i++) {
      if (findBookingIn(list, date, d[1], d[2] + i)) return;
    }
    const booking = {
      id: newId(), date: date, court: d[1], slot: d[2], hours: d[3],
      owner: d[4], isOpenGame: d[5], players: [d[4]].concat(d[7]),
      method: d[8], total: priceFor(d[2], d[3]), paid: d[8] !== "desk",
      receipt: "CB-" + Math.random().toString(36).slice(2, 8).toUpperCase()
    };
    if (d[5]) booking.level = d[6];
    if (d[8] === "card") booking.cardLast4 = "4242";
    list.push(booking);
    added++;
  });
  saveBookings(list);
  toast("Demo data loaded (" + added + " bookings).", "success");
  refreshAll();
}

function init() {
  // Header: show saved name and handle saving a new one
  const input = document.getElementById("player-name");
  input.value = getPlayer();
  document.getElementById("player-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const name = input.value.trim();
    if (name === "") { toast("Please type a name.", "error"); return; }
    setPlayer(name);
    toast("Hi " + name + "!", "success");
    document.getElementById("nav-panel").classList.remove("open");
    refreshAll();
  });

  // Any element with data-view (nav links, logo, homepage buttons) switches the view.
  // One listener on the document also covers buttons that are created later.
  document.addEventListener("click", function (e) {
    const target = e.target.closest("[data-view]");
    if (target) showView(target.dataset.view);
  });

  // Hamburger button on small screens
  const toggle = document.getElementById("nav-toggle");
  toggle.addEventListener("click", function () {
    const open = document.getElementById("nav-panel").classList.toggle("open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });

  // Close the popup when clicking the dark background
  document.getElementById("modal").addEventListener("click", function (e) {
    if (e.target.id === "modal" && !modalLocked) closeModal();
  });

  // Footer buttons
  document.getElementById("btn-demo").addEventListener("click", loadDemoData);
  document.getElementById("btn-reset").addEventListener("click", function () {
    if (confirm("Delete ALL CitiBall data (bookings and name)?")) {
      clearAllData();
      input.value = "";
      toast("All data reset.", "success");
      refreshAll();
    }
  });

  showView("home");
}

init();
