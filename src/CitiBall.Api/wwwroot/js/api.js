// api.js - talks to the CitiBall REST API and keeps an in-memory copy of the bookings.
// Only the player's name is kept in the browser (localStorage).

const PLAYER_KEY = "citiball_player";

// Call the server. body is sent as JSON. Throws an Error with the server's message
// (or a friendly one if the server can't be reached). err.status holds the HTTP status.
async function api(method, path, body) {
  const options = { method: method, headers: {} };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(path, options);
  } catch (err) {
    const e = new Error("Can't reach the CitiBall server. Is it running?");
    e.status = 0;
    throw e;
  }
  let data = null;
  if (res.status !== 204) {
    try { data = await res.json(); } catch (err) { data = null; }
  }
  if (!res.ok) {
    const e = new Error((data && data.error) || "Something went wrong (" + res.status + ").");
    e.status = res.status;
    throw e;
  }
  return data;
}

// ----- Current player name (the only thing kept in the browser) -----
function getPlayer() {
  try {
    // stored as JSON (same format as the old version, so saved names keep working)
    const text = localStorage.getItem(PLAYER_KEY);
    return text === null ? "" : String(JSON.parse(text));
  } catch (err) {
    return "";
  }
}
function setPlayer(name) {
  localStorage.setItem(PLAYER_KEY, JSON.stringify(name));
}
function clearPlayer() {
  localStorage.removeItem(PLAYER_KEY);
}

// ----- Bookings (cached copy of what the server has) -----
let bookingsCache = [];

function getBookings() {
  return bookingsCache;
}

async function reloadBookings() {
  bookingsCache = await api("GET", "/api/bookings");
}

// True while a request is running, so buttons can't be double-clicked.
let busy = false;

// Run an async action once at a time. Shows errors as a toast.
// btn (optional) is disabled while the request runs.
async function runAction(fn, btn) {
  if (busy) return;
  busy = true;
  if (btn) btn.disabled = true;
  try {
    await fn();
  } catch (err) {
    toast(err.message, "error");
    if (err.status === 409) refreshAll(); // someone else changed things: show the latest
  } finally {
    busy = false;
    if (btn) btn.disabled = false;
  }
}
