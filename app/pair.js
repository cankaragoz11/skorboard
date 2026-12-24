/* Connects a scoreboard to a crowd screen on another device, with no server in between.
   Used by index.html (the scoreboard) and ekran.html (the screen); loaded only when someone pairs.

   WebRTC needs one message each way before two browsers can talk. Here both messages are QR codes:
   the screen shows its offer, the scoreboard reads it with the camera and shows an answer, and the
   screen reads that with its own camera. No STUN or TURN server is used, so both devices must be on
   the same network, and nothing leaves it. */
(function (root) {
  "use strict";

  /* ---------- QR code: byte mode, error correction M, versions 1 to 15 ---------- */
  const EC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24];
  const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];
  const MAX_VERSION = 15;

  // Arithmetic in GF(256) with the polynomial QR uses (0x11d).
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  function errorCorrection(data, n) {
    let gen = [1];
    for (let i = 0; i < n; i++) {
      const next = new Array(gen.length + 1).fill(0);
      gen.forEach((g, j) => { next[j] ^= g; next[j + 1] ^= mul(g, EXP[i]); });
      gen = next;
    }
    const rest = new Array(n).fill(0);
    for (const b of data) {
      const f = b ^ rest.shift();
      rest.push(0);
      for (let j = 0; j < n; j++) rest[j] ^= mul(gen[j + 1], f);
    }
    return rest;
  }

  /** How many data and error correction bytes fit in a version. */
  function capacity(v) {
    let bits = (16 * v + 128) * v + 64;
    if (v >= 2) { const n = Math.floor(v / 7) + 2; bits -= (25 * n - 10) * n - 55; if (v >= 7) bits -= 36; }
    return bits >> 3;
  }
  const dataBytes = (v) => capacity(v) - EC_PER_BLOCK[v] * BLOCKS[v];

  function codewords(bytes, v) {
    const bits = [];
    const put = (value, n) => { for (let i = n - 1; i >= 0; i--) bits.push((value >> i) & 1); };
    put(4, 4);
    put(bytes.length, v < 10 ? 8 : 16);
    for (const b of bytes) put(b, 8);
    const room = dataBytes(v) * 8;
    put(0, Math.min(4, room - bits.length));
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    for (let pad = 0xec; data.length < room / 8; pad ^= 0xec ^ 0x11) data.push(pad);

    // Split into blocks (the last ones are a byte longer), then interleave.
    const n = BLOCKS[v], short = Math.floor(data.length / n), longFrom = n - (data.length % n);
    const blocks = [];
    for (let i = 0, at = 0; i < n; i++) { const len = short + (i >= longFrom ? 1 : 0); blocks.push(data.slice(at, at + len)); at += len; }
    const ec = blocks.map((b) => errorCorrection(b, EC_PER_BLOCK[v]));
    const out = [];
    for (let i = 0; i <= short; i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
    for (let i = 0; i < EC_PER_BLOCK[v]; i++) for (const e of ec) out.push(e[i]);
    return out;
  }

  const MASKS = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];

  /** A QR code for `text` as rows of 0 and 1. */
  function qr(text) {
    const bytes = new TextEncoder().encode(text);
    let v = 1;
    while (v <= MAX_VERSION && dataBytes(v) * 8 < 4 + (v < 10 ? 8 : 16) + bytes.length * 8) v++;
    if (v > MAX_VERSION) throw new Error("too long for a QR code");
    const size = v * 4 + 17;
    const m = Array.from({ length: size }, () => new Uint8Array(size));
    const fixed = Array.from({ length: size }, () => new Uint8Array(size));
    const set = (x, y, on) => { m[y][x] = on ? 1 : 0; fixed[y][x] = 1; };

    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && y >= 0 && x < size && y < size) set(x, y, d !== 2 && d !== 4);
      }
    }
    if (v >= 2) {
      const n = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
      const at = [6];
      for (let p = size - 7; at.length < n; p -= step) at.splice(1, 0, p);
      at.forEach((cx, i) => at.forEach((cy, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }));
    }
    if (v >= 7) {
      let rem = v;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
      const bits = (v << 12) | rem;
      for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3), on = (bits >> i) & 1; set(a, b, on); set(b, a, on); }
    }
    const format = (mask) => {
      let rem = mask; // error correction level M is 00
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
      const bits = ((mask << 10) | rem) ^ 0x5412, bit = (i) => (bits >> i) & 1;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
      set(8, size - 8, 1);
    };
    format(0);

    const words = codewords(bytes, v);
    let i = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let k = 0; k < size; k++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - k : k;
        if (!fixed[y][x] && i < words.length * 8) { m[y][x] = (words[i >> 3] >> (7 - (i & 7))) & 1; i++; }
      }
    }

    const flip = (mask) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[mask](x, y)) m[y][x] ^= 1; };
    let best = 0, low = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      flip(mask); format(mask);
      const p = penalty(m, size);
      if (p < low) { low = p; best = mask; }
      flip(mask);
    }
    flip(best); format(best);
    return m;
  }

  /** The standard's score for how hard a pattern is to read; the mask with the lowest one wins. */
  function penalty(m, size) {
    let p = 0, dark = 0;
    for (const get of [(a, b) => m[a][b], (a, b) => m[b][a]]) {
      for (let a = 0; a < size; a++) {
        let line = "";
        for (let b = 0; b < size; b++) line += get(a, b);
        for (const run of line.match(/0{5,}|1{5,}/g) || []) p += run.length - 2;
        for (let at = 0; at + 11 <= size; at++) { const s = line.substr(at, 11); if (s === "10111010000" || s === "00001011101") p += 40; }
      }
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      dark += m[y][x];
      if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
    }
    return p + Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10;
  }

  /** Draws `text` as a QR code, with the white border readers need, as sharp pixels CSS can scale. */
  function draw(canvas, text) {
    const m = qr(text), scale = 8, border = 4;
    canvas.width = canvas.height = (m.length + border * 2) * scale;
    const c = canvas.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = "#000";
    m.forEach((row, y) => row.forEach((on, x) => { if (on) c.fillRect((x + border) * scale, (y + border) * scale, scale, scale); }));
  }

  /* ---------- Camera ---------- */
  /** facing: "environment" (the back of a phone) or "user" (a laptop or tablet looking at you). */
  async function camera(facing) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("no-camera");
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } });
    } catch (e) {
      throw new Error(e && (e.name === "NotAllowedError" || e.name === "SecurityError") ? "camera-denied" : "no-camera");
    }
  }
  const stopCamera = (stream) => { if (stream) for (const t of stream.getTracks()) t.stop(); };

  let library = null;
  const base = document.currentScript ? document.currentScript.src : location.href;
  function loadReader() {
    return library || (library = new Promise((ok, bad) => {
      const s = document.createElement("script");
      s.src = new URL("vendor/jsqr.js", base).href;
      s.onload = () => ok(root.jsQR);
      s.onerror = () => { library = null; bad(new Error("no-reader")); };
      document.head.append(s);
    }));
  }
  /** The browser's own reader where there is one (Android, macOS), else jsQR. */
  async function reader() {
    try {
      if ("BarcodeDetector" in root && (await root.BarcodeDetector.getSupportedFormats()).includes("qr_code")) {
        const det = new root.BarcodeDetector({ formats: ["qr_code"] });
        return async (video) => (await det.detect(video)).map((c) => c.rawValue);
      }
    } catch (e) { /* use jsQR */ }
    const jsQR = await loadReader();
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d", { willReadFrequently: true });
    return async (video) => {
      const k = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * k); canvas.height = Math.round(video.videoHeight * k);
      c.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = c.getImageData(0, 0, canvas.width, canvas.height);
      const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
      return hit ? [hit.data] : [];
    };
  }
  /** Reads codes from the camera until onText returns true. Returns a function that stops it. */
  async function scan(video, stream, onText) {
    const read = await reader();
    video.muted = true; video.playsInline = true; video.srcObject = stream;
    await video.play().catch(() => {});
    let on = true;
    (async () => {
      while (on) {
        if (video.videoWidth && video.readyState >= 2) {
          try { for (const text of await read(video)) if (on && onText(text)) { on = false; return; } } catch (e) { /* this frame did not work */ }
        }
        await new Promise((ok) => setTimeout(ok, 120));
      }
    })();
    return () => { on = false; };
  }

  /* ---------- What goes in the codes ----------
     A full session description would need a huge code. Everything in it is fixed for a data channel except
     the ICE name and password, the certificate's fingerprint and the local addresses:
       SKB1~o~name~password~fingerprint (base64url)~address|port,address|port   (o = offer, a = answer) */
  const TAG = "SKB1", MAX_ADDRESSES = 4;
  const ADDRESS = /^(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f:]{2,39}|[0-9a-f-]{8,40}\.local)$/i;

  function pack(sdp, type) {
    const one = (re) => { const x = sdp.match(re); if (!x) throw new Error("unsupported"); return x[1]; };
    const hex = one(/^a=fingerprint:sha-256 ([0-9A-F:]+)/im).split(":");
    const print = btoa(String.fromCharCode(...hex.map((h) => parseInt(h, 16)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const all = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gim)]
      .filter(([, a]) => ADDRESS.test(a) && !/^(?:127\.|169\.254\.|::1$|fe80:)/i.test(a)).map(([, a, p]) => a + "|" + p);
    const short = all.filter((a) => !a.includes(":")); // IPv6 only when there is nothing else: it is long
    const list = [...new Set(short.length ? short : all)].slice(0, MAX_ADDRESSES);
    if (!list.length) throw new Error("no-network");
    return [TAG, type === "offer" ? "o" : "a", one(/^a=ice-ufrag:(\S+)/m), one(/^a=ice-pwd:(\S+)/m), print, list.join(",")].join("~");
  }

  /** Back to a session description. Every part is checked, because a camera reads whatever it is shown. */
  function unpack(text, type) {
    const [tag, kind, name, pwd, print, list, more] = String(text).split("~");
    if (tag !== TAG || kind !== (type === "offer" ? "o" : "a") || more !== undefined) return null;
    if (!/^[\w+/-]{4,256}$/.test(name) || !/^[\w+/-]{22,256}$/.test(pwd) || !/^[\w-]{43}$/.test(print) || !list) return null;
    const hex = [...atob(print.replace(/-/g, "+").replace(/_/g, "/"))].map((c) => c.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase()).join(":");
    const addresses = list.split(",").map((x) => x.split("|"));
    if (addresses.length > MAX_ADDRESSES || !addresses.every(([a, p, x]) => ADDRESS.test(a) && /^\d{1,5}$/.test(p) && +p < 65536 && x === undefined)) return null;
    return {
      type,
      sdp: ["v=0", "o=- 1 1 IN IP4 127.0.0.1", "s=-", "t=0 0", "a=group:BUNDLE 0",
        "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0", "a=ice-ufrag:" + name, "a=ice-pwd:" + pwd,
        "a=fingerprint:sha-256 " + hex, "a=setup:" + (type === "offer" ? "actpass" : "active"), "a=mid:0", "a=sctp-port:5000", "a=max-message-size:65536",
        ...addresses.map(([a, p], i) => `a=candidate:${i + 1} 1 udp ${2122260223 - i * 256} ${a} ${p} typ host`), ""].join("\r\n"),
    };
  }

  /* ---------- Connection ---------- */
  const connection = () => {
    if (!root.RTCPeerConnection) throw new Error("unsupported");
    return new RTCPeerConnection({ iceServers: [] });
  };
  /** Our own addresses, found by the browser; on a local network this takes well under a second. */
  const gathered = (pc) => new Promise((ok) => {
    if (pc.iceGatheringState === "complete") return ok();
    pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") ok(); });
    setTimeout(ok, 3000);
  });

  /** The screen's side. `accept(text)` takes the answer; it says whether the code was an answer. */
  async function offer() {
    const pc = connection(), channel = pc.createDataChannel("skorboard");
    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    let used = false;
    return {
      pc, channel, text: pack(pc.localDescription.sdp, "offer"),
      accept(text) {
        const d = !used && unpack(text, "answer");
        if (!d) return false;
        used = true;
        pc.setRemoteDescription(d).catch(() => pc.close());
        return true;
      },
    };
  }
  /** The scoreboard's side. Null when the code is not a Skorboard screen. */
  async function answer(text) {
    const d = unpack(text, "offer");
    if (!d) return null;
    const pc = connection();
    const channel = new Promise((ok) => { pc.addEventListener("datachannel", (e) => ok(e.channel)); });
    await pc.setRemoteDescription(d);
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    return { pc, channel, text: pack(pc.localDescription.sdp, "answer") };
  }

  root.Pair = { qr, draw, camera, stopCamera, scan, offer, answer, pack, unpack };
})(window);
