# VGRAPHIQ: process

How a 116-screen Canva prototype became a working site, with what was measured, decided, broken and fixed. Images are in work order.

## 1. The source

![Nine source screens](process/01-source-screens.jpg)

**What:** nine of the 116 prototype screens. Exported from Canva as 1600 x 900 JPGs plus one PDF (`tools/fetch_canva.py`).
**How analysed:** page text came from the PDF's text layer with PyMuPDF. Tables on pages 94 and 95 are pictures, so they were read by eye from the page images.
**Decided:** keep the identity (warm wash, VQ monogram, rust-textured wordmark, gradient cards, purple for progress, grey artboard with red trace). Replace what hurt use: text fading into its background, justified paragraphs, cards inside cards, fixed scores ("00500 points", "Progress: 50%").

![Contact sheet, pages 49 to 60](process/02-source-contact-sheet.jpg)

**What:** one of ten contact sheets used to map the course structure: learn, drill, transfer, self check, for each lesson.
**Found:** Letter shaping, Typography and Color harmony lesson 3 have no lesson content. They ship as "In preparation". Copy errors were corrected (Profiency, submmited, Anologous, "left clip", a wrong tip on the 60-30-10 stage). Page 51 repeats lesson 2's subtitle on lesson 3.

## 2. Measured colors

![Palette tokens](process/03-palette-tokens.jpg)

**What:** the tokens in `css/tokens.css`.
**How measured:** `tools/palette.py` samples pixels at fixed points. Button gradient #feefc6, #f8e2a8, #ed8467, #e06057. Bar #e15e4c, #f38d1e, #ffdb83. Table head #ffbc54. Pill #c8d1da.
**Broke:** the purple sample hit an edge pixel. #8b4583 was picked by eye from a zoomed crop.
**Decided:** body text is ink #211a1f and never a gradient. Two colors come from the subject itself: #2f6fe4 for anchors, focus and selection, #d92b3a for the learner's own path.

## 3. The Bézier game

![Phone states of the Bézier game](process/05-bezier-phone.jpg)

**What:** levels 3, 7 and 8 at 390 x 844, before and after tracing.
**How it scores:** both paths are sampled every 8 units. The trace passes when at least 97% of the model lies within 9 units of it, and 93% of it lies within 9 units of the model. 70 points for accuracy, 30 for spare nodes.
**Broke and fixed:**
- The result card covered the drawing. The finished shape now scales to 74% (55% on phones) and moves up.
- There was no way to drop one handle, so the car needed handles it should not have. Clicking the last point now drops its front handle, as in Illustrator.
- On phones the 800-unit artboard made shapes tiny. Tall screens now crop to the shape plus the mirror image of every handle, because a handle outside the crop cannot be grabbed again.
- The status line pushed the artboard down mid-drag. Its height is now reserved.

## 4. First drafts that failed review

![Color diagrams, first draft](process/06-failed-diagrams.jpg)

**What:** all twelve color diagrams on one sheet at 350 px.
**Broke:** six wheels piled on top of each other, legend text one word per line, swatch names cut off, a strip overflowing its card.
**Cause:** the figure's class was `cd-` plus its name, which matched inner classes such as `cd-ratio`, so the figure inherited its own children's layout. Inner classes were renamed.
**Check added:** no element inside a figure may have a scroll width above its client width at 280, 350 and 500 px.

![Lesson views, first draft](process/07-failed-learn-views.jpg)

**Broke:** a rule meant for diagrams (`.lp-visual svg`) also hit the icon inside the Reset button and blew it up to about 200 px. Content sat in the left 60% of the sheet. The lesson header used 170 px of a 720 px screen.
**Fixed:** diagrams size themselves, text-only steps use a centered 44 rem column, the header became one row, and the slide controls stick to the bottom so Next is always in view.

![Color games, first draft](process/08-failed-games.jpg)

**Broke:** highlighted wedges were painted under their neighbors, so one side looked cut. Feedback re-centered the page and moved the answers.
**Fixed:** wheel drawn in three layers (neutral, highlighted, hit area). Feedback space is reserved, and the wheel's bounding box is now identical before and after an answer.

## 5. Result

![Final screens](process/09-final-screens.jpg)

![Final phone screens](process/10-final-phone.jpg)

**Checks:** all ten levels traced with real pointer events on desktop, three on a phone viewport. 26 unit tests cover scoring, color maths and saved progress. A scripted walk goes from a blank browser through register, eight slides, five levels, file, self check, unlock, dashboard, reload, log out and erase.
**Speed:** the first visit to a lesson took 830 ms on a local server because its files loaded in a chain of four. Screens are now fetched in the background after the first paint, and the same visit takes under 100 ms.

## 6. Re-check with Impeccable 4.13.20, and Docker

**How:** `impeccable detect --cdp` against a seeded learner on 29 screens at 1280 x 800 and 375 x 812, so it could reach pages behind the profile gate.
**Found and fixed:** tables and color figures framed inside the lesson sheet (card in a card), game headings only 1.19 times the body size because an old rule beat the new one, a dashboard with one long column (Notes moved to the side), an icon tile stacked over a heading on phones, single words left on a last line.
**Also changed:** reduced motion used to cut every transition to 1 ms. Movement is still off, but color and opacity now fade, so feedback stays visible.
**Left alone:** the hover shift in pen diagrams (measured, no box on the page changes size), the dashed drop zone, the even spacing in the account form.
**Docker:** nginx, non-root, read-only, 30 MB. This PC has no WSL, so the container is built and checked on GitHub's runners: every site file is compared byte for byte and private files must return 404.

