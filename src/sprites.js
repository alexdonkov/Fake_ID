// All art is drawn in code: tiles, people, portraits and icons.
// World units are pixels at 1x; the game scales the canvas up.

export const ART = {
  office: {
    floor: "#ffe3b3", check: "#ffd08a", alt: "#3ec9b6", altDot: "#2aa596",
    wall: "#7b5cff", wallHi: "#a68bff", wallLine: "#5a3fd6", wallTop: "#4b2fb0", trim: "#ffd93d",
    wood: "#ff9f43", woodTop: "#ffc078", outline: "#2d1b4e", metal: "#ff6b9d", metalDark: "#d94a7b",
    glass: "#bff6ff", screen: "#5ef2ff", accent: "#ffd93d", accent2: "#ff4757",
    plant: "#2ed573", plantDark: "#1e9e57", pot: "#ff6348", flower: "#ffd93d",
    exit: "#dfe6f0", exitDark: "#8fa0bd", art: "#f1f2f6", machine: "#feca57", rack: "#2d3561",
  },
  lab: {
    floor: "#e3fff6", check: "#c4f5e6", alt: "#2d3561", altDot: "#4a5899",
    wall: "#00b8a9", wallHi: "#5ce1d4", wallLine: "#008f84", wallTop: "#006d65", trim: "#ff6bcb",
    wood: "#c8d6e5", woodTop: "#ffffff", outline: "#13293d", metal: "#a29bfe", metalDark: "#6c5ce7",
    glass: "#c7ecee", screen: "#48dbfb", accent: "#ff6bcb", accent2: "#feca57",
    plant: "#2ed573", plantDark: "#1e9e57", pot: "#a29bfe", flower: "#ff6bcb",
    exit: "#dff9fb", exitDark: "#7ed6df", art: "#f1f2f6", machine: "#feca57", rack: "#30336b",
  },
  museum: {
    floor: "#fff4e0", check: "#f5e1c0", alt: "#e84855", altDot: "#ffd166",
    wall: "#2b6cb0", wallHi: "#5a9be0", wallLine: "#1e4e8c", wallTop: "#173d6e", trim: "#ffd166",
    wood: "#c97b3c", woodTop: "#e8a15f", outline: "#2b1a12", metal: "#ffd166", metalDark: "#d9a53a",
    glass: "#bde9ff", screen: "#a8e6ff", accent: "#ffd166", accent2: "#e84855",
    plant: "#2ed573", plantDark: "#1e9e57", pot: "#e07a3f", flower: "#ff6b9d",
    exit: "#f3dfc1", exitDark: "#b08d5a", art: "#f7f7fb", machine: "#feca57", rack: "#2d3561",
  },
};

const rect = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

function baseFloor(rows, x, y) {
  let commas = 0, dots = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ch = rows[y + dy]?.[x + dx];
    if (ch === ",") commas++; else if (ch === "." || ch === "E") dots++;
  }
  return commas > dots ? "," : ".";
}

function floorTile(c, ch, px, py, A, x, y) {
  if (ch === ",") {
    rect(c, A.alt, px, py, 16, 16);
    c.fillStyle = A.altDot;
    for (let i = 0; i < 4; i++) c.fillRect(px + 2 + (i % 2) * 8 + ((y % 2) * 4), py + 3 + Math.floor(i / 2) * 8, 2, 2);
  } else {
    rect(c, (x + y) % 2 ? A.check : A.floor, px, py, 16, 16);
    c.fillStyle = "rgba(255,255,255,0.35)";
    c.fillRect(px + 2, py + 2, 3, 1);
  }
}

