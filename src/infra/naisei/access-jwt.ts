import * as v from "valibot";
import { AccessCerts, AccessClaims, JwtHeader } from "./schemas";

type Jwk = JsonWebKey & { kid: string };

export type AccessIdentity = { readonly email: string; readonly sub: string };

const CERTS_TTL_MS = 60 * 60 * 1000;

let cache: { team: string; keys: Jwk[]; at: number } | null = null;

async function keysFor(team: string): Promise<Jwk[]> {
  if (cache && cache.team === team && Date.now() - cache.at < CERTS_TTL_MS) return cache.keys;
  const response = await fetch(`https://${team}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error(`Access certs: ${response.status}`);
  const { keys } = v.parse(AccessCerts, await response.json()) as { keys: Jwk[] };
  cache = { team, keys, at: Date.now() };
  return keys;
}

function base64UrlBytes(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(
    text
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(text.length / 4) * 4, "="),
  );
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function jsonPart(part: string): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(base64UrlBytes(part)));
  } catch {
    return undefined;
  }
}

export async function verifyAccess(
  request: Request,
  team: string,
  aud: string,
): Promise<AccessIdentity | null> {
  const [head, payload, signature] = (request.headers.get("cf-access-jwt-assertion") ?? "").split(
    ".",
  );
  if (!head || !payload || !signature) return null;
  const header = v.safeParse(JwtHeader, jsonPart(head));
  if (!header.success || header.output.alg !== "RS256") return null;
  const jwk = (await keysFor(team)).find((key) => key.kid === header.output.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signed = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    base64UrlBytes(signature),
    new TextEncoder().encode(`${head}.${payload}`),
  );
  if (!signed) return null;
  const claims = v.safeParse(AccessClaims, jsonPart(payload));
  if (!claims.success) return null;
  const { aud: audiences, exp, iss, email, sub } = claims.output;
  const accepted = Array.isArray(audiences) ? audiences : [audiences];
  if (!accepted.includes(aud) || exp * 1000 <= Date.now() || iss !== `https://${team}`) return null;
  return { email, sub };
}
