// The one Supabase client, and plain-language messages for what can go wrong.
import { createClient } from "./vendor/supabase.js";
import { CONFIG } from "./config.js";

export const configured = !!(CONFIG.url && CONFIG.key);
export const google = CONFIG.google;
/** Where email links and Google send people back to. Routes live in the hash, so this has none. */
export const HOME = globalThis.location ? location.origin + location.pathname : "";
export const db = configured
  ? createClient(CONFIG.url, CONFIG.key, { auth: { flowType: "pkce", detectSessionInUrl: false, storageKey: "vgraphiqlive:auth" } })
  : null;

const SIGNED_OUT = "You were signed out on this device. Log in again.";
const SAY = {
  invalid_credentials: "That email and password don't match an account.",
  email_not_confirmed: "Confirm your email first. Open the link we sent you, then log in.",
  weak_password: "Use a longer or less common password.",
  same_password: "Choose a password you haven't used here.",
  email_exists: "That email can't be used. Try a different one.",
  email_address_invalid: "That email address doesn't look right.",
  over_email_send_rate_limit: "Too many emails were sent. Wait a few minutes, then try again.",
  over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
  signup_disabled: "New accounts are closed right now.",
  mfa_verification_failed: "That code isn't right. Check the app for a fresh one.",
  mfa_challenge_expired: "That took too long. Type a fresh code.",
  insufficient_aal: "Log in again with your authenticator code first.",
  current_password_invalid: "Your current password isn't right.",
  current_password_required: "Enter your current password.",
  session_ended: SIGNED_OUT, session_not_found: SIGNED_OUT, session_expired: SIGNED_OUT, refresh_token_not_found: SIGNED_OUT, refresh_token_already_used: SIGNED_OUT, user_not_found: SIGNED_OUT,
  mfa_required: "Enter your authenticator code to continue.",
  class_not_found: "No class has that code. Check it with your instructor.",
  too_many_classes: "You already have 20 classes. Delete one you no longer use.",
  own_class: "That's your own class, so you can't join it as a learner.",
};
export const reason = (e) => e?.name === "AuthSessionMissingError" ? "session_ended" : (SAY[e?.message] ? e.message : e?.code);
export const offline = (e) => e?.name === "AuthRetryableFetchError" || /fetch|network|load failed/i.test(e?.message || "");
export const explain = (e) => SAY[reason(e)] || (offline(e) ? "The server can't be reached. Check your connection, then try again." : "Something went wrong on our side. Try again in a moment.");

/** Unwrap a Supabase answer: the data, or a thrown error. */
export async function ask(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

/** An update or delete that has to hit something. The database answers a signed out device with zero rows and no error. */
export async function must(query) {
  const rows = await ask(query.select("id"));
  if (!rows.length) throw new Error("session_ended");
}

const find = (list, ua) => list.find(([re]) => re.test(ua))?.[1];
export const deviceName = (ua = "") => {
  const browser = find([[/Edg/, "Edge"], [/OPR/, "Opera"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]], ua) || "Browser";
  const os = find([[/Android/, "Android"], [/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Windows/, "Windows"], [/CrOS/, "ChromeOS"], [/Mac/, "Mac"], [/Linux/, "Linux"]], ua);
  return os ? `${browser} on ${os}` : browser;
};
