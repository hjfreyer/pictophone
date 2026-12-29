/** The three pen colours a player draws with, as #rrggbb. */
export type Palette = [string, string, string];

/** A colour in OKLab, where straight-line distance tracks how different two colours look. */
type Lab = [number, number, number];

/** How the three hues of a palette sit around the colour wheel, in degrees from the first. */
const SCHEMES = [
  [0, 120, 240],
  [0, 150, 210],
  [0, 30, 180],
  [0, 35, 70],
  [0, 60, 200],
  [0, 90, 180],
];

/** Each palette has a dark, a middle and a light pen, all dark enough to read on white. */
const LIGHTNESSES = [0.42, 0.56, 0.7];

/** How many palettes to try before keeping the one least like the others. */
const CANDIDATES = 16;

/**
 * Three pen colours. Given the palettes already in the game, picks one that
 * looks as unlike them as it can.
 */
export function randomPalette(random: () => number, others: readonly string[][] = []): Palette {
  const taken = others.map((palette) => palette.map(hexToLab));
  let best = candidate(random);
  if (taken.length === 0) return best;
  let bestScore = -1;
  for (let i = 0; i < CANDIDATES; i++) {
    const palette = i === 0 ? best : candidate(random);
    const labs = palette.map(hexToLab);
    const score = Math.min(...taken.map((other) => difference(labs, other)));
    if (score > bestScore) [best, bestScore] = [palette, score];
  }
  return best;
}

function candidate(random: () => number): Palette {
  const hue = random() * 360;
  const scheme = SCHEMES[Math.floor(random() * SCHEMES.length)];
  // Which hue gets the dark pen, and which way round the other two go.
  const turn = Math.floor(random() * 3);
  const flip = random() < 0.5;
  const chroma = 0.12 + random() * 0.1;
  return [0, 1, 2].map((i) => {
    const level = LIGHTNESSES[(flip ? 3 - i + turn : i + turn) % 3];
    return oklchToHex(level + (random() - 0.5) * 0.06, chroma, hue + scheme[i]);
  }) as Palette;
}

/**
 * How unlike two palettes are: how far each colour is from its nearest match
 * in the other palette, on average.
 */
function difference(a: Lab[], b: Lab[]): number {
  const nearest = (from: Lab[], to: Lab[]) =>
    from.reduce((sum, c) => sum + Math.min(...to.map((d) => distance(c, d))), 0) / from.length;
  return (nearest(a, b) + nearest(b, a)) / 2;
}

function distance(a: Lab, b: Lab): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function oklchToHex(lightness: number, chroma: number, hue: number): string {
  const angle = (hue * Math.PI) / 180;
  // Not every lightness can hold every chroma on a screen: back off until it fits.
  for (let c = chroma; ; c -= 0.005) {
    const rgb = labToLinearRgb([lightness, c * Math.cos(angle), c * Math.sin(angle)]);
    if (c <= 0 || rgb.every((v) => v >= -0.0005 && v <= 1.0005)) {
      return (
        "#" +
        rgb
          .map((v) => {
            const clamped = Math.min(1, Math.max(0, v));
            const gamma =
              clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
            return Math.round(gamma * 255)
              .toString(16)
              .padStart(2, "0");
          })
          .join("")
      );
    }
  }
}

function labToLinearRgb([L, a, b]: Lab): number[] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function hexToLab(hex: string): Lab {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
