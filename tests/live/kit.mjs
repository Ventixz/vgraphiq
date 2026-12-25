// Shared by the tests that need a running Supabase stack. Accounts here are throwaways on a local stack.
import { createHmac, randomUUID } from "node:crypto";
import { createClient } from "../../js/vendor/supabase.js";

const { SB_URL, SB_KEY, SB_SECRET } = process.env;
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(SB_URL || "")) throw new Error("These tests create and delete accounts. Point SB_URL at a local stack.");

const make = (key) => createClient(SB_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
export const admin = make(SB_SECRET);
export const anon = () => make(SB_KEY);

export async function signIn(email, password) {
  const c = anon();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  c.me = data.user.id;
  return c;
}
/** A confirmed account and a client signed in to it. */
export async function person(name) {
  const email = `${name.toLowerCase()}-${randomUUID().slice(0, 8)}@example.com`, password = randomUUID();
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
  if (error) throw error;
  return Object.assign(await signIn(email, password), { email, password });
}

export function totp(secret, now = Date.now()) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret.replace(/=+$/, "")].map((ch) => A.indexOf(ch).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const t = Buffer.alloc(8);
  t.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const mac = createHmac("sha1", key).update(t).digest(), o = mac[19] & 15;
  return String((mac.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}
