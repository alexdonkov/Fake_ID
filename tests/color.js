// Color math for the palette tests: OKLCH (how saturated and light a color looks)
// and WCAG contrast (whether text and shapes stay readable).

export function rgb(hex) {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? [...h].map(x => x + x).join("") : h;
  return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16));
}

const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };

export function oklch(hex) {
  const [r, g, b] = rgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617973 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(A, B), H: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
}

export function luminance(hex) {
  const [r, g, b] = rgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Hue families: 8 slices of 45 degrees. Near-grays have no family.
export function hueFamilies(hexes, minChroma) {
  const fams = new Set();
  for (const h of hexes) {
    const c = oklch(h);
    if (c.C >= minChroma) fams.add(Math.floor(c.H / 45));
  }
  return fams;
}
