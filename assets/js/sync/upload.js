// Uploading files and whole folders, big files in pieces.

/** Walk dropped files and folders. Returns [{ file, rel }] with rel = path inside the drop, e.g. "proj/src/a.js". */
export async function collectEntries(entries) {
  const out = [];
  const readAll = (reader) => new Promise((resolve, reject) => {
    const all = [];
    const next = () => reader.readEntries((batch) => { if (!batch.length) resolve(all); else { all.push(...batch); next(); } }, reject);
    next();
  });
  async function walk(entry, prefix) {
    if (entry.isFile) {
      const file = await new Promise((res, rej) => entry.file(res, rej));
      out.push({ file, rel: prefix + entry.name });
    } else if (entry.isDirectory) {
      const kids = await readAll(entry.createReader());
      for (const k of kids) await walk(k, `${prefix}${entry.name}/`);
    }
  }
  for (const e of entries) await walk(e, '');
  return out;
}

// Files bigger than this go up in pieces (Cloudflare takes at most 100 MB per request).
const PIECE = 90 * 1024 * 1024;

export async function uploadFile(file, shareId, dirPath, onProgress) {
  const base = `/api/files/upload?share=${encodeURIComponent(shareId)}&path=${encodeURIComponent(dirPath)}&name=${encodeURIComponent(file.name)}&mkdirs=1`;
  if (file.size <= PIECE) return sendPiece(base, file, (p) => onProgress(Math.round(p * 100)));
  const parts = Math.ceil(file.size / PIECE);
  const uid = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  let last = null;
  for (let i = 0; i < parts; i++) {
    const start = i * PIECE, blob = file.slice(start, Math.min(file.size, start + PIECE));
    const url = `${base}&uid=${uid}&part=${i}&parts=${parts}&total=${file.size}&offset=${start}`;
    // A piece that fails on a bad connection is tried again a few times before giving up.
    for (let attempt = 1; ; attempt++) {
      try { last = await sendPiece(url, blob, (p) => onProgress(Math.round(((start + p * blob.size) / file.size) * 100))); break; }
      catch (e) { if (attempt >= 4 || (e.status && e.status < 500 && e.status !== 408)) throw e; await new Promise(r => setTimeout(r, 2000 * attempt)); }
    }
  }
  return last;
}

/** One request; progress is 0..1 of this request. */
function sendPiece(url, body, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', url);
    x.setRequestHeader('X-Forge', '1');
    x.setRequestHeader('Content-Type', 'application/octet-stream');
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onload = () => {
      let j = {};
      try { j = JSON.parse(x.responseText); } catch {}
      if (x.status >= 200 && x.status < 300) resolve(j);
      else reject(Object.assign(new Error(j.error || `Upload failed (${x.status})`), { status: x.status }));
    };
    x.onerror = () => reject(new Error('Upload failed (connection lost)'));
    x.send(body);
  });
}
