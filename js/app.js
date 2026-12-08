// app.js - starts the app: tab switching, header name, demo/reset buttons.

let currentView = "home";

// Which function draws which view
const renderers = {
  home: renderHome,
  booking: renderBooking,
  open: renderOpenGames,
  calendar: renderCalendar,
  roundrobin: renderRoundRobin,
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
  const me = getPlayer();
  // [day offset from Monday, court, hour, owner, open?, other players]
  const demo = [
    [0, 1, 9,  "Maya",  true,  ["Leo"]],
    [0, 2, 18, "Sam",   false, []],
    [1, 1, 17, "Priya", true,  ["Maya", "Jon"]],
    [2, 3, 19, "Leo",   true,  ["Sam", "Priya", "Jon"]],
    [3, 2, 8,  "Jon",   false, []],
    [3, 4, 18, "Maya",  true,  []],
    [4, 1, 20, "Sam",   true,  ["Leo"]],
    [5, 2, 10, "Priya", true,  ["Jon"]],
    [5, 3, 11, "Leo",   false, []],
    [6, 1, 15, "Jon",   true,  ["Maya", "Sam"]]
  ];
  const list = getBookings();
  let added = 0;
  demo.forEach(function (d) {
    const date = addDays(monday, d[0]);
    if (findBooking(date, d[1], d[2])) return; // slot already used
    list.push({ id: newId(), date: date, court: d[1], slot: d[2], owner: d[3], isOpenGame: d[4], players: [d[3]].concat(d[5]) });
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
    if (e.target.id === "modal") closeModal();
  });

  // Footer buttons
  document.getElementById("btn-demo").addEventListener("click", loadDemoData);
  document.getElementById("btn-reset").addEventListener("click", function () {
    if (confirm("Delete ALL CitiBall data (bookings, name, round robin)?")) {
      clearAllData();
      input.value = "";
      toast("All data reset.", "success");
      refreshAll();
    }
  });

  showView("home");
}

init();
