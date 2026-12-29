/** The two pen colours a player draws with, as #rrggbb. */
export type Palette = [string, string];

/** A colour in OKLab, a space where equal steps look about equally big. */
type Lab = [number, number, number];

/**
 * The golden angle, in degrees. Stepping round the colour wheel by it never
 * lands near an earlier stop, however many steps are taken.
 */
const GOLDEN_ANGLE = 360 * (1 - 2 / (1 + Math.sqrt(5)));

/** How far round the wheel a player's second pen can sit from their first. */
const SECOND_PEN = [120, 180, 240];

/** Bounds that keep a pen's line readable on a white canvas. */
const LIGHTNESS = [0.42, 0.78];
const CHROMA = [0.1, 0.22];

/**
 * Two pen colours. The first pen's hue is the previous player's first pen
 * turned by the golden angle, so the players in a game spread out round the
 * colour wheel; with no previous player it is random. The second pen is a
 * third or half a turn away, and each pen's lightness and saturation are
 * random.
 */
export function randomPalette(random: () => number, previous?: readonly string[]): Palette {
  const hue = previous ? hueOf(previous[0]) + GOLDEN_ANGLE : random() * 360;
  const second = hue + SECOND_PEN[Math.floor(random() * SECOND_PEN.length)];
  const pen = (h: number) => oklchToHex(between(LIGHTNESS, random), between(CHROMA, random), h);
  return [pen(hue), pen(second)];
}

/** A colour's hue, in degrees. */
export function hueOf(hex: string): number {
  const [, a, b] = hexToLab(hex);
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
}

function between([low, high]: number[], random: () => number): number {
  return low + random() * (high - low);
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