## 7. Demo account version

![Profile photo, password and two-factor screens](process/11-demo-account.jpg)

**What:** profile photo upload, and acted-out password, two-factor, login activity, privacy, Google sign-in, leaderboard and file hand-in. The version before this is frozen at `/vgraphiqlegacy/`.
**Decided:** kept the deck's rows, order and labels from the Privacy & Security screen, in the site's calmer white rows. Manage opens in place, so no dialog is needed.
**Checked:** a typed password was searched for in localStorage, sessionStorage and the exported JSON, with no match. A 4000 x 2600 image saves as about 6 KB. A full browser storage shows an error and leaves the record intact. `impeccable detect` is clean on all seven changed screens at both sizes.

## 8. Production version with a database

![Dashboard, class page, devices, two-factor, offline and code screens](process/12-production.jpg)

**What:** real accounts, sync between devices, classes, file hand-in with feedback, two-factor and device sign-out on Supabase, in the `production` branch.
**How it was checked:** GitHub's runners start a full Supabase stack. 13 tests try to break the access rules and 12 drive the app in a browser with real email links. The screens above come from those runs.
**What broke:** the "Saved to your account" line stopped updating because it registered itself before the page transition had attached it. A visitor with an expired link was sent to Register, where the message was not shown. An independent review found 12 more, among them a cached copy left on a remotely signed out computer and a "saved" message when the database had changed nothing. Each fix that can be tested has a test.

## Module opening

![Each emblem acting out its skill, folded to finished](process/13-emblem-acts.jpg)

**What:** each module logo acts out what the module teaches. The nib clicks an anchor and pulls handles, the wheel fans open hue by hue, a block is dragged into an A by its corners, and a text frame is drawn and typed into.
**How it was checked:** the last pose of each act was compared with the original logo, pixel by pixel. None differed.

![Choosing Letter shaping, 12.5 frames per second](process/14-module-opening.jpg)

**The move:** the card grows to fill the screen (420 ms), the logo folds up on the way (230 ms), acts for 900 ms, then shrinks into the module's header (460 ms). About 1.6 s in all, and any click or key skips it. Recorded at 1280 and 375 px wide, the slowest frame took 50 ms.
**What broke:** the tile jumped from cream to gold on landing, because the big gradient and the small one don't match. The real tile now shows underneath while the big one fades for 220 ms. The new Log out button also ran past the edge at 320 and 720 px.

## Color drill picture

![Both color drills with the wheel, on desktop and phone, and a pen drill unchanged](process/15-color-drill.jpg)

**What:** the color drills showed the pen nib. They now show a twelve-hue wheel with a complementary pair, redrawn as a vector from the owner's reference. The fills were sampled from it, from `#ff2600` at the top clockwise to `#d2298e`, with `#2e2e2e` for the line and rings.

## Takeaways

1. Read a slide deck in full before choosing an architecture. 116 screens turned out to be two lessons' worth of repeated patterns, so the site is one lesson player fed by data.
2. Export both images and PDF from Canva. The PDF gives exact text, the images catch tables that are pictures.
3. Prototype numbers are placeholders. Derive every score, lock and percentage from one saved record or leave it out.
4. Never let a container's class name be built from a value that inner classes also use.
5. Do not size `svg` by descendant selector. Icons inside buttons will match.
6. A builder's "layout verified by numbers" is not a look. Render every component on one sheet and open it before accepting it.
7. In a drawing tool, test with real pointer events for every level. Unit tests passed while the car could not be finished.
8. When cropping an interactive canvas, include where handles can go, not only the shape.
9. Reserve space for status and feedback text. Anything that appears must not move what the hand is on.
10. For lazy-loaded screens, preload after the first paint. A chain of imports feels like a dead click.
11. A class name passed as a modifier can collide with a global one. `mark("nav")` gave the logo the whole navigation bar's styles.
12. GitHub Pages from a branch publishes every file in the repo. Deploy a chosen folder when the repo holds notes.

13. Send reviewers back to anything they were told to skip. The color games were skipped while being rebuilt, and the late review found that a double click could score a round the learner never saw.
14. In Figma, bind variables only to opaque paints. Binding turned translucent whites solid, which hid the color swatches. Look at every imported frame, not a sample.

15. Scan gated screens with a seeded browser session. A plain URL scan only ever sees the sign-up page.
16. A Pages deploy can fail right after a good upload because GitHub cannot find the artifact yet. Retry once in the workflow.

17. Two GitHub Pages sites under one account share an origin. Give each its own storage key before publishing the second.
18. A demo password form still gets real passwords typed into it. Say so on the form, turn off autofill, and store only the date.

19. Write a logo animation as `pose(0..1)`. It can then play, reverse, freeze and be compared with the original art.
20. Start an opening on the click and load the page under it, so the animation covers the wait instead of adding one.

## Rebuild the figures

The source export is not in the repo. Fetch it again with `tools/fetch_canva.py` into `reference/`, sample colors with `tools/palette.py`, and trace the wordmark with `tools/wordmark.py`. Screens come from the running site (`python tools/serve.py`) at 1280 x 800 and 390 x 844.
