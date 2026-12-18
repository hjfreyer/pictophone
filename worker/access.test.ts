import { beforeAll, describe, expect, it } from "vitest";
import { verifyAccessToken } from "./access";

const config = { teamDomain: "team.cloudflareaccess.com", aud: "the-aud" };
const now = 1_800_000_000_000;

let privateKey: CryptoKey;
let publicJwk: JsonWebKey & { kid: string };

function b64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

const json = (value: unknown) => b64url(new TextEncoder().encode(JSON.stringify(value)));

async function sign(payload: Record<string, unknown>, kid = "k1"): Promise<string> {
  const head = `${json({ alg: "RS256", kid })}.${json(payload)}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(head),
  );
  return `${head}.${b64url(new Uint8Array(signature))}`;
}

const good = {
  aud: [config.aud],
  iss: `https://${config.teamDomain}`,
  email: "admin@example.com",
  exp: now / 1000 + 60,
  nbf: now / 1000 - 60,
};

const keys = async () => [publicJwk];
const verify = (token: string) => verifyAccessToken(token, config, keys, now);

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  privateKey = pair.privateKey;
  const exported = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey;
  publicJwk = { ...exported, kid: "k1" };
});

describe("verifyAccessToken", () => {
  it("accepts a valid token and returns the email", async () => {
    expect(await verify(await sign(good))).toBe("admin@example.com");
  });

  it("rejects another application's token", async () => {
    expect(await verify(await sign({ ...good, aud: ["other"] }))).toBeNull();
  });

  it("rejects another team's token", async () => {
    expect(await verify(await sign({ ...good, iss: "https://evil.cloudflareaccess.com" }))).toBeNull();
  });

  it("rejects an expired token", async () => {
    expect(await verify(await sign({ ...good, exp: now / 1000 - 1 }))).toBeNull();
  });

  it("rejects an unknown key", async () => {
    expect(await verify(await sign(good, "k2"))).toBeNull();
  });

  it("rejects a tampered payload", async () => {
    const [head, , signature] = (await sign(good)).split(".");
    const forged = `${head}.${json({ ...good, email: "evil@example.com" })}.${signature}`;
    expect(await verify(forged)).toBeNull();
  });

  it("rejects garbage", async () => {
    expect(await verify("not a token")).toBeNull();
    expect(await verify("a.b.c")).toBeNull();
  });
});
