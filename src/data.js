// Fake ID: game content. Maps, missions, outfits, guards and difficulty settings.
// Pure data, shared by the browser game, the Claude judge API and the tests.

export const TILE = 16;
export const SCREEN_W = 160, SCREEN_H = 128;   // one screen = 10 x 8 tiles
export const MAP_W = 20, MAP_H = 16;           // every map is 2 x 2 screens

// Tiles: # wall  . floor  , carpet/alt floor  E exit
// D desk  P plant  F cabinet  S vault/safe  W water cooler  T table/bench-top
// R server rack  M machine  A artwork/statue  C display case  B bench
const SOLID = "#DPFSWTRMACB";
export const isSolid = ch => SOLID.includes(ch);

export const DIFFICULTIES = {
  easy:   { id: "easy",   name: "EASY",   guardSpeed: 1.5, range: 50, half: 0.5, susRate: 2,   excuseSeconds: 20, chances: 3, levelSeconds: 300, calm: 10, noise: 40 },
  medium: { id: "medium", name: "MEDIUM", guardSpeed: 2,   range: 60, half: 0.6, susRate: 3,   excuseSeconds: 15, chances: 2, levelSeconds: 240, calm: 8,  noise: 56 },
  hard:   { id: "hard",   name: "HARD",   guardSpeed: 2.6, range: 72, half: 0.7, susRate: 4.5, excuseSeconds: 10, chances: 1, levelSeconds: 180, calm: 5,  noise: 72 },
};
export const DIFFICULTY_ORDER = ["easy", "medium", "hard"];

const UNIFORM = { k: "#14141f", h: "#1f3a6b", H: "#14213d", c: "#3a6ea5", C: "#274b73", w: "#dbe9f6", p: "#1f2a44", f: "#111118", g: "#14141f", r: "#2b1d14", b: "#d9b04a" };

export const GUARD_PERSONAS = {
  boris: {
    id: "boris", name: "SGT. BORIS",
    persona: "Gruff ex-army night sergeant. Loves rules, paperwork and chain of command. Hates jokes. Believes anything that sounds like an official order or a work ticket.",
    first: "HALT! Night patrol. Who are you and why are you here?",
    again: "YOU again! Talk. Fast.",
    colors: { ...UNIFORM, s: "#e0ac69" },
  },
  dee: {
    id: "dee", name: "DEE",
    persona: "Bored night-shift guard who wants a quiet night. Lets most things slide if it means less paperwork, but not total nonsense.",
    first: "Ugh... it's 2 AM. Who are you and what are you doing?",
    again: "Seriously? You again? Talk.",
    colors: { ...UNIFORM, s: "#8d5524", h: "#6a4478", H: "#47304f" },
  },
  penn: {
    id: "penn", name: "MR. PENN",
    persona: "Head of security. Suspicious and detail-obsessed. Checks whether the story fits the room, the hour and the badge. Hard to fool.",
    first: "Nobody comes in here at night. Explain yourself.",
    again: "Twice in one night. Fascinating. Explain.",
    colors: { ...UNIFORM, s: "#f1c27d", c: "#2f3e5c", C: "#1d2840" },
  },
  kit: {
    id: "kit", name: "ROOKIE KIT",
    persona: "Rookie guard in their first week. Eager and by-the-book. Impressed by job titles and confident people, but anything not in the handbook makes them nervous.",
    first: "S-stop right there! I... I have to ask what you're doing here.",
    again: "You again?! The handbook says I should... um... explain!",
    colors: { ...UNIFORM, s: "#c68642", h: "#c8762e", H: "#94531f" },
  },
};