export function drawTile(c, rows, x, y, A, theme) {
  const ch = rows[y][x];
  const px = x * 16, py = y * 16;
  if (ch === "#") {
    const below = rows[y + 1]?.[x];
    if (below !== undefined && below !== "#") {
      rect(c, A.wall, px, py, 16, 16);
      rect(c, A.wallTop, px, py, 16, 3);
      rect(c, A.trim, px, py + 3, 16, 1);
      c.fillStyle = A.wallHi;
      for (let i = 0; i < 16; i += 4) c.fillRect(px + i + ((y % 2) * 2), py + 5, 2, 8);
      rect(c, A.wallLine, px, py + 13, 16, 3);
    } else {
      rect(c, A.wallTop, px, py, 16, 16);
      c.fillStyle = A.wallLine;
      c.fillRect(px + ((x * 7) % 11), py + ((y * 5) % 13), 2, 2);
      const l = rows[y]?.[x - 1], r = rows[y]?.[x + 1];
      if (l !== undefined && l !== "#") rect(c, A.wallHi, px, py, 2, 16);
      if (r !== undefined && r !== "#") rect(c, A.wallHi, px + 14, py, 2, 16);
    }
    return;
  }
  if (ch === "." || ch === ",") { floorTile(c, ch, px, py, A, x, y); return; }
  floorTile(c, baseFloor(rows, x, y), px, py, A, x, y);
  const o = A.outline;
  switch (ch) {
    case "E": {
      rect(c, A.exitDark, px, py, 16, 16);
      rect(c, A.exit, px + 1, py + 2, 14, 14);
      rect(c, A.exitDark, px + 7, py + 2, 2, 14);
      rect(c, "#2ed573", px + 5, py + 4, 6, 2);
      break;
    }
    case "D": {
      rect(c, o, px, py + 4, 16, 11);
      rect(c, A.woodTop, px + 1, py + 5, 14, 5);
      rect(c, A.wood, px + 1, py + 10, 14, 4);
      rect(c, o, px + 4, py, 8, 7);
      rect(c, A.screen, px + 5, py + 1, 6, 4);
      rect(c, "#ffffff", px + 6, py + 2, 2, 1);
      rect(c, A.accent2, px + 12, py + 6, 2, 3);
      break;
    }
    case "P": {
      rect(c, o, px + 4, py + 10, 8, 6);
      rect(c, A.pot, px + 5, py + 11, 6, 4);
      rect(c, o, px + 2, py + 1, 12, 10);
      rect(c, A.plant, px + 3, py + 2, 10, 8);
      rect(c, A.plantDark, px + 4, py + 6, 3, 3);
      rect(c, A.plantDark, px + 9, py + 4, 3, 3);
      rect(c, A.flower, px + 6, py + 3, 2, 2);
      rect(c, A.flower, px + 10, py + 7, 2, 2);
      break;
    }
    case "F": {
      rect(c, o, px + 1, py, 14, 16);
      rect(c, A.metal, px + 2, py + 1, 12, 14);
      rect(c, A.metalDark, px + 2, py + 7, 12, 1);
      rect(c, A.metalDark, px + 2, py + 11, 12, 1);
      rect(c, A.accent, px + 6, py + 4, 4, 1);
      rect(c, A.accent, px + 6, py + 9, 4, 1);
      rect(c, A.accent, px + 6, py + 13, 4, 1);
      break;
    }
    case "S": {
      if (theme === "museum") {
        rect(c, o, px + 3, py + 8, 10, 8);
        rect(c, A.art, px + 4, py + 9, 8, 6);
        rect(c, o, px + 4, py + 1, 8, 8);
        rect(c, "#3a86ff", px + 5, py + 2, 6, 6);
        rect(c, "#8ec5ff", px + 6, py + 3, 2, 2);
      } else {
        rect(c, o, px, py + 1, 16, 15);
        rect(c, theme === "lab" ? "#636e72" : "#8395a7", px + 1, py + 2, 14, 13);
        rect(c, theme === "lab" ? "#b2bec3" : "#c8d6e5", px + 2, py + 3, 12, 2);
        rect(c, o, px + 5, py + 6, 6, 6);
        rect(c, A.accent, px + 6, py + 7, 4, 4);
        rect(c, o, px + 7, py + 8, 2, 2);
      }
      break;
    }
    case "W": {
      rect(c, o, px + 4, py, 8, 16);
      rect(c, "#74b9ff", px + 5, py + 1, 6, 7);
      rect(c, "#dff3ff", px + 6, py + 2, 2, 3);
      rect(c, "#f5f6fa", px + 5, py + 8, 6, 7);
      rect(c, A.accent2, px + 6, py + 10, 2, 1);
      break;
    }
    case "T": {
      rect(c, o, px, py + 3, 16, 11);
      rect(c, A.woodTop, px + 1, py + 4, 14, 6);
      rect(c, A.wood, px + 1, py + 10, 14, 3);
      if (theme === "lab") {
        rect(c, A.accent, px + 3, py + 5, 2, 3);
        rect(c, "#48dbfb", px + 7, py + 5, 2, 3);
        rect(c, A.accent2, px + 11, py + 5, 2, 3);
      } else {
        rect(c, "#ffffff", px + 4, py + 5, 3, 2);
        rect(c, A.accent2, px + 10, py + 6, 2, 2);
      }
      break;
    }
    case "R": {
      rect(c, o, px + 1, py, 14, 16);
      rect(c, A.rack, px + 2, py + 1, 12, 14);
      for (let i = 0; i < 4; i++) rect(c, "#1e1e3f", px + 3, py + 2 + i * 3, 10, 2);
      break;
    }
    case "M": {
      rect(c, o, px + 2, py + 10, 12, 6);
      rect(c, "#636e72", px + 3, py + 11, 10, 4);
      rect(c, o, px + 6, py + 2, 4, 10);
      rect(c, A.machine, px + 7, py + 3, 2, 8);
      rect(c, o, px + 5, py, 8, 4);
      rect(c, A.machine, px + 6, py + 1, 6, 2);
      rect(c, A.accent2, px + 11, py + 1, 2, 2);
      break;
    }
    case "A": {
      rect(c, o, px + 2, py + 11, 12, 5);
      rect(c, A.woodTop, px + 3, py + 12, 10, 3);
      if (theme === "museum" && (y % 8 === 1 || y % 8 === 6)) {
        rect(c, o, px + 1, py, 14, 11);
        rect(c, A.metal, px + 2, py + 1, 12, 9);
        rect(c, "#74b9ff", px + 3, py + 2, 10, 7);
        rect(c, "#2ed573", px + 3, py + 6, 10, 3);
        rect(c, "#ffd93d", px + 9, py + 3, 2, 2);
      } else {
        rect(c, o, px + 5, py + 1, 6, 11);
        rect(c, A.art, px + 6, py + 2, 4, 9);
        rect(c, o, px + 4, py + 4, 8, 3);
        rect(c, A.art, px + 5, py + 5, 6, 1);
        rect(c, "#dfe4ea", px + 8, py + 3, 2, 8);
      }
      break;
    }
    case "C": {
      rect(c, o, px + 1, py + 2, 14, 14);
      rect(c, A.woodTop, px + 2, py + 11, 12, 4);
      rect(c, A.glass, px + 2, py + 3, 12, 8);
      rect(c, "#ffffff", px + 3, py + 4, 2, 4);
      rect(c, [A.accent2, "#a29bfe", "#2ed573"][(x + y) % 3], px + 7, py + 6, 4, 4);
      break;
    }
    case "B": {
      rect(c, o, px, py + 6, 16, 8);
      rect(c, A.woodTop, px + 1, py + 7, 14, 3);
      rect(c, A.wood, px + 1, py + 10, 14, 2);
      rect(c, o, px + 2, py + 12, 2, 4);
      rect(c, o, px + 12, py + 12, 2, 4);
      break;
    }
    default:
      rect(c, "#ff00ff", px + 4, py + 4, 8, 8);
  }
}

