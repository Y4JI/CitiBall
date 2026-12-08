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

// Reload the bookings from the server, then redraw the view that is currently showing.
// If the server can't be reached, show a banner and draw with the data we already have.
async function refreshAll() {
  const banner = document.getElementById("server-banner");
  try {
    await reloadBookings();
    banner.classList.add("hidden");
  } catch (err) {
    banner.textContent = err.status === 0 ? "Can't reach the CitiBall server. Is it running?" : err.message;
    banner.classList.remove("hidden");
  }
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

// Ask the server to add some example bookings in the current week.
async function loadDemoData() {
  const result = await api("POST", "/api/demo/seed");
  toast("Demo data loaded (" + result.added + " bookings).", "success");
  await refreshAll();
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
  document.getElementById("btn-demo").addEventListener("click", function (e) {
    runAction(loadDemoData, e.currentTarget);
  });
  document.getElementById("btn-reset").addEventListener("click", function (e) {
    if (!confirm("Delete ALL CitiBall data (bookings and name)?")) return;
    runAction(async function () {
      await api("DELETE", "/api/demo");
      clearPlayer();
      input.value = "";
      toast("All data reset.", "success");
      await refreshAll();
    }, e.currentTarget);
  });

  // Light loading state until the first load from the server finishes
  document.getElementById("home-games").innerHTML = '<div class="empty">Loading games&hellip;</div>';
  showView("home"); // reloads the bookings, then draws the page
}

init();