export const SKINS = [
  {
    id: "agent", name: "AGENT", head: "fedora",
    desc: "a tan trench coat and a fedora",
    perk: "No disguise. Your words do all the work.",
    colors: { k: "#1b1b2f", s: "#f2c08f", h: "#3b3f4a", H: "#9e3a40", c: "#c9a063", C: "#8f6b3a", w: "#f4f1e8", p: "#33384a", f: "#1b1b2f", g: "#1b1b2f", r: "#4a3222", b: "#e0b04a" },
  },
  {
    id: "courier", name: "COURIER", head: "cap",
    desc: "a red courier jacket and cap",
    perk: "Delivery stories land better.",
    colors: { k: "#1b1b2f", s: "#c68642", h: "#c25a36", H: "#8f3e22", c: "#c25a36", C: "#8f3e22", w: "#d9b04a", p: "#2b3a67", f: "#1b1b2f", g: "#1b1b2f", r: "#2b1d14", b: "#d9b04a" },
  },
  {
    id: "cleaner", name: "CLEANER", head: "beanie",
    desc: "blue cleaning overalls and a green beanie",
    perk: "Cleaning and repair stories land better.",
    colors: { k: "#1b1b2f", s: "#8d5524", h: "#4f9a62", H: "#36704a", c: "#4f84b4", C: "#365f86", w: "#d9b04a", p: "#365f86", f: "#1b1b2f", g: "#1b1b2f", r: "#1b1b2f", b: "#d9b04a" },
  },
  {
    id: "executive", name: "EXECUTIVE", head: "hair",
    desc: "a sharp navy suit",
    perk: "Boss and meeting stories land better.",
    colors: { k: "#1b1b2f", s: "#f1c27d", h: "#2b1d14", H: "#2b1d14", c: "#3d405b", C: "#2a2c40", w: "#ffffff", p: "#2a2c40", f: "#1b1b2f", g: "#1b1b2f", r: "#2b1d14", b: "#9e3a40" },
  },
];