export function renderMap(rows, theme) {
  const A = ART[theme] || ART.office;
  const cv = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(rows[0].length * 16, rows.length * 16) : Object.assign(document.createElement("canvas"), { width: rows[0].length * 16, height: rows.length * 16 });
  const c = cv.getContext("2d");
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[0].length; x++) drawTile(c, rows, x, y, A, theme);
  return cv;
}

// Animated bits on top of the cached map: blinking LEDs, glowing screens, exit lights.
export function drawTileFx(c, rows, x0, y0, x1, y1, A, theme, t, ox, oy) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const ch = rows[y]?.[x];
    const px = x * 16 - ox, py = y * 16 - oy;
    if (ch === "R") {
      for (let i = 0; i < 4; i++) {
        const on = Math.sin(t * (3 + i) + x * 1.7 + y * 2.3 + i) > 0;
        rect(c, on ? (i % 2 ? "#ff6bcb" : "#48dbfb") : "#1e1e3f", px + 4 + (i % 2) * 6, py + 2 + i * 3, 2, 2);
      }
    } else if (ch === "E") {
      if (Math.floor(t * 2) % 2) rect(c, "#7bed9f", px + 5, py + 4, 6, 2);
    } else if (ch === "D") {
      if (Math.sin(t * 2 + x + y) > 0.6) rect(c, "#ffffff", px + 5, py + 3, 6, 1);
    } else if (ch === "S" && theme === "museum") {
      const k = (t * 1.5 + x) % 3;
      if (k < 0.4) { rect(c, "#ffffff", px + 10, py + 1, 1, 3); rect(c, "#ffffff", px + 9, py + 2, 3, 1); }
    } else if (ch === "W") {
      const b = (t * 6 + x * 3) % 6;
      rect(c, "#dff3ff", px + 8, py + 7 - b, 1, 1);
    }
  }
}

