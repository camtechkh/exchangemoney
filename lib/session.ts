import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "mx_session";
export type Session = { uid: number; username: string; name: string; role: "admin" | "staff" };

function key() {
  const s = process.env.AUTH_SECRET || "dev-secret-change-me-dev-secret-change-me";
  return new TextEncoder().encode(s);
}

export async function signSession(s: Session) {
  return new SignJWT({ ...s })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(key());
}

export async function verifySession(token?: string | null): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return payload as unknown as Session;
  } catch {
    return null;
  }
}
