import { createHash, randomBytes } from "crypto";

export function sha256(s: string) {
  return createHash("sha256").update(s).digest("hex");
}

export function token(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

/** Human-friendly invite code without ambiguous characters. */
export function inviteCode(len = 6) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = randomBytes(len);
  return Array.from(b, (x) => alphabet[x % alphabet.length]).join("");
}
