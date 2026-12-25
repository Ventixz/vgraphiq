# Production setup

The `production` branch is the version with real accounts. It is the same static site, plus a [Supabase](https://supabase.com) project that holds the database, logins and files.

## Why Supabase

The site has no server, so the database has to be safe to call straight from the browser. Supabase is Postgres with logins, two-factor, private file storage and row level security, where the database checks every request against who is asking. Classes, learners and hand-ins are related records, which Postgres handles well. Firebase would also work without a server, but class rankings and rosters are awkward in a document store. Neon, Turso and Cloudflare D1 are only databases: they would need a backend and a login system written on top.

## What you need

| What | Why |
|---|---|
| A Supabase project | Database, logins, files |
| An email sender with your own domain (Resend, Postmark, Amazon SES) | Supabase's built-in email only reaches your own team, 2 per hour. Without this, nobody else can confirm an account or reset a password |
| A web address of its own, such as `vgraphiq.example.com` | Logins are kept in the browser per address. On `ventixz.github.io` every other Pages site under the account could read them |
| Google OAuth client (optional) | Only for "Continue with Google" |

The Free plan is enough to try it: 50,000 monthly users, 500 MB of database, 1 GB of files. It pauses after a week without use and has no backups, so use Pro before real students depend on it.

## Steps

1. Create the project at supabase.com and pick a region near your learners.
2. Make an access token under Account, Access Tokens.
3. From this folder, with the token in `SUPABASE_ACCESS_TOKEN`:

   ```
   npx supabase@3.8.0 link --project-ref <ref>
   npx supabase@3.8.0 db push
   ```

4. In the dashboard, set what migrations do not carry:

   | Where | Setting |
   |---|---|
   | Authentication, URL configuration | Site URL and one redirect URL: the exact address of the site, ending in `/` |
   | Authentication, Email | Confirm email on. Secure email change on. Require current password on. Minimum length 10. Leaked password protection on (Pro) |
   | Authentication, SMTP | Your email sender |
   | Authentication, Multi-factor | Authenticator app on |
   | Authentication, Google (optional) | Client ID and secret |
   | Authentication, Attack protection | Consider a CAPTCHA. The app does not have one yet, so turning it on needs a small change to the login forms |

5. Point the app at the project, then commit the two files it changes:

   ```
   node tools/configure.mjs https://<ref>.supabase.co sb_publishable_...  [--google]
   ```

   Both values are public. Never use a secret key here; the script refuses one.
6. Host the site files (`index.html`, `assets`, `css`, `js`, `practice`) at the address from step 4. `docker compose up --build` serves them too.
7. Sign up with an address outside your team, reset its password, and hand in a file as a test learner.

## How access works

- Owning a class is the only thing that makes someone an instructor, and only for the learners in it. The "Instructor" role in a profile is a label.
- A learner is in one class at a time. When they leave, the owner loses access to their files at once.
- Every policy and function calls `private.allowed()`: the session must still exist, and an account with two-factor on must have entered a code. Signing out a device therefore cuts it off immediately.
- Progress can only be written through `sync_progress()`, which keeps the better value.
- Files are private. The database checks every download, and no lasting links are issued. Removing a learner also changes the class code.

## Known limits

- Scores are worked out in the browser. The database checks that they are in range, not that they were earned, so treat rankings as friendly and grade from the files.
- There are no backup codes for two-factor. The app tells people to write down the setup key. To let someone back in, delete their factor under Authentication, Users.
- Login tokens are kept in the browser's local storage, as Supabase does by default. The content security policy blocks outside scripts.
- Each lesson keeps one file of 10 MB at most, for up to five lessons per module. One person can use 400 MB if they try hard, so watch storage on the Free plan.
- A device that is signed out from elsewhere clears its saved copy the next time the site is open there. Work it never managed to send is kept for that account.
- Notifications appear while the app is open. Nothing is emailed.
- New lesson steps need no database change as long as they keep the names `read`, `drill`, `transfer`, `check` and `reflect`. A new kind of step or game has to be added to `private.is_step` or `private.is_score`.
- Before real students use it, publish a privacy notice and decide who answers data requests. Some learners may be minors.

## Tests

`npm test` covers the scoring and merge rules. The Backend workflow starts a full Supabase stack on every push and runs `tests/live/`: what the database refuses, then the app in a browser with real email links. To run it yourself you need Docker:

```
npx supabase@3.8.0 start
npx supabase@3.8.0 status -o env      # gives SB_URL, SB_KEY and SB_SECRET their values
node --test tests/live/backend.test.mjs
```