// ---- People ----
// look: color keys k s h H c C w p f r b, head: fedora | cap | beanie | hair | guard
export function drawPerson(c, x, y, look, head, dir, frame, opts = {}) {
  const k = look.k || "#1b1033";
  const step = frame % 2 === 1 ? 1 : 0;
  const bob = frame % 2 === 1 ? -1 : 0;
  c.fillStyle = "rgba(20,10,40,0.28)";
  c.fillRect(x + 3, y + 14, 10, 2);
  // legs
  const lUp = frame === 1 ? 1 : 0, rUp = frame === 3 ? 1 : 0;
  rect(c, k, x + 4, y + 11 - lUp, 4, 5);
  rect(c, k, x + 8, y + 11 - rUp, 4, 5);
  rect(c, look.p, x + 5, y + 11 - lUp, 2, 3);
  rect(c, look.p, x + 9, y + 11 - rUp, 2, 3);
  rect(c, look.f, x + 5, y + 14 - lUp, 2, 1);
  rect(c, look.f, x + 9, y + 14 - rUp, 2, 1);
  // body
  const by = y + 7 + bob;
  rect(c, k, x + 3, by, 10, 6);
  rect(c, look.c, x + 4, by + 1, 8, 4);
  rect(c, look.C, x + 4, by + 4, 8, 1);
  if (dir !== "up") {
    rect(c, look.w, x + 7, by + 1, 2, 2);
    if (opts.badge) rect(c, look.b, x + 9, by + 2, 2, 1);
  }
  // arms
  const swing = step && dir !== "up" && dir !== "down" ? 1 : 0;
  rect(c, k, x + 2, by + 1 + swing, 2, 4);
  rect(c, k, x + 12, by + 1 - swing, 2, 4);
  rect(c, look.s, x + 2, by + 4 + swing, 2, 1);
  rect(c, look.s, x + 12, by + 4 - swing, 2, 1);
  if (opts.carry) {
    rect(c, k, x + 10, by + 2, 6, 5);
    rect(c, opts.carry, x + 11, by + 3, 4, 3);
  }
  // head
  const hy = y + 1 + bob;
  rect(c, k, x + 3, hy, 10, 8);
  rect(c, look.s, x + 4, hy + 1, 8, 6);
  if (dir === "down") {
    rect(c, k, x + 5, hy + 4, 2, 2);
    rect(c, k, x + 9, hy + 4, 2, 2);
    rect(c, "#ffffff", x + 5, hy + 4, 1, 1);
    rect(c, "#ffffff", x + 9, hy + 4, 1, 1);
    rect(c, "rgba(255,120,140,0.55)", x + 4, hy + 6, 1, 1);
    rect(c, "rgba(255,120,140,0.55)", x + 11, hy + 6, 1, 1);
    if (opts.glasses) { rect(c, "#dfe6e9", x + 4, hy + 3, 8, 1); }
    if (opts.mustache) rect(c, look.r || k, x + 6, hy + 6, 4, 1);
  } else if (dir === "left" || dir === "right") {
    const fx = dir === "right" ? 1 : -1;
    const ex = dir === "right" ? x + 9 : x + 5;
    rect(c, k, ex, hy + 4, 2, 2);
    rect(c, "#ffffff", ex + (fx > 0 ? 1 : 0), hy + 4, 1, 1);
    rect(c, look.s, dir === "right" ? x + 12 : x + 3, hy + 4, 1, 2);
    if (opts.glasses) rect(c, "#dfe6e9", dir === "right" ? x + 8 : x + 4, hy + 3, 4, 1);
    if (opts.mustache) rect(c, look.r || k, dir === "right" ? x + 10 : x + 4, hy + 6, 2, 1);
  } else {
    rect(c, look.r || look.h, x + 4, hy + 2, 8, 5);
  }
  // headwear
  const H = look.h, HD = look.H;
  if (head === "fedora") {
    rect(c, k, x + 1, hy + 1, 14, 3);
    rect(c, H, x + 2, hy + 2, 12, 1);
    rect(c, k, x + 4, hy - 3, 8, 5);
    rect(c, H, x + 5, hy - 2, 6, 3);
    rect(c, HD, x + 5, hy, 6, 1);
  } else if (head === "cap" || head === "guard") {
    rect(c, k, x + 3, hy - 2, 10, 5);
    rect(c, H, x + 4, hy - 1, 8, 3);
    if (dir === "down") { rect(c, k, x + 3, hy + 2, 10, 2); rect(c, HD, x + 4, hy + 2, 8, 1); }
    else if (dir === "right") { rect(c, k, x + 10, hy + 1, 5, 2); rect(c, HD, x + 11, hy + 1, 3, 1); }
    else if (dir === "left") { rect(c, k, x + 1, hy + 1, 5, 2); rect(c, HD, x + 2, hy + 1, 3, 1); }
    if (head === "guard" && dir !== "up") rect(c, look.b, x + 7, hy, 2, 1);
  } else if (head === "beanie") {
    rect(c, k, x + 3, hy - 3, 10, 6);
    rect(c, H, x + 4, hy - 2, 8, 4);
    rect(c, HD, x + 4, hy + 1, 8, 1);
    rect(c, k, x + 6, hy - 5, 4, 3);
    rect(c, look.b, x + 7, hy - 4, 2, 1);
  } else if (head === "hair") {
    rect(c, k, x + 3, hy - 1, 10, 4);
    rect(c, look.r || H, x + 4, hy, 8, 2);
    if (dir === "down") rect(c, look.r || H, x + 4, hy + 2, 3, 1);
  }
}