export const MAPS = [
  {
    id: "office", name: "NIGHT OFFICE", exitName: "elevator",
    rows: [
      "####################",
      "#F.F..F.F##,,,,,,S,#",
      "#........##,DD,,,,,#",
      "#.FF..FF..,,,,,,P,,#",
      "#.........,,,,,,,,,#",
      "#F......F##P,,,,DD,#",
      "#...FF...##,,,,,,,,#",
      "####..#######,,#####",
      "####..#######..#####",
      "#W.......##D...DD.F#",
      "#..DDD...##D.......#",
      "#..................#",
      "#P.................#",
      "#........##.DD.DD.D#",
      "#EE....P.##.......P#",
      "####################",
    ],
    rooms: [
      [{ name: "RECORDS ROOM", tags: ["record", "file", "archive", "folder", "document", "audit", "cabinet", "папк", "архив", "документ"] },
       { name: "DIRECTOR'S OFFICE", tags: ["director", "boss", "meeting", "signature", "sign", "plant", "water", "office", "директор", "шеф", "подпис"] }],
      [{ name: "LOBBY", tags: ["elevator", "deliver", "package", "visitor", "lost", "exit", "reception", "taxi", "асансьор", "доставк", "посетител"] },
       { name: "OPEN PLAN", tags: ["desk", "printer", "laptop", "computer", "charger", "forgot", "keys", "chair", "бюро", "принтер", "лаптоп", "забрав"] }],
    ],
    spawn: [4, 13],
    guards: [
      { id: "boris", path: [[1, 2], [8, 2], [8, 4], [1, 4]] },
      { id: "dee", path: [[14, 10], [17, 10], [17, 14], [14, 14]] },
      { id: "penn", path: [[14, 2], [18, 2], [18, 6], [14, 6]] },
    ],
    spots: { safe: [17, 1], dirDesk: [12, 2], openDesk: [16, 9], records1: [3, 1], records2: [8, 5], reception: [4, 10], desk2: [13, 13] },
    depts: ["CATERING", "FACILITIES", "IT SUPPORT", "LEGAL", "MAILROOM", "ACCOUNTING"],
    theme: {
      floor: "#efe1bd", floorLine: "#d9c495", alt: "#3f8f8c", altDot: "#2f6f6c", wall: "#34405c", wallLine: "#222a40", wallHi: "#4d5d85",
      wood: "#b7793f", woodTop: "#dba567", outline: "#2a1d14", metal: "#9aa8c0", metalDark: "#63708a", glass: "#7fd6ea", screen: "#5fd0e6",
      accent: "#f2c94c", accent2: "#e0533b", plant: "#5cb85c", plantDark: "#2f7a45", pot: "#c0533b", exit: "#c9ccd6", exitDark: "#8f95a6", art: "#d7dbe0",
    },
  },
  {
    id: "lab", name: "ROBOT LAB", exitName: "airlock",
    rows: [
      "####################",
      "#..M..M..##R.R.R.R.#",
      "#........##........#",
      "#.TT..TT....R.R.R..#",
      "#..................#",
      "#.TT..TT.##R.R.R.R.#",
      "#........##......S.#",
      "####..#######..#####",
      "####..#######..#####",
      "#P......P##M.....MM#",
      "#..TTT...##..TT.TT.#",
      "#..................#",
      "#..................#",
      "#........##.TT..TT.#",
      "#EE.....P##M......M#",
      "####################",
    ],
    rooms: [
      [{ name: "CLEAN ROOM", tags: ["sample", "experiment", "sterile", "robot", "test", "research", "lab", "проба", "експеримент", "робот"] },
       { name: "SERVER ROOM", tags: ["server", "rack", "network", "cable", "backup", "wifi", "update", "сървър", "мреж", "кабел"] }],
      [{ name: "ENTRANCE", tags: ["visitor", "deliver", "package", "badge", "lost", "reception", "doctor", "посетител", "доставк", "пропуск"] },
       { name: "WORKSHOP", tags: ["tool", "robot", "part", "repair", "prototype", "weld", "screw", "инструмент", "ремонт", "робот"] }],
    ],
    spawn: [4, 13],
    guards: [
      { id: "boris", path: [[1, 2], [8, 2], [8, 6], [1, 6]] },
      { id: "dee", path: [[12, 11], [18, 11], [18, 12], [12, 12]] },
      { id: "penn", path: [[11, 2], [18, 2], [18, 4], [11, 4]] },
    ],
    spots: { vault: [17, 6], rackA: [13, 1], rackB: [17, 5], rackC: [11, 5], machine: [3, 1], bench: [13, 10] },
    depts: ["RESEARCH", "IT SUPPORT", "FACILITIES", "CATERING"],
    theme: {
      floor: "#e8eef3", floorLine: "#c9d4de", alt: "#262a36", altDot: "#3a4152", wall: "#4d5668", wallLine: "#353c4b", wallHi: "#6b768c",
      wood: "#c3ccd6", woodTop: "#e1e7ee", outline: "#1a1d26", metal: "#9aa5b1", metalDark: "#5f6a78", glass: "#48e5c2", screen: "#48e5c2",
      accent: "#ff9f1c", accent2: "#ff5d8f", plant: "#5cb85c", plantDark: "#2f7a45", pot: "#9aa5b1", exit: "#b8f2e6", exitDark: "#5fb3a1", art: "#d7dbe0",
    },
  },
  {
    id: "museum", name: "CITY MUSEUM", exitName: "staff door",
    rows: [
      "####################",
      "#A..A..A.##,,,,,,,,#",
      "#........##,C,,,,C,#",
      "#..BB.....,,,,,,,,,#",
      "#.........,,,,S,,,,#",
      "#.A....A.##,C,,,,C,#",
      "#........##,,,,,,,,#",
      "####..#######,,#####",
      "####..#######..#####",
      "#P......P##A.....AA#",
      "#........##........#",
      "#..BB.......CC..CC.#",
      "#..................#",
      "#..TT....##.B....B.#",
      "#EE.....P##A..A..A.#",
      "####################",
    ],
    rooms: [
      [{ name: "SCULPTURE HALL", tags: ["statue", "sculpture", "dust", "clean", "restor", "marble", "tour", "статуя", "скулпт", "реставр"] },
       { name: "GEM VAULT", tags: ["gem", "inspection", "insurance", "alarm", "security", "check", "vault", "скъпоцен", "аларм", "застрах"] }],
      [{ name: "FOYER", tags: ["ticket", "tour", "lost", "visitor", "gift", "coat", "deliver", "билет", "посетител", "загуб"] },
       { name: "GALLERY", tags: ["painting", "frame", "light", "restor", "exhibit", "art", "curator", "картин", "рамк", "изложб"] }],
    ],
    spawn: [6, 13],
    guards: [
      { id: "boris", path: [[1, 2], [8, 2], [8, 6], [1, 6]] },
      { id: "dee", path: [[11, 10], [18, 10], [18, 12], [11, 12]] },
      { id: "penn", path: [[11, 1], [18, 1], [18, 6], [11, 6]] },
    ],
    spots: { gem: [14, 4], caseA: [12, 2], caseB: [17, 5], statueA: [4, 1], statueB: [7, 5], paintingA: [14, 14], paintingB: [17, 9] },
    depts: ["RESTORATION", "FACILITIES", "CATERING", "SECURITY"],
    theme: {
      floor: "#f3ead8", floorLine: "#dccfb2", alt: "#9b2335", altDot: "#e0b04a", wall: "#6b4f3a", wallLine: "#4e3828", wallHi: "#8a6a4f",
      wood: "#8a5a3c", woodTop: "#b07a52", outline: "#2a1a10", metal: "#c9a227", metalDark: "#8f7219", glass: "#a8dadc", screen: "#a8dadc",
      accent: "#3a86ff", accent2: "#e0b04a", plant: "#5cb85c", plantDark: "#2f7a45", pot: "#b5651d", exit: "#d9c7a8", exitDark: "#a08c6c", art: "#e6e8ec",
    },
  },
];

