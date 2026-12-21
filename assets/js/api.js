// Talks to the website server, which forwards to the Forge bot.

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function request(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    signal: options.timeout ? AbortSignal.timeout(options.timeout) : undefined,
    ...options,
    headers: { 'Content-Type': 'application/json', 'X-Forge': '1', ...(options.headers || {}) }
  });
  let json = {};
  try { json = await res.json(); } catch {}
  if (!res.ok) throw new ApiError(res.status, json.error || `Request failed (${res.status})`);
  return json;
}

export async function getSession() {
  try {
    return (await request('/api/session')).user;
  } catch (err) {
    if (err.status === 401) return null;
    throw err;
  }
}

/** Signs out of this account (another account remembered on this browser takes over, if any), or of all of them.
 *  Returns the name of the account now in use, or null when signed out. */
export async function logout(all = false) {
  const r = await request('/auth/logout', { method: 'POST', body: JSON.stringify({ all }) });
  return r.switched || null;
}

/** Call a bot action. guildId is added automatically when a server is open. */
export async function bot(action, body = {}) {
  const payload = { ...body };
  if (state.guildId && payload.guildId === undefined) payload.guildId = state.guildId;
  const json = await request(`/api/bot/${action}`, { method: 'POST', body: JSON.stringify(payload) });
  return json.data;
}

/** The website itself (Owner panel only): 'info', 'restart', 'bots', 'start' or 'stop' ({ bot }). */
export async function site(action, body = {}) {
  const json = await request(`/api/site/${action}`, { method: 'POST', body: JSON.stringify(body) });
  return json.data;
}

/** Call a Forge AI action (the separate AI bot). guildId is added when a Forge AI server is open. */
export async function aiBot(action, body = {}) {
  const payload = { ...body };
  if (state.aiGuildId && payload.guildId === undefined) payload.guildId = state.aiGuildId;
  const json = await request(`/api/ai/${action}`, { method: 'POST', body: JSON.stringify(payload) });
  return json.data;
}

/** Call a Forge Games action (the economy and games bot). guildId is added when a Forge Games server is open. */
export async function gamesBot(action, body = {}) {
  const payload = { ...body };
  if (state.gamesGuildId && payload.guildId === undefined) payload.guildId = state.gamesGuildId;
  const json = await request(`/api/games/${action}`, { method: 'POST', body: JSON.stringify(payload) });
  return json.data;
}

// Shared app state (current user, server, and that server's channels/roles).
export const state = {
  gamesGuildId: null, // open Forge Games server
  gamesBot: null,     // Forge Games bot.info
  user: null,
  guildId: null,
  meta: null,      // guild.meta result for the open server (Forge, or Forge AI while in that section: the pickers read it)
  bot: null,       // bot.info
  aiGuildId: null, // open Forge AI server
  aiBot: null      // Forge AI bot.info
};

export async function loadMeta(force = false) {
  if (!force && state.meta && state.meta.guild.id === state.guildId) return state.meta;
  state.meta = await bot('guild.meta');
  return state.meta;
}

/** Forge File Sharing (visitors use a passcode, no Discord login). */
export async function filesApi(action, body = {}) {
  return (await timed(`/api/files/${action}`, body)).data;
}
/** File sharing settings: only the owner (checked on the server through the Forge bot). */
export async function filesAdmin(action, body = {}) {
  return (await timed(`/api/filesadmin/${action}`, body)).data;
}

// File sharing calls give up after 30 s with a clear message instead of spinning forever.
async function timed(url, body) {
  try { return await request(url, { method: 'POST', body: JSON.stringify(body), timeout: 30000 }); }
  catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') throw new ApiError(504, 'The website did not answer in 30 seconds. Check that it is running, then reload.');
    throw err;
  }
}