// ---- Big portraits for the interrogation desk (drawn on a 24 x 24 grid, scaled by u) ----
export function drawPortrait(c, x, y, u, who, look, mood, t) {
  const R = (col, gx, gy, w, h) => { c.fillStyle = col; c.fillRect(x + gx * u, y + gy * u, w * u, h * u); };
  const k = "#1b1033";
  // shoulders
  R(k, 2, 18, 20, 6); R(look.c, 3, 19, 18, 5); R(look.C, 3, 22, 18, 2);
  R(look.w, 10, 19, 4, 3); R(look.b, 15, 20, 2, 2);
  // neck + head
  R(k, 9, 15, 6, 4); R(look.s, 10, 15, 4, 4);
  R(k, 5, 4, 14, 13); R(look.s, 6, 5, 12, 11);
  R("rgba(255,120,140,0.5)", 6, 12, 2, 1); R("rgba(255,120,140,0.5)", 16, 12, 2, 1);
  // ears
  R(k, 4, 9, 2, 3); R(look.s, 4, 10, 1, 1); R(k, 18, 9, 2, 3); R(look.s, 19, 10, 1, 1);
  // eyes
  const blink = Math.sin(t * 1.3) > 0.97;
  const eyeY = 9;
  if (blink) { R(k, 8, eyeY + 1, 3, 1); R(k, 13, eyeY + 1, 3, 1); }
  else {
    R("#ffffff", 8, eyeY, 3, 2); R("#ffffff", 13, eyeY, 3, 2);
    const look2 = mood === "think" ? 1 : 0;
    R(k, 9 + look2, eyeY, 1, 2); R(k, 14 + look2, eyeY, 1, 2);
  }
  // brows by mood
  const browCol = look.r || k;
  if (mood === "mad") { R(browCol, 8, 7, 1, 1); R(browCol, 9, 8, 2, 1); R(browCol, 13, 8, 2, 1); R(browCol, 15, 7, 1, 1); }
  else if (mood === "ok") { R(browCol, 8, 7, 3, 1); R(browCol, 13, 7, 3, 1); }
  else if (mood === "think") { R(browCol, 8, 7, 3, 1); R(browCol, 13, 6, 3, 1); }
  else { R(browCol, 8, 8, 3, 1); R(browCol, 13, 8, 3, 1); }
  // mouth
  if (mood === "ok") { R(k, 9, 13, 6, 1); R(k, 8, 12, 1, 1); R(k, 15, 12, 1, 1); }
  else if (mood === "mad") { R(k, 9, 13, 6, 2); R("#ff6b81", 10, 14, 4, 1); }
  else if (mood === "think") { R(k, 11, 13, 3, 1); }
  else { R(k, 9, 13, 6, 1); }
  // character details
  if (who === "boris") { R("#5d4037", 8, 12, 8, 1); R("#5d4037", 7, 13, 2, 1); R("#5d4037", 15, 13, 2, 1); }
  if (who === "penn") { R("#dfe6e9", 7, 8, 5, 4); R("#dfe6e9", 12, 8, 5, 4); R(look.s, 8, 9, 3, 2); R(look.s, 13, 9, 3, 2); R(k, 9, 9, 1, 2); R(k, 14, 9, 1, 2); R("#dfe6e9", 11, 9, 2, 1); }
  if (who === "dee") {
    const sip = Math.sin(t * 0.8) > 0.8 ? -2 : 0;
    R(k, 18, 15 + sip, 5, 6); R("#ffffff", 19, 16 + sip, 3, 4); R("#e17055", 19, 17 + sip, 3, 1);
    R("rgba(255,255,255,0.7)", 20, 13 + sip + Math.round(Math.sin(t * 3)), 1, 2);
  }
  if (who === "kit" && mood !== "ok") R("#74b9ff", 17, 6 + (Math.floor(t * 2) % 2), 1, 2);
  // cap
  R(k, 4, 1, 16, 5); R(look.h, 5, 2, 14, 3); R(k, 3, 5, 18, 2); R(look.H, 4, 5, 16, 1); R(look.b, 11, 2, 2, 2);
}

