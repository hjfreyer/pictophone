// Short game codes: four letters that are easy to read aloud and type on a
// phone. A code is a temporary alias for a game ID, held while the game is
// gathering players and then freed for another game.

/**
 * Consonants only, so no code spells a word, and without Q, which is easily
 * misheard. 19^4 is about 130,000 codes.
 */
export const CODE_ALPHABET = "BCDFGHJKLMNPRSTVWXZ";
export const CODE_LENGTH = 4;
/** How long a code stays with a game that hasn't started. */
export const CODE_LIFETIME_MS = 12 * 60 * 60 * 1000;

export function randomCode(random: () => number): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return code;
}

/** Tidy what someone typed: ignore case, spaces and dashes. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "");
}

export function isCode(code: string): boolean {
  return new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`).test(code);
}
