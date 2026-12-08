// helpers.js - constants and small functions shared by all views.

const NUM_COURTS = 4;
const FIRST_HOUR = 7;   // first slot starts at 7:00
const LAST_HOUR = 20;   // last slot is 20:00-21:00
const MAX_PLAYERS = 4;  // doubles

// ----- Prices (pesos per hour) -----
const RATE_OFFPEAK = 300; // slots starting before 17:00
const RATE_PEAK = 400;    // slots starting from 17:00
const PEAK_START = 17;
const MAX_HOURS = 3;      // longest booking in one go
const DEFAULT_PRICE = 400; // used for old bookings saved without a total

// Open game skill levels ("All levels" is the default)
const LEVELS = ["Beginner", "Intermediate", "Advanced", "All levels"];

// Payment methods (all simulated)
const METHOD_NAMES = { card: "Card", gcash: "GCash", maya: "Maya", desk: "Pay at desk" };

// Free cancellation window in hours
const CANCEL_HOURS = 24;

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

// Time range for a booking that starts at `start` and lasts `hours` hours: "18:00-20:00"
function formatRange(start, hours) {
  return start + ":00-" + (start + hours) + ":00";
}

// ----- Prices -----

function rateFor(hour) {
  return hour >= PEAK_START ? RATE_PEAK : RATE_OFFPEAK;
}

// Total price for `hours` consecutive hours starting at startHour.
function priceFor(startHour, hours) {
  let total = 0;
  for (let i = 0; i < hours; i++) total += rateFor(startHour + i);
  return total;
}

// Readable breakdown, e.g. "2 × ₱400 peak = ₱800" or "1 × ₱300 off-peak + 1 × ₱400 peak = ₱700"
function priceBreakdown(startHour, hours) {
  let off = 0, peak = 0;
  for (let i = 0; i < hours; i++) {
    if (startHour + i >= PEAK_START) peak++; else off++;
  }
  const parts = [];
  if (off > 0) parts.push(off + " × ₱" + RATE_OFFPEAK + " off-peak");
  if (peak > 0) parts.push(peak + " × ₱" + RATE_PEAK + " peak");
  return parts.join(" + ") + " = ₱" + priceFor(startHour, hours);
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

// Old bookings may not have the newer fields, so these helpers supply defaults.

function bookingHours(b) { return b.hours || 1; }
function bookingLevel(b) { return b.level || "All levels"; }
function bookingMethod(b) { return b.method || "card"; }
function bookingTotal(b) { return typeof b.total === "number" ? b.total : DEFAULT_PRICE * bookingHours(b); }
function bookingPaid(b) { return b.paid !== false; }

// "18:00-20:00" for a booking
function bookingTimes(b) { return formatRange(b.slot, bookingHours(b)); }

// Has the whole booking (its last hour) finished?
function isBookingFinished(b) {
  return isFinished(b.date, b.slot + bookingHours(b) - 1);
}

// Hours from now until the booking starts (negative once it has started)
function hoursUntilStart(b) {
  const start = strToDate(b.date);
  start.setHours(b.slot);
  return (start - new Date()) / 3600000;
}

// Find the booking that occupies this court/hour in a given list.
// A booking occupies slots start .. start + hours - 1.
function findBookingIn(list, date, court, slot) {
  return list.find(function (b) {
    return b.date === date && b.court === court && slot >= b.slot && slot < b.slot + bookingHours(b);
  });
}

function findBooking(date, court, slot) {
  return findBookingIn(getBookings(), date, court, slot);
}

// How many hours (1..MAX_HOURS) in a row are bookable from this slot?
function maxBookableHours(date, court, hour) {
  let n = 0;
  while (n < MAX_HOURS && hour + n <= LAST_HOUR && !findBooking(date, court, hour + n) && !isPastSlot(date, hour + n)) n++;
  return n;
}

// Small level tag for open games
function levelTag(b) {
  return '<span class="level-tag">' + esc(bookingLevel(b)) + "</span>";
}

// Text like "Paid via GCash · ₱800" or "Pay at desk · ₱400 due"
function paymentLine(b) {
  const total = bookingTotal(b);
  const method = bookingMethod(b);
  if (!bookingPaid(b)) return "Pay at desk · ₱" + total + " due";
  if (method === "card" && b.cardLast4) return "Paid via card ending " + b.cardLast4 + " · ₱" + total;
  return "Paid via " + METHOD_NAMES[method] + " · ₱" + total;
}

// Real QR code (qrcode-generator library from cdnjs). Returns "" if the library did not load.
function qrSvg(text) {
  if (typeof qrcode !== "function") return "";
  try {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  } catch (err) {
    return "";
  }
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
