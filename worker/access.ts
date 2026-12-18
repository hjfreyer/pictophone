/**
 * Checking that a request came through Cloudflare Access. Access sits in
 * front of /admin and /api/admin and signs every request it lets through with
 * a JWT in the Cf-Access-Jwt-Assertion header. Checking that token here means
 * the admin API stays closed even if the Access policy is removed or the
 * Worker is reached by a route Access doesn't cover.
 */

export type AccessConfig = {
  /** The Zero Trust team domain, such as "myteam.cloudflareaccess.com". */
  teamDomain: string;
  /** The Access application's Audience (AUD) tag. */
  aud: string;
};

type Jwk = JsonWebKey & { kid?: string };
export type FetchKeys = (teamDomain: string) => Promise<Jwk[]>;

export async function fetchAccessKeys(teamDomain: string): Promise<Jwk[]> {
  const response = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error(`Access certs: ${response.status}`);
  return ((await response.json()) as { keys: Jwk[] }).keys;
}

function base64UrlDecode(text: string): Uint8Array {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function decodeJson(part: string): Record<string, unknown> {
  return JSON.parse(new TextDecoder().decode(base64UrlDecode(part)));
}

/**
 * The signed-in user's email if the token is a valid, current Access token
 * for this application, otherwise null.
 */
export async function verifyAccessToken(
  token: string,
  config: AccessConfig,
  fetchKeys: FetchKeys = fetchAccessKeys,
  now: number = Date.now(),
): Promise<string | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    header = decodeJson(parts[0]);
    payload = decodeJson(parts[1]);
  } catch {
    return null;
  }
  if (header.alg !== "RS256") return null;

  const jwk = (await fetchKeys(config.teamDomain)).find((key) => key.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    base64UrlDecode(parts[2]),
    signed,
  );
  if (!valid) return null;

  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!auds.includes(config.aud)) return null;
  if (payload.iss !== `https://${config.teamDomain}`) return null;
  const seconds = now / 1000;
  if (typeof payload.exp !== "number" || payload.exp < seconds) return null;
  if (typeof payload.nbf === "number" && payload.nbf > seconds) return null;
  return typeof payload.email === "string" ? payload.email : "";
}