// kind: grab = take it out with you; plant = hold A to place something; photo = tap A to snap it
export const MISSIONS = [
  { id: "office-plans", map: "office", kind: "grab", name: "THE PLANS", loot: "PLANS",
    brief: "Crack the Director's safe, take the PLANS and ride the elevator out.",
    carry: "a folder stamped TOP SECRET",
    objectives: [{ kind: "grab", spot: "safe", label: "PLANS" }] },
  { id: "office-bug", map: "office", kind: "plant", name: "BUG THE BOSS",
    brief: "Hide listening bugs in the Director's desk and an open-plan desk.",
    carry: "",
    objectives: [{ kind: "plant", spot: "dirDesk", label: "BUG" }, { kind: "plant", spot: "openDesk", label: "BUG" }] },
  { id: "office-photo", map: "office", kind: "photo", name: "PAPER TRAIL",
    brief: "Photograph two records cabinets and the Director's desk.",
    carry: "",
    objectives: [{ kind: "photo", spot: "records1", label: "FILES" }, { kind: "photo", spot: "records2", label: "FILES" }, { kind: "photo", spot: "dirDesk", label: "DESK" }] },

  { id: "lab-proto", map: "lab", kind: "grab", name: "PROTOTYPE", loot: "CHIP",
    brief: "Pull the prototype chip from the server-room vault and leave by the airlock.",
    carry: "a glowing prototype chip",
    objectives: [{ kind: "grab", spot: "vault", label: "CHIP" }] },
  { id: "lab-sabotage", map: "lab", kind: "plant", name: "SERVER SABOTAGE",
    brief: "Plug a virus stick into two server racks.",
    carry: "",
    objectives: [{ kind: "plant", spot: "rackA", label: "VIRUS" }, { kind: "plant", spot: "rackB", label: "VIRUS" }] },
  { id: "lab-notes", map: "lab", kind: "photo", name: "LAB NOTES",
    brief: "Photograph the robot arm, a workbench and a server rack.",
    carry: "",
    objectives: [{ kind: "photo", spot: "machine", label: "ARM" }, { kind: "photo", spot: "bench", label: "BENCH" }, { kind: "photo", spot: "rackC", label: "RACK" }] },

  { id: "mus-gem", map: "museum", kind: "grab", name: "STAR GEM", loot: "GEM",
    brief: "Lift the Star Gem from its pedestal and slip out the staff door.",
    carry: "a glittering blue gem",
    objectives: [{ kind: "grab", spot: "gem", label: "GEM" }] },
  { id: "mus-swap", map: "museum", kind: "plant", name: "THE SWAP",
    brief: "Swap two gallery paintings for your forgeries.",
    carry: "",
    objectives: [{ kind: "plant", spot: "paintingA", label: "SWAP" }, { kind: "plant", spot: "paintingB", label: "SWAP" }] },
  { id: "mus-codes", map: "museum", kind: "photo", name: "ALARM CODES",
    brief: "Photograph the alarm codes on two display cases and a statue.",
    carry: "",
    objectives: [{ kind: "photo", spot: "caseA", label: "CODE" }, { kind: "photo", spot: "statueB", label: "CODE" }, { kind: "photo", spot: "caseB", label: "CODE" }] },
];

export const ALIASES = ["J. MERRILL", "R. VANCE", "T. OKAFOR", "M. IVANOVA", "K. DUBOIS", "S. PETROV", "L. NAKATA", "A. MORENO"];
