// helpers.js - constants and small functions shared by all views.

const NUM_COURTS = 4;
const FIRST_HOUR = 7;   // first slot starts at 7:00
const LAST_HOUR = 20;   // last slot is 20:00-21:00
const MAX_PLAYERS = 4;  // doubles

// ----- Dates -----

// Turn a Date into "YYYY-MM-DD" using LOCAL time (toISOString would use UTC).
function dateToStr(d) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + m + "-" + day;
}

function todayStr() {
  return dateToStr(new Date());
}

// Turn "YYYY-MM-DD" into a Date at local midnight.
function strToDate(str) {
  const parts = str.split("-");
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

// Add days to a "YYYY-MM-DD" string and return a new string.
function addDays(str, n) {
  const d = strToDate(str);
  d.setDate(d.getDate() + n);
  return dateToStr(d);
}

// Monday of the week containing the given date string.
function mondayOf(str) {
  const d = strToDate(str);
  const dow = (d.getDay() + 6) % 7; // Monday = 0 ... Sunday = 6
  return addDays(str, -dow);
}

function prettyDate(str) {
  return strToDate(str).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function formatHour(h) {
  return h + ":00-" + (h + 1) + ":00";
}

// Has this slot already started/finished?
function isPastSlot(dateStr, hour) {
  const start = strToDate(dateStr);
  start.setHours(hour);
  return start < new Date();
}

// Has the slot already ended? (used to decide "upcoming" vs "past" games)
function isFinished(dateStr, hour) {
  return isPastSlot(dateStr, hour + 1);
}

// ----- Bookings -----

function findBooking(date, court, slot) {
  return getBookings().find(function (b) {
    return b.date === date && b.court === court && b.slot === slot;
  });
}

// Sort comparison: by date, then hour, then court.
function byTime(a, b) {
  return a.date.localeCompare(b.date) || a.slot - b.slot || a.court - b.court;
}

function newId() {
  return "b" + Date.now() + Math.floor(Math.random() * 1000);
}

// ----- UI helpers -----

// Make text safe to put inside innerHTML (player names are typed by users).
function esc(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// Four small dots: filled for taken spots, empty for free spots.
function playerDots(count) {
  let html = '<span class="dots" title="' + count + " of " + MAX_PLAYERS + ' players" aria-label="' +
    count + " of " + MAX_PLAYERS + ' players">';
  for (let i = 0; i < MAX_PLAYERS; i++) {
    html += '<span class="dot' + (i < count ? " filled" : "") + '"></span>';
  }
  return html + '<span class="dots-text">' + count + "/" + MAX_PLAYERS + "</span></span>";
}

let toastTimer = null;
function toast(message, type) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.className = "toast " + (type || "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.add("hidden"); }, 2500);
}

// Returns the player's name, or shows an error if they haven't set one.
function requirePlayer() {
  const name = getPlayer();
  if (!name) {
    toast("Please enter your name in the menu bar first.", "error");
    document.getElementById("nav-panel").classList.add("open"); // visible on phones too
    document.getElementById("nav-toggle").setAttribute("aria-expanded", "true");
    document.getElementById("player-name").focus();
    return null;
  }
  return name;
}

// True while a payment is "processing": the modal can't be closed by clicking outside.
let modalLocked = false;

// Show the popup. buttons = [{label, cls, id, keepOpen, onClick}].
// A Close button is added unless opts.noClose is true. Buttons close the popup
// after onClick unless keepOpen is true (used by the checkout steps).
function showModal(title, bodyHtml, buttons, opts) {
  opts = opts || {};
  modalLocked = false;
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-body").innerHTML = bodyHtml;
  const box = document.getElementById("modal-buttons");
  box.innerHTML = "";
  let list = buttons || [];
  if (!opts.noClose) list = list.concat([{ label: "Close", cls: "btn-ghost", onClick: null }]);
  list.forEach(function (b) {
    const btn = document.createElement("button");
    btn.className = "btn " + (b.cls || "");
    btn.textContent = b.label;
    if (b.id) btn.id = b.id;
    btn.addEventListener("click", function () {
      if (!b.keepOpen) closeModal();
      if (b.onClick) b.onClick();
    });
    box.appendChild(btn);
  });
  document.getElementById("modal").classList.remove("hidden");
}

function closeModal() {
  modalLocked = false;
  document.getElementById("modal").classList.add("hidden");
  document.getElementById("modal-body").innerHTML = ""; // also wipes any typed card fields
}
