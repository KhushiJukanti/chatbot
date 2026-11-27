import bcrypt from "bcryptjs";

export const BCRYPT_COST = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

// Used when the email is unknown so a failed login takes about as long as a wrong password.
let dummyHash: Promise<string> | undefined;

export async function verifyPassword(plain: string, hash: string | null): Promise<boolean> {
  dummyHash ??= bcrypt.hash("sethu-dummy-password", BCRYPT_COST);
  const ok = await bcrypt.compare(plain, hash ?? (await dummyHash));
  return hash !== null && ok;
}
