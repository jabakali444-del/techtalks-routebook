import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "routebook_session";
const SESSION_SECONDS = 8 * 60 * 60;

function getSecret() {
  const secret = process.env.ROUTEBOOK_SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("ROUTEBOOK_SESSION_SECRET must contain at least 32 bytes.");
  }
  return secret;
}

function sign(payload) {
  return createHmac("sha256", getSecret()).update(payload).digest("base64url");
}

function constantTimeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function makeToken(actorId) {
  const payload = Buffer.from(JSON.stringify({
    actorId,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
  })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function readToken(token) {
  if (typeof token !== "string") return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra || !constantTimeEqual(signature, sign(payload))) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof session.actorId !== "string" ||
      !session.actorId ||
      !Number.isInteger(session.expiresAt) ||
      session.expiresAt <= Math.floor(Date.now() / 1000)
    ) return null;
    return { actorId: session.actorId };
  } catch {
    return null;
  }
}

export function verifyRepresentativeCredentials(email, password) {
  const expectedEmail = process.env.ROUTEBOOK_REP_EMAIL;
  const expectedPassword = process.env.ROUTEBOOK_REP_PASSWORD;
  if (!expectedEmail || !expectedPassword || typeof email !== "string" || typeof password !== "string") {
    return false;
  }
  return constantTimeEqual(email.trim().toLowerCase(), expectedEmail.trim().toLowerCase()) &&
    constantTimeEqual(password, expectedPassword);
}

export async function createRepresentativeSession() {
  const actorId = process.env.ROUTEBOOK_REP_ID || "routebook-representative";
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, makeToken(actorId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function getCurrentActor() {
  const cookieStore = await cookies();
  return readToken(cookieStore.get(COOKIE_NAME)?.value);
}

export async function requireCurrentActor() {
  const actor = await getCurrentActor();
  if (!actor) {
    const error = new Error("A signed-in representative is required.");
    error.code = "UNAUTHENTICATED";
    throw error;
  }
  return actor;
}

export async function clearRepresentativeSession() {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}
