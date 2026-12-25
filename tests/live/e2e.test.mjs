// The app in a real browser against a local Supabase stack: node tools/configure.mjs with the local address first.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import { person, signIn, totp } from "./kit.mjs";

const APP = "http://127.0.0.1:4173/vgraphiq/", MAIL = "http://127.0.0.1:54324", SHOTS = "shots";
mkdirSync(SHOTS, { recursive: true });
let browser;
const problems = [];
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

async function device(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, ...opts });
  const p = await ctx.newPage();
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text())) problems.push(m.text()); });
  p.on("pageerror", (e) => problems.push(String(e)));
  p.setDefaultTimeout(8000);
  p.go = async (hash) => { await p.goto(APP + "#/" + hash); await p.waitForTimeout(500); };
  p.at = (re) => p.waitForURL(re);
  p.shot = async (name, full = true) => { await p.waitForTimeout(500); await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }); };
  p.btn = (name, exact = true) => p.locator("#main").getByRole("button", { name, exact });
  p.out = () => p.locator(".nav-out").click();
  return p;
}
async function login(p, who, password = who.password) {
  await p.goto(APP + "#/login");
  await p.getByLabel("Email", { exact: true }).fill(who.email);
  await p.getByLabel("Password", { exact: true }).fill(password);
  await p.btn("Log in").click();
}
const inside = (p) => p.locator("#nav:not([hidden])").waitFor();
async function mailLink(to, skip = 0) {
  for (let i = 0; i < 40; i++) {
    const { messages } = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    if (messages.length > skip) {
      const { HTML } = await (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json();
      return HTML.match(/href="([^"]*\/verify\?[^"]*)"/)[1].replaceAll("&amp;", "&");
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no mail for ${to}`);
}
const stored = (p) => p.evaluate(() => JSON.stringify(localStorage));
const savedNote = (p) => p.getByText("Saved to your account.").waitFor();
async function readDoc(p, id) { await p.go(`m/pen/about/${id}`); await p.locator("main .btn.primary").first().click(); await p.waitForTimeout(300); }

test("sign up, confirm by email, learn, and find it on a second device", async () => {
  const p = await device(), who = { email: `new-${randomUUID().slice(0, 8)}@example.com`, password: `pw-${randomUUID()}` };
  await p.go("dashboard");
  await p.at(/#\/register/); await p.shot("d-register");
  await p.btn("Create account").click();
  assert.equal(await p.locator(".err:not(:empty)").count(), 3);
  await p.getByLabel("Full name").fill("<b>Nia</b> Cruz"); await p.getByLabel("Email").fill(who.email); await p.getByLabel("Password").fill(who.password);
  await p.btn("Create account").click();
  await p.getByRole("heading", { name: "Check your email" }).waitFor(); await p.shot("d-check-email");
  const early = await device(); await login(early, who); await early.getByText("Confirm your email first").waitFor();

  await p.goto(await mailLink(who.email)); await inside(p);
  assert.doesNotMatch(p.url(), /code=|token/);
  await readDoc(p, "glance"); await p.go("dashboard"); await savedNote(p);
  assert.equal(await p.locator(".db-name").innerText(), "<b>Nia</b> Cruz"); await p.shot("d-dashboard");

  await login(early, who); await inside(early); await early.go("dashboard");
  assert.match(await early.locator(".db-xp-num").innerText(), /^10$/);
  await readDoc(early, "tesda"); await early.go("dashboard"); await savedNote(early);
  await p.reload(); await inside(p); await p.waitForTimeout(500);
  assert.equal(await p.locator(".db-xp-num").innerText(), "20", "both devices' work");
});

test("a link opened in another browser says what to do", async () => {
  const p = await device(), other = await device(), email = `x-${randomUUID().slice(0, 8)}@example.com`, password = `pw-${randomUUID()}`;
  await p.go("register");
  await p.getByLabel("Full name").fill("Pat"); await p.getByLabel("Email").fill(email); await p.getByLabel("Password").fill(password); await p.btn("Create account").click();
  await p.getByRole("heading", { name: "Check your email" }).waitFor();
  const link = await mailLink(email);
  await other.goto(link); await other.getByText("Log in to continue").waitFor(); await other.shot("d-other-browser");
  await login(other, { email, password }); await inside(other);
  const again = await device(); await again.goto(link); await again.getByText("expired or was already used").waitFor();
});

test("a shared computer keeps people apart", async () => {
  const [a, b] = await Promise.all([person("Ana"), person("Ben")]), p = await device();
  await login(p, a); await inside(p); await readDoc(p, "glance"); await p.go("dashboard"); await savedNote(p);
  await p.out(); await p.at(/#\/login/);
  assert.equal((await stored(p)).includes(a.me), false, "nothing of Ana stays behind");
  await login(p, b); await inside(p); await p.go("dashboard");
  assert.equal(await p.locator(".db-xp-num").innerText(), "0"); assert.equal(await p.locator(".db-name").innerText(), "Ben");
  // another tab logs in as someone else
  const tab = await p.context().newPage(); await tab.goto(APP + "#/settings/privacy"); await tab.locator(".nav-out").click(); await tab.waitForURL(/#\/login/);
  await p.at(/#\/login/);
});

test("guest work is offered, not taken", async () => {
  const a = await person("Gus"), p = await device();
  await p.go("register"); await p.btn("Continue as guest").click(); await inside(p);
  await readDoc(p, "glance"); await p.go("dashboard"); await p.getByText("You're a guest").waitFor(); await p.shot("d-guest");
  await p.go("m/pen/l1/transfer"); await p.go("class"); await p.getByText("Classes need an account").waitFor();
  await login(p, a); await inside(p); await p.go("dashboard");
  assert.equal(await p.locator(".db-xp-num").innerText(), "0"); await p.shot("d-guest-offer");
  await p.btn("Add to my account").click(); await p.waitForTimeout(900);
  assert.equal(await p.locator(".db-xp-num").innerText(), "10"); await savedNote(p);
});

test("a class from both sides: join, hand in, download, feedback, rankings", async () => {
  const [t, s] = await Promise.all([person("Teo"), person("Sol")]), tp = await device(), sp = await device({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  ok(await s.rpc("sync_progress", { p: { done: { "pen/l1/read": Date.now(), "pen/l1/drill": Date.now() }, best: { "bezier/1": 94 }, days: [new Date().toISOString().slice(0, 10)] } }));
  await login(tp, t); await inside(tp); await tp.go("class"); await tp.shot("d-class-empty");
  await tp.getByLabel("New class name").fill("BSIT 2A"); await tp.btn("Create class").click(); await tp.at(/#\/class\/.+/);
  const code = (await tp.locator(".st-code").innerText()).trim();
  await login(sp, s); await inside(sp); await sp.go("class"); await sp.shot("m-class-join");
  await sp.getByLabel("Class code").fill("AAAA AAAA"); await sp.btn("Join class").click(); await sp.getByText("No class has that code").waitFor();
  await sp.getByLabel("Class code").fill(code.toLowerCase()); await sp.btn("Join class").click(); await sp.getByText("You joined BSIT 2A").waitFor();
  await sp.go("m/pen/l1/transfer");
  await sp.locator("input[type=file]").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x") }); await sp.getByText("isn't accepted").waitFor();
  await sp.locator("input[type=file]").setInputFiles({ name: "Sol_Straight Paths.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg>one</svg>") });
  await sp.getByText("Handed in").waitFor(); await sp.getByText("Your instructor in BSIT 2A").waitFor(); await sp.shot("m-transfer");
  await sp.locator("input[type=file]").setInputFiles({ name: "Sol_v2.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg>two</svg>") }); await sp.getByText("Sol_v2.svg").waitFor();

  await tp.reload(); await tp.getByText("Sol, ").waitFor();
  const [dl] = await Promise.all([tp.waitForEvent("download"), tp.getByRole("button", { name: /^Download/ }).click()]);
  assert.equal(dl.suggestedFilename(), "Sol_v2.svg"); assert.equal(readFileSync(await dl.path(), "utf8"), "<svg>two</svg>");
  await tp.getByLabel("Feedback").fill("Clean corners. Drop one node on the star."); await tp.btn("Send feedback").click(); await tp.getByText("Feedback sent").waitFor(); await tp.shot("d-class-teacher");
  await sp.reload(); await sp.getByText("Your instructor commented on").waitFor(); await sp.getByText("Drop one node").waitFor(); await sp.shot("m-feedback");
  await sp.go("settings/notifications"); await sp.getByRole("link", { name: /commented/ }).waitFor(); await sp.shot("m-notifications");
  await sp.go("dashboard"); await sp.locator(".db-rank-row.is-you").waitFor(); await sp.shot("m-dashboard");
  const { count } = await s.from("submissions").select("*", { count: "exact", head: true }); assert.equal(count, 1);
  assert.equal(ok(await s.storage.from("submissions").list(s.me)).length, 1, "the replaced file is gone");
  await sp.go("class"); await sp.btn("Leave this class").click(); await sp.btn("Leave").click(); await sp.getByText("You left the class").waitFor();
  await tp.reload(); await tp.getByText("Nobody has joined yet").waitFor();
});

test("two-factor from setup to login to off", async () => {
  const a = await person("Mira"), p = await device();
  await login(p, a); await inside(p); await p.go("settings/privacy"); await p.shot("d-privacy");
  await p.getByRole("button", { name: "Manage two-factor" }).click();
  const secret = await p.locator(".st-key").innerText(); await p.locator(".st-qr").waitFor(); await p.shot("d-2fa");
  assert.ok(await p.locator(".st-qr").evaluate((i) => i.complete && i.naturalWidth > 0), "the QR code shows");
  await p.getByLabel("6-digit code").fill("000000"); await p.btn("Turn on").click(); await p.getByText("That code isn't right").waitFor();
  await p.getByLabel("6-digit code").fill(totp(secret)); await p.btn("Turn on").click(); await p.getByText("On since").waitFor();
  await p.btn("Log out").click(); await p.at(/#\/login/);
  await login(p, a); await p.at(/#\/code/); await p.shot("d-code");
  await p.goto(APP + "#/dashboard"); await p.at(/#\/code/); assert.equal((await stored(p)).includes(`vgraphiqlive:${a.me}`), false, "no record is opened before the code");
  await p.reload(); await p.at(/#\/code/);
  await p.getByLabel("6-digit code").fill(totp(secret, Date.now() + 30000)); await p.btn("Continue").click(); await inside(p);
  await p.go("settings/privacy"); await p.getByRole("button", { name: "Manage two-factor" }).click(); await p.getByLabel("6-digit code").fill("000000"); await p.btn("Turn off").click(); await p.getByText("That code isn't right").waitFor();
  for (let i = 0; i < 2 && !(await p.getByText("Off. Add an extra").count()); i++) { // a code works once, so wait for a fresh one
    await p.waitForTimeout(30000 - (Date.now() % 30000) + 500);
    await p.getByLabel("6-digit code").fill(totp(secret, Date.now() + 30000)); await p.btn("Turn off").click(); await p.waitForTimeout(1500);
  }
  await p.getByText("Off. Add an extra").waitFor(); await p.btn("Log out").click(); await p.at(/#\/login/);
  await login(p, a); await inside(p);
});

test("change the password, and see other devices go", async () => {
  const a = await person("Cy"), p = await device(), q = await device(), next = `pw-${randomUUID()}`;
  await login(p, a); await inside(p); await login(q, a); await inside(q);
  await p.go("settings/privacy"); await p.getByText("Signed in on 3 devices").waitFor(); // the test's own client is the third
  await p.getByRole("button", { name: "Manage login" }).click(); await p.locator(".st-devices li").nth(2).waitFor(); await p.shot("d-devices"); await p.getByRole("button", { name: "Close login" }).click();
  await p.getByRole("button", { name: "Manage change" }).click();
  await p.getByLabel("Current password").fill("not-the-password"); await p.getByLabel("New password", { exact: true }).fill(next); await p.getByLabel("Confirm new password").fill(next); await p.btn("Change password").click();
  await p.getByText("Your current password isn't right").waitFor(); await p.shot("d-password");
  await p.getByLabel("Current password").fill(a.password); await p.btn("Change password").click(); await p.getByText("Password changed").waitFor();
  assert.equal((await stored(p)).includes(next), false);
  await readDoc(q, "glance"); await q.at(/#\/login/); await q.getByText("You were signed out").waitFor();
  await login(q, a); await q.getByText("don't match an account").waitFor(); await login(q, a, next); await inside(q);
  // signed out from elsewhere while the site was closed: the next visit clears what was kept
  await q.goto("about:blank"); ok(await (await signIn(a.email, next)).auth.signOut({ scope: "others" }));
  await q.goto(APP); await q.at(/#\/login/); await q.getByText("You were signed out").waitFor();
  assert.equal((await stored(q)).includes(a.me), false, "a signed out computer keeps nothing");
});

test("forgotten password, and a new email address", async () => {
  const a = await person("Fay"), p = await device(), next = `pw-${randomUUID()}`, email = `fay2-${randomUUID().slice(0, 8)}@example.com`;
  await p.go("forgot"); await p.shot("d-forgot"); await p.getByLabel("Email").fill(a.email); await p.btn("Email me a link").click(); await p.getByRole("heading", { name: "Check your email" }).waitFor();
  await p.goto(await mailLink(a.email)); await p.at(/#\/reset/); await p.shot("d-reset");
  await p.goto(APP + "#/dashboard"); await p.at(/#\/reset/);
  await p.getByLabel("New password").fill(next); await p.btn("Save password").click(); await inside(p);
  await p.go("settings/account"); await p.getByLabel("Email address").fill(email); await p.btn("Save changes").click(); await p.getByText("We sent links to").waitFor(); await p.shot("d-email-change");
  await p.goto(await mailLink(email)); await p.waitForTimeout(800); await p.goto(await mailLink(a.email, 1)); await inside(p);
  await p.go("settings/account"); await p.reload(); await inside(p); await p.waitForTimeout(500);
  assert.equal(await p.getByLabel("Email address").inputValue(), email);
});

test("two tabs keep each other's work, and a dead session never says saved", async () => {
  const p = await device(); await p.go("register"); await p.btn("Continue as guest").click(); await inside(p);
  const q = await p.context().newPage(); await q.goto(APP + "#/m/pen/about/tesda"); await q.waitForTimeout(700);
  await readDoc(p, "glance"); await q.locator("main .btn.primary").first().click(); await q.waitForTimeout(300);
  await p.go("dashboard"); await p.reload(); await inside(p); assert.equal(await p.locator(".db-xp-num").innerText(), "20");
  const a = await person("Dead"), d = await device(); await login(d, a); await inside(d); await d.go("settings/privacy");
  ok(await a.auth.signOut({ scope: "others" }));
  await d.getByLabel("Profile visibility").click(); await d.btn("Save changes").click(); await d.at(/#\/login/);
  assert.equal(ok(await a.from("profiles").select("show_profile").single()).show_profile, true); assert.equal(await d.getByText("Changes saved").count(), 0);
});

test("offline work waits, then arrives", async () => {
  const a = await person("Ola"), p = await device();
  await login(p, a); await inside(p); await p.go("m/pen/about/glance"); await p.waitForTimeout(1200);
  await p.context().setOffline(true);
  await p.locator("main .btn.primary").first().click(); await p.evaluate(() => { location.hash = "#/dashboard"; });
  await p.getByText("Not saved to your account yet").waitFor(); await p.shot("d-offline");
  await p.out(); await p.at(/settings\/privacy/); await p.getByText("Log out from here").waitFor(); await p.btn("Log out").click(); await p.getByText("would be lost").waitFor(); await p.btn("Stay").click();
  await p.context().setOffline(false); await p.evaluate(() => { location.hash = "#/dashboard"; }); await savedNote(p);
  assert.deepEqual(Object.keys(ok(await a.rpc("sync_progress")).done), ["pen/about/glance"]);
});

test("profile photo, privacy, erase and delete", async () => {
  const a = await person("Del"), p = await device();
  await login(p, a); await inside(p); await p.go("settings/profile");
  await p.locator("input[type=file]").setInputFiles("process/10-final-phone.jpg"); await p.locator(".st-avatar img").waitFor(); await p.getByLabel("About you").fill("Hello"); await p.btn("Save changes").click(); await p.getByText("Changes saved").waitFor(); await p.shot("d-profile");
  const row = ok(await a.from("profiles").select("photo,bio").single()); assert.match(row.photo, /^data:image\/jpeg/); assert.equal(row.bio, "Hello");
  await p.go("settings/privacy"); await p.getByLabel("Personal information").click(); await p.btn("Save changes").click(); await p.waitForTimeout(500);
  assert.equal(ok(await a.from("profiles").select("show_personal").single()).show_personal, true);
  await readDoc(p, "glance"); await p.go("settings/privacy"); await p.btn("Erase all progress").click(); await p.btn("Erase").click(); await p.at(/#\/dashboard/); await p.waitForTimeout(500);
  assert.deepEqual(ok(await a.rpc("sync_progress")).done, {});
  await p.go("settings/privacy"); await p.btn("Delete account").click(); const mail = p.getByLabel("Your email", { exact: true }); await mail.fill("wrong@example.com"); await p.btn("Delete my account").click(); await p.getByText("isn't the email").waitFor(); await p.shot("d-delete");
  await mail.fill(a.email); await p.btn("Delete my account").click(); await p.at(/#\/login/); await p.getByText("was deleted").waitFor();
  assert.equal((await stored(p)).includes(a.me), false);
  await login(p, a); await p.getByText("don't match an account").waitFor();
});

test("choosing a module plays its emblem and lands on the module, or skips on a click", async () => {
  const p = await device(), a = await person("Nib"), act = p.locator(".mi"); await login(p, a); await inside(p);
  for (const id of ["pen", "color", "letter", "type"]) {
    await p.go("modules"); await p.locator(`a[href="#/m/${id}"]`).click(); await act.waitFor();
    if (id === "color") await p.mouse.click(5, 400);
    await act.waitFor({ state: "detached", timeout: 4000 }); await p.at(new RegExp(`#/m/${id}$`)); await p.locator(".md-tile .m-art").waitFor();
  }
});

test("phone screens fit, and the browser reported no errors", async () => {
  const a = await person("Fit"), p = await device({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  for (const r of ["login", "register", "forgot"]) { await p.go(r); await p.shot(`m-${r}`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), r); }
  await login(p, a); await inside(p);
  for (const r of ["dashboard", "class", "settings/account", "settings/privacy", "settings/notifications", "settings/help"]) { await p.go(r); await p.shot(`m-fit-${r.replace("/", "-")}`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), r); }
  assert.deepEqual(problems, []);
});

function ok({ data, error }) { assert.equal(error, null, error?.message); return data; }