// Small icons for the HUD and the setup screen
export function drawIcon(c, name, x, y, col = "#ffffff") {
  const R = (cc, gx, gy, w, h) => { c.fillStyle = cc; c.fillRect(x + gx, y + gy, w, h); };
  const k = "#1b1033";
  if (name === "heart") { R(k, 0, 1, 7, 4); R(k, 1, 0, 2, 6); R(k, 4, 0, 2, 6); R(k, 2, 5, 3, 2); R(col, 1, 1, 2, 3); R(col, 4, 1, 2, 3); R(col, 2, 2, 3, 3); R(col, 3, 5, 1, 1); R("#ffffff", 1, 1, 1, 1); }
  else if (name === "star") { R(col, 3, 0, 1, 7); R(col, 0, 2, 7, 2); R(col, 1, 4, 5, 1); R(col, 1, 5, 2, 2); R(col, 4, 5, 2, 2); }
  else if (name === "check") { R(col, 0, 3, 2, 2); R(col, 2, 5, 2, 2); R(col, 4, 3, 2, 2); R(col, 6, 1, 2, 2); }
  else if (name === "bug") { R(k, 1, 1, 6, 6); R(col, 2, 2, 4, 4); R(k, 0, 3, 8, 1); R(k, 3, 0, 2, 1); }
  else if (name === "cam") { R(k, 0, 1, 8, 6); R(col, 1, 2, 6, 4); R(k, 3, 3, 2, 2); R(k, 2, 0, 3, 1); }
  else if (name === "safe") { R(k, 0, 0, 8, 8); R(col, 1, 1, 6, 6); R(k, 3, 3, 2, 2); }
  else if (name === "clock") { R(k, 1, 0, 6, 8); R(k, 0, 1, 8, 6); R(col, 1, 1, 6, 6); R(k, 4, 2, 1, 3); R(k, 4, 4, 2, 1); }
  else if (name === "lock") { R(k, 1, 0, 6, 4); R(col, 2, 1, 4, 3); R(k, 0, 3, 8, 5); R(col, 1, 4, 6, 3); R(k, 3, 5, 2, 1); }
}
