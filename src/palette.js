// Every color the game draws with. The look: real buildings at night (vinyl, carpet,
// marble, steel, walnut) with rich but grounded accents for lights, screens and alerts.
// tests/palette.test.js keeps it that way: no candy or neon, lit floors, readable text.

export const ART = {
  office: {
    floor: "#cdb995", check: "#c1ad89", alt: "#3b716a", altDot: "#4a8078",
    wall: "#4a6a8a", wallHi: "#5e7fa0", wallLine: "#3a5470", wallTop: "#213248", trim: "#b38b4f",
    wood: "#8a5a3a", woodTop: "#a8734b", outline: "#1c1a20", metal: "#7f8c99", metalDark: "#5e6a77",
    glass: "#a3c6cf", screen: "#6cc9d6", accent: "#e0a43a", accent2: "#bf4a40",
    plant: "#4e8a4a", plantDark: "#356338", pot: "#a5583c", flower: "#d9a441",
    exit: "#c5cad0", exitDark: "#7d8691", art: "#e3ddd0", machine: "#c79a3e", rack: "#2b333e",
  },
  lab: {
    floor: "#c2d3cf", check: "#b5c7c3", alt: "#344457", altDot: "#42536a",
    wall: "#3c7a76", wallHi: "#4d8f8a", wallLine: "#2e5f5c", wallTop: "#1b3a3a", trim: "#d29a3a",
    wood: "#9aa6ad", woodTop: "#cfd6d9", outline: "#151b1f", metal: "#8894a3", metalDark: "#5d6876",
    glass: "#a2d2cc", screen: "#5ccbb0", accent: "#e0973a", accent2: "#c74d4a",
    plant: "#4e8a4a", plantDark: "#356338", pot: "#7f8b97", flower: "#b88aa8",
    exit: "#cfe0dc", exitDark: "#6f9b92", art: "#dde2e4", machine: "#d29a3a", rack: "#222a31",
  },
  museum: {
    floor: "#d8c9a8", check: "#cbbb98", alt: "#2d466a", altDot: "#8f7a48",
    wall: "#6b3a42", wallHi: "#7d4c54", wallLine: "#53303a", wallTop: "#2a171d", trim: "#b8923f",
    wood: "#6e4630", woodTop: "#8d5c3d", outline: "#1d1510", metal: "#b8923f", metalDark: "#8a6b2c",
    glass: "#a8c9cc", screen: "#b5d2d4", accent: "#4a7fc0", accent2: "#c9a24a",
    plant: "#4e8a4a", plantDark: "#356338", pot: "#9a5a36", flower: "#c45a6a",
    exit: "#d0c4ab", exitDark: "#9a8c72", art: "#e5e1d8", machine: "#b8923f", rack: "#2b333e",
  },
};

// Fixed details shared by every building (lights, glass, steel, gems).
export const FIX = {
  exitLight: "#5fae6a", exitBlink: "#8fd09a", ledA: "#5fae6a", ledB: "#e0a43a", ledOff: "#151a20",
  safe: "#7a8591", safeHi: "#b7c0c8", water: "#7fa8c4", waterHi: "#cfe0ea", cooler: "#e4e6e8",
  base: "#5c636b", glint: "#f4f1ea", gem: "#4a7fc0", gemHi: "#a9c4e6", caseGem2: "#7a5888", caseGem3: "#4e8a4a",
  bubble: "#cfe0ea", shine: "rgba(255,255,255,0.16)", shadow: "rgba(10,12,18,0.32)",
};

export const UI = {
  ink: "#16181e", panel: "#232a36", panelHi: "#2f3848",
  paper: "#ebe4d6", paperLine: "#d4cab6", text: "#f2eee6",
  muted: "#5f646e", faint: "#a59e90", heading: "#3f4f6b",
  okText: "#28663c", badText: "#a8352f",
  red: "#bf4a40", rust: "#b45a3a", amber: "#dca03c", green: "#55985e", teal: "#3e8a84",
  blue: "#4d84b6", orange: "#cc7a3a", plum: "#7a5888", slate: "#5c677b",
  // "FAKE" in paper white, "ID" stamped in red.
  logo: ["#f2eee6", "#f2eee6", "#f2eee6", "#f2eee6", null, "#bf4a40", "#bf4a40"],
};

export const LOOT = { PLANS: "#d9c58f", CHIP: "#5cb89a", GEM: "#5a8fd6" };
