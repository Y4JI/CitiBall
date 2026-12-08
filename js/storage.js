// storage.js - small helpers around localStorage.
// All keys start with "citiball_" so we don't clash with other apps.

const PREFIX = "citiball_";

// Load a value (stored as JSON). Returns fallback if missing or broken.
function loadData(key, fallback) {
  try {
    const text = localStorage.getItem(PREFIX + key);
    return text === null ? fallback : JSON.parse(text);
  } catch (err) {
    return fallback;
  }
}

// Save any value as JSON.
function saveData(key, value) {
  localStorage.setItem(PREFIX + key, JSON.stringify(value));
}

// Remove every CitiBall key (used by "Reset data").
function clearAllData() {
  Object.keys(localStorage).forEach(function (k) {
    if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k);
  });
}

// ----- Current player name -----
function getPlayer() {
  return loadData("player", "");
}
function setPlayer(name) {
  saveData("player", name);
}

// ----- Bookings -----
function getBookings() {
  return loadData("bookings", []);
}
function saveBookings(list) {
  saveData("bookings", list);
}
