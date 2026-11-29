# Illustrating books

How the pictures for Julia and Toby were made (Oct 2026), and how to do it again for more chapters
or a new series. Tool: `tools/illustrate.mjs`. Everything it needs is in the repo.

## The short version: illustrating a new chapter

**The method (Oct 25): the board is the plan, every page is drawn on its own.** The whole chapter is drawn as one 4x4
board of 16 panels, which settles the scenes, places, light and props; earlier boards passed in as references carry them
from chapter to chapter. Then **each page is redrawn on its own at full size, with its panel as the plan** (`redraw`).
Why both: a board panel is only ~768x576 of a shared image, and small figures go wrong (two Julias on the gate, a wing
that reads as a clawed leg, a leg vanishing into a gate). Pages drawn alone (Oct 6) had good bodies but drifted in
scenery. The redraw keeps the panel's place and moment and gets the bodies right. Details in "Boards" below.

1. Write the chapter (it must pass `npm run check`) in `content/stories/toby-N.json`.
2. Draw its board, with the earlier boards it needs as references: always the previous chapter, plus any
   chapter whose places, characters or things come back (the woods from chapter 1, the playhouse from 2...).
   ```
   node tools/illustrate.mjs board toby-8 toby-7 toby-1      # ~2 min, ~$0.15
   ```
3. Look at `content/art/julia-and-toby/boards/toby-8-numbered.jpg` and choose a panel for each page: the one whose
   moment and composition fit the page best (ignore small anatomy slips, the redraw fixes those). Spare panels are fine.
   If the board is wrong as a plan (the wrong place, a scene missing), draw it again or edit it (short instruction, below).
4. Redraw each page from its panel, two takes each, then look at every take at full size (see "Check every picture"):
   ```
   node tools/illustrate.mjs redraw toby-8 1=1 2              # page 1 from panel 1, 2 takes: ~$0.15
   node tools/illustrate.mjs redraw toby-8 2=3 2              #   -> content/art/<series>/redraws/toby-8-p2-1.jpg, -2.jpg (+ -plan.jpg)
   node tools/illustrate.mjs use toby-8 1 2                   # put take 2 on page 1
   node tools/illustrate.mjs cover toby-8 3                   # optional: page 3's picture as the library cover
   node tools/push.mjs --only toby-8 --images                 # upload and publish
   ```
   The redraw prompt (in illustrate.mjs) is deliberately short: "Image 1 is a small sketch of this page. Draw it again as
   a finished full-page illustration: the same place, the same moment, the same characters in the same spots. Draw each
   character once, with natural, correct anatomy", plus the character sheets and the page's words. Don't add pose
   instructions unless a take fails, and then keep them short (see "Fixing one picture").
   About $0.75 a chapter on top of the board.
5. **Before pushing, send Eli the takes** (or the chosen ones) and get his OK. Check every picture yourself first.
6. Commit the board, the redraws, the pictures and the story JSON (each page's `panel` says "redraw <k>", or the panel it was cut from).

A new recurring character needs a sheet first (`illustrate.mjs sheet`, below) and a `cast` entry in the art file,
so every board draws them the same way. A new recurring place doesn't: the first board that shows it becomes its reference.

## Fixing one picture

- **Change only the page that's wrong.** `pick` and `use` replace one page's file; every other page stays byte for byte
  (push re-uploads them, same hash, same URL). An edit or a redraw never touches other pages unless you pick them.
- **Prefer `redraw` from the best panel** (the page's own, or another panel that fits the words better: book 1 page 10
  moved from panel 12, Toby wedged in with a wing like a leg, to panel 15, Julia and Toby at the window).
- **Keep instructions short and let the model choose the pose.** Book 1 page 3 (Oct 25), two Julias on the gate: a long
  instruction ("mid-jump, both feet in the air, arms out...") gave a stiff, strange jump; "Julia appears only once: she is
  climbing over the gate" lost a leg inside the gate; "Julia appears only once: she runs down the path into the woods,
  with the garden gate behind her" was right. Ask for the simplest pose that tells the moment (running, standing, looking)
  rather than a hard one (mid-climb, mid-jump).
- **Get Eli's OK before pushing a replacement.** A picture he hasn't seen shouldn't go live.

## Check every picture

No picture goes live unchecked. Look at each one at full size (crop and zoom on the characters) and reject it if:

- **Not age appropriate.** It should be fine for any five-year-old, not just Yara: no fangs, snarls, gore or
  realistic horror. Villains are grumpy and mysterious, not monsters. The style stays soft watercolor; a picture that
  slides into dark-fantasy realism is wrong even if the content is mild. (Oct 20: the black dragon.)
- **Bad anatomy.** Count arms, legs, hands and feet. Knees, elbows and ankles bend the right way, hands have a
  normal number of fingers, the pose is one a child's body can make. (Oct 20: Julia's bent feet in the loop.)
- **Not what the page says.** The action reads at a glance (she flies the loop, not sits inside a ring).
- **Off-model.** Characters match their sheets; places match earlier chapters.
- **Doubles and swaps.** A character drawn twice (two moments of one action in one picture), or a body part that reads as
  another (a wing like a clawed leg), or a limb disappearing into an object. These are the board's typical mistakes (Oct 25).

A failure gets a clearer `picture` and another run (draw 2-3 takes and pick the best, about 7 cents each), or a board
edit. Spell out the pose when anatomy goes wrong ("legs straight and together, feet pointing back").

## The model

- **gpt-image-2** (OpenAI) via **OpenRouter**, since Oct 2026. Key: `OPENROUTER_API_TOKEN` in the environment
  (it has a weekly spending cap, $10 since Nov 2026, on top of the account balance). About 30 seconds per picture; `pages` draws 5 at once, so a chapter takes about a minute.
- Call: `POST https://openrouter.ai/api/v1/images` (the dedicated image endpoint: chat/completions refuses this model),
  JSON body: `model`, `prompt`, `quality` (`medium`), `aspect_ratio` (`4:3`, sheets `3:4`), `n: 1`, and
  `input_references`: up to 16 `{ type: "image_url", image_url: { url: "data:image/jpeg;base64,..." } }`.
  The response has `data[0].b64_json` (a 1536x1152 PNG) and `usage.cost` in dollars; the tool prints the running total.
- **Cost at medium:** $0.049 of output per picture, plus about half a cent to a cent per reference sheet:
  5-7 cents a page. Low is ~1 cent, high ~17 (OpenAI: 1536x1024 low $0.005, medium $0.041, high $0.165).
  Medium looked right for soft watercolor; we haven't needed high.
- Why it replaced FLUX.2 [dev] on Workers AI (~7 cents a page, the first ~120 pictures): characters stay on-model
  (Julia's puffs, freckles, dungarees and red sneakers on every page), it draws the scene that's described rather
  than a figure on a blank background, and it kept text out. A dragon with no reference came out a real dragon,
  where FLUX drew a bear. FLUX is still on the Cloudflare account (`@cf/black-forest-labs/flux-2-dev`, multipart form,
  `input_image_0..3`) if it's ever needed again; see this file's git history for the old tool.

## Boards (whole-chapter grids)

The experiment that beat page-by-page drawing: give gpt-image-2 a whole chapter's raw text plus the character sheets,
and ask for ONE 4x4 grid of 16 panels. Drawn together, the panels keep their continuity without anyone spelling it out:
in chapter 6, once dusk fell it stayed dusk in every later panel, which per-page drawing never managed even with briefs.

```
node tools/illustrate.mjs board toby-1                    # -> content/art/julia-and-toby/boards/toby-1.jpg
node tools/illustrate.mjs board toby-2 toby-1             # earlier boards as references, chosen by content
node tools/illustrate.mjs pick toby-2 1=1 2=3 3=4 ...     # page=panel (panels 1-16, row by row)
node tools/push.mjs --images
```

- **Always 4x4, at 3072x2304** (OpenAI's pixel budget; 3840x2880 is refused). Panels are about 756x564 and are scaled
  up to 1024x768. One fixed grid keeps panel proportions the same everywhere; 16 panels for 8-12 pages leaves spares,
  and the best panel for each page is picked by eye. The model pads extra panels with in-between beats.
- **About $0.15 a board at medium quality** (~1.5 cents a page); high was $0.50 and looked no better.
- **Earlier boards as references** (Eli's idea) carry continuity between chapters: places, props, the playhouse.
  Pick them by content: the previous chapter, plus any chapter whose places or characters come back.
- Only character sheets go in, not setting pictures: the backyard picture drew the playhouse wrong and the board copied it.
- **Pick first; edit the board for a real miss.** 16 panels for 8-12 pages means a few always miss: skip them and use
  the ones that work. When a page has no good panel, edit the board rather than drawing that page alone:
  ```
  node tools/illustrate.mjs edit toby-4 6,7 "In panel 6, the toys shoot up OUT of the playhouse into the open sky..."
  node tools/illustrate.mjs pick toby-4 6=2:6 7=2:7         # panels 6 and 7 of edit 2 (boards/toby-4.2.jpg)
  ```
  An edit redraws the whole board (the model needs to see it all), but `pick` takes only the panels you name: every other page
  keeps its picture, byte for byte (push re-uploads them, same hash, same URL). Keep the change short and let the model choose
  the pose: a long, specific instruction gave a stiff, odd jump (Oct 25, book 1 page 3: two Julias on the gate; the fix that
  worked was "Julia appears only once: she runs down the path into the woods, with the garden gate behind her").
  The endpoint has no masks, so `edit` passes the board itself as the reference and asks for the same board with only
  those panels changed. It works like inpainting: on Oct 7 the other panels came back almost identical, and the new
  panels match the chapter because the model sees all of it. ~$0.15 an edit. Describe the change in full sentences,
  per panel. Boards fed to later chapters are the originals.
- **Don't describe characters a chapter doesn't have.** Told what the black dragon looks like "if the story has" one,
  the chapter 5 board drew it in its last panel anyway, and chapter 6 copied it from that board. The tool now
  describes a sheetless character only when the chapter's text mentions it.
- `pick` cuts panels along the white gutters (it fails loudly if it doesn't find a 4x4 grid) and records `panel` on the page.
- 3x3 left a blank band; 5x5 made thumbnails and padded the story with repeats.

## Art direction file

`content/art/julia-and-toby.json`:

- `style`: one paragraph appended to every prompt. Ours: soft watercolor with colored-pencil lines, warm light,
  rounded friendly shapes, simple backgrounds, expressive faces; cozy, a little magical.
  **Always end with "No text, no letters, no words anywhere in the image."** Text in a picture would compete
  with the words she's reading, and models love adding signs and labels.
- `size`: `[1024, 768]`, 4:3 landscape. Right for the reader: about half the iPad screen in landscape at 2x,
  full width on a phone. Character sheets are drawn portrait at 768x1024.
- `cast`: one entry per recurring character or object:
  - `look`: a precise visual description (hair, clothes, colours, size). This goes into both the sheet prompt
    and every page prompt that uses the sheet, so write it once and reuse it.
  - `match`: lowercase words that mean "this cast member is in the page" (see cast detection below).
  - `object: true` for things, not characters (the playhouse). Changes the sheet prompt to "the object alone,
    empty, no people or animals". Without it, the playhouse sheets all came with a child standing in front.

### Julia and Toby's cast (approved sheets in content/art/julia-and-toby/)

| Cast | Look | Picked |
|---|---|---|
| julia | 6, curly brown hair in two puffs, freckles, yellow t-shirt, blue denim dungarees, red sneakers | candidate 2 |
| toby | small young dragon (big-dog size), pure white scales shimmering with tiny pink, green and blue sparkles, round friendly face, big dark eyes, small wings, soft rounded spikes, long tail | candidate 2 |
| playhouse | small plastic playhouse, pink walls, window and door, green roof | candidate 2 (object) |
| blackdragon | big round grumpy storybook villain: charcoal scales with a purple sheen, short blunt horns, amber eyes, mouth closed, no fangs | candidate 3 (Oct 20) |

Julia's look is ours, not Tom's; he can change it (edit `look`, redraw her sheet, then redraw the pages she's in).
All candidates are kept in `candidates/` so a different pick is just a copy.

### The black dragon (Oct 20)

At first the black dragon had no sheet, only a description ("menacing and frightening, nothing cute"), and chapter 7
drew him as a realistic dark-fantasy monster with fangs, out of the book's style. Yara liked him, but he was too much
for most kids. Now he has a sheet (`blackdragon.jpg`) and a softer `look`: a grumpy, brooding villain, ominous but
never frightening to a five-year-old. Chapter 7 pages 10-12 are panels 14-16 of edit 2 (`boards/toby-7.2.jpg`).
**The dark pictures are kept in `content/pictures/toby-7-dark/`** (10-12.jpg; the original board is unchanged) in case
we want them back for Yara.

Chapter 7 page 8 (loop the loop) was redrawn the same day with `pages`, not from the board: panel 12 showed Julia
sitting inside a ring of sparkles, and a board edit kept the ring because it copies the old panel. Drawn alone from a
`picture` that says the trail is behind her, not around her, the ring was gone on the first try, but her legs bent oddly. Three more takes with the pose spelled out; the second
was clean. That's where the "Check every picture" step came from.

His cast entry has `sheetWhenNamed: true`: his sheet goes into a board or edit only when the chapter's text names him
(a match word), since a sheet for a character the chapter doesn't have gets drawn into it anyway.
When drawing chapter 8, pass `toby-7.2` as a reference board rather than `toby-7`, so the old dragon doesn't come back.

## The per-page method (for one-off redraws)

Before boards (Oct 6), every page was drawn on its own: `illustrate.mjs pages <story> [page ...]`, with the
settings, page briefs and cast below steering each one. It still works for redrawing a single page, but its
pictures don't share light or props with their neighbours the way board panels do.

### Settings (places)

Pages set in the same place should look like the same place, so places get reference pictures too.
`settings` in the art file has one entry per recurring place with a `look`; `node tools/illustrate.mjs sheet "<series>" <setting> 1`
draws an empty landscape view of it, and the pick is copied to `content/art/<series>/<setting>.jpg` like a character sheet.
Each page names its place: `"setting": "backyard"`. The setting picture is passed as the last reference, with
"keep the same place, layout and landmarks, seen from whatever angle suits the scene". A setting without a picture
(Super-Tall Peak, seen once) is described in words only.
A setting's `with` lists cast that always comes along: the backyard brings the playhouse sheet, because without it
the model copied the playhouse from the backyard picture (a wooden cottage with a heart on the door).

Julia and Toby: `backyard` (cream house, back step, lawn, playhouse in the far corner, wooden fence and gate),
`woods` (the clearing past the gate: big oak, mossy stump, fallen log, small pond), `cave` (the black dragon's cave),
`peak` (words only).

Before settings, pages whose `picture` named no place came out on a plain cream background (chapter 1 pages 5-10).

### Page briefs

Every page of Julia and Toby carries a full brief, written by reading the whole book the way an art director would:

- `cast`: exactly who and what is in the picture. Characters with sheets go in as references; props (scooter,
  backpack, kite, paints, teacup, toys, tin can, branch) are `object` cast entries described in words, so the scooter
  stays red from chapter to chapter.
- `setting` and `time` ("a sunny afternoon", "dusk: pink and orange sky..."), so a scene keeps its place and light.
- `picture`: names, not "the girl", and the state of things carried over from earlier pages: paint still on Toby,
  the bent wheel, the tin can stuck in the oak, Toby calm and focused (not happy) while Julia floats.

Why not send the whole book to the image model: it costs little, but image models follow long prompts loosely and
pull in things from other pages. The continuity is worked out once, in text, where it can be read and corrected.
When writing a new chapter, write its briefs the same way, reading the chapters before it.

### Per-page cast

A page can list its cast explicitly, `"cast": ["julia", "toby"]`, which overrides match words. Use it when matching
gets it wrong: chapter 1 page 9 mentions the play house in its text but happens in the woods, and the black dragon
pages (ch7 p10-12) must not get Toby's sheet. A cast member with no sheet (the black dragon) is described in words.

### Prompts

**Sheet:** `<style> Character reference sheet: <look> Shown full body, standing, facing three-quarters toward the
viewer, on a plain warm off-white background. One single figure, centered.` Seeds 1001-1004 for the 4 candidates.

**Page:** `<style> Image 1 is the reference for <look of cast 1> Keep this exact design, colours and outfit.
Image 2 is ... Scene: <page.picture>. The words on this page of the story are: "<page.text>"`

- The scene comes from the page's `picture` field in the story JSON. Write it as a short visual description
  (who, doing what, where, mood): "the dragon looking down guiltily". It's the main lever for a better picture.
- The page text is included for context (emotion, objects mentioned).
- References are passed in cast order, then the setting (gpt-image-2 takes up to 16).

### Cast detection (who's on a page)

A cast member is included when one of its `match` words appears as a whole word in the page's `picture` or
`text` (lowercased, possessive 's stripped). Julia matches julia/girl/she/her; Toby matches toby/dragon;
the playhouse matches "play house"/"playhouse".

Lessons:
- **A missed match draws a generic character.** "patting the dragon's nose" missed Toby (before possessives were
  stripped) and produced a green dragon. If a page shows the wrong-looking character, check its `picture` text
  mentions them by a match word.
- Over-matching is mostly harmless (an extra reference rarely adds a stray character), but watch pronouns:
  "she" also matches Julia when "she" is someone else (a dragon mum). Add an explicit word to the scene instead.
- Scenes with only incidental characters (the cat, the dog, the big dragon on the peak) get no reference;
  they'll vary between pages. If one recurs, give it a cast entry and a sheet.

## After drawing

- **Agents** making books through MCP get the short version of this file in `src/agent-guide.txt`; keep the two in step.
- **Compression.** gpt-image-2 returns 1536x1152 PNGs (~2.5 MB). `illustrate.mjs` resizes to the art size (1024 wide)
  and re-saves at JPEG quality 80 with mozjpeg (via `sharp`): ~60-100 KB, visually identical at reading size. `node tools/shrink.mjs` does the same for
  pictures added another way. 48 pictures went from 17 MB to 2.8 MB.
- Files: `content/pictures/<story-id>/<page>.jpg`, and the tool sets `page.image` = `"<story-id>/<page>.jpg"`
  in the story JSON. Committed to git (the repo is private).
- Upload: `node tools/push.mjs --images` uploads every referenced picture to the R2 bucket `yara-reads-pictures`
  and republishes the stories. Served at `/api/pictures/<key>` behind the PIN.
- Covers: `illustrate.mjs cover <story> <page>` sets `coverImage`; otherwise the library shows the drawn motif.
- The app picks up new pictures whenever the library opens; no deploy needed.

## Review and redraws

Eli and Tom review in the app. To redraw a page: improve its `picture` description if the problem is content
(wrong action, missing object), then `node tools/illustrate.mjs pages <story> <page>` (each call draws
afresh) and `node tools/push.mjs --images`. If a character drifts off-model, strengthen their `look` or redraw
their sheet; changing a sheet means redrawing every page they appear in.

## Status (Oct 2026)

- **All 7 chapters of Julia and Toby are drawn as boards** (Oct 7) and live; $1.06 for the seven boards at medium.
  Each page's `panel` in the story JSON says which panel it uses ("6", or "2:6" from edit 2); the numbered boards show them all.
- Boards were fed: 2<-1, 3<-2, 4<-2,3, 5<-4,1, 6<-5, 7<-6,1. Chapter 7's board was the best: it found Super-Tall Peak
  and the black dragon on its own.
- Board edits (Oct 7, $0.45): ch3 p2 (Julia painted on Toby instead of on paper), ch4 p6-7 (the toys whirled
  inside the playhouse instead of zooming sky-high), ch5 p1 (the playhouse in the woods).
- Kept as they are: the playhouse near the gate in chapter 7, and the scooter is pink.
- Covers are page pictures (Oct 7), chosen to be distinct per chapter without giving the plot away: ch1 p4, ch2 p2, ch3 p2,
  ch4 p4 (the bee, not the twist), ch5 p3, ch6 p5 (dusk, not the branch), ch7 p7 (never the black dragon).
- Earlier pictures (FLUX drafts, then per-page gpt-image-2) are in git history.
- Sounding out and TTS (roadmap 4) is next, now the pictures are done.

## A new series

1. Write `content/art/<series-slug>.json` (slug of the story's `series` field): style (reuse ours for a matching
   library, or change it), and a cast entry per recurring character/object.
2. Draw 4 sheet candidates each, review them side by side, copy the picks.
3. Test 3-4 pages that mix the cast differently before drawing everything: consistency problems show up there.
4. Draw all pages, upload, review in the app.

## Coloring a book's own drawings (Dragon Masters 1, Oct 22)

A book from home's black-and-white drawings colored and extended to 4:3 with `tools/kindle/recolor.mjs`: a color key of
the cast first (approved), then each drawing alone with the key and a note of who is in it (`panels` in the book's
`color.json`). Costs go to `color/costs.log`; the script stops at $5 a book (`RECOLOR_BUDGET`).

- **Boards don't fit this job.** A 4x4 board of the drawings (as for Julia and Toby) kept the drawings but couldn't tell
  the black-and-white characters apart (Shu came out orange, Bo in Drake's yellow, two Roris), and each panel cut from a
  3072 board is only ~750 px wide. One drawing at a time, with "who is in it" spelled out, got every one right.
- **Name who is in every picture**, with their colours ("Bo (cream tunic)"): a colourist can't tell children or dragons
  apart in grey.
- **Bake-off, 3 hard drawings x 7 models** (`color/bakeoff/index.html`, $1.88):
  - Nano Banana Pro (google/gemini-3-pro-image, $0.14, 1200x896) is the most faithful: the illustrator's quirks and
    line work kept. The choice for a true redo.
  - GPT Image 2.5 Sunburst (openai/gpt-image-2.5-sunburst, $0.03, 1536x1152) cleans the drawing up a little, more
    modern and a quarter of the price. **Chosen** for Dragon Masters: Eli let the quirkiness go for cost.
  - Seedream 5.0 Pro ($0.09, 2048) close behind; GPT Image 2 ($0.07) good; FLUX.3 left a pale border; Qwen 2.1 Pro washed
    out; Krea K3 Edit changed Bo's hair. Nano Banana 2.1 was out of quota at Google.
- **Grids, Oct 22** (4800x3584 at the 4K tier, cut into panels): Nano Banana Pro in a 2x2 keeps faces but softens
  line detail; at 3x3 it redraws faces and swaps hair colours. **Nano Banana 2 (google/gemini-3.1-flash-image) in a 2x2
  is the sweet spot: faithful and crisp, $0.15 a grid = $0.04 a picture.** At 3x3 it stays crisp but invents settings
  (sky behind an underground scene). Spell out hair colours too, or the cast's one redhead spreads.
- **Say where every picture happens too** (`settings`). Without it Sunburst moved 21 of 55 underground scenes outdoors
  (blue sky, trees). Read the story for it: Dragon Masters trains, sleeps and keeps its dragons underground.
- **Two-page pictures** (`spreads`): both halves stitched side by side and colored as one 16:9 picture; a half that is
  only a tail goes in `drop`.
- Dragon Masters 1: 81 pictures, $6.61 in all including the bake-offs (Sunburst itself ~$0.033 a picture).
- OpenRouter's image models change monthly: list them (`/api/v1/images/models`) before choosing, don't go from memory.

**When words aren't enough, label the drawing.** The map (008) has a winding road and a river drawn alike, and two tries with a written description still gave two rivers. Eli wrote "road", "river" and "bridge over river" on the drawing in green with arrows; with that as the input (`color/annotated/NNN.png`, which `recolor.mjs one` uses in place of the capture, telling the model the green notes are not to be drawn) it came out right the first time, with no green left in it. Likewise, in a picture with several dragons, say where each one is ("top left is Worm, not red"): a plain list of who's in it got the colors swapped.

**Covers for the library card.** The card shows a cover at about 10:9 with object-fit cover, so a book's tall cover loses its title. `recolor.mjs cover` has Nano Banana Pro redraw it at 5:4 with the scene extended at the sides and the title lettering kept, centered with a margin ($0.14; it kept the lettering exactly). Check redraws for children's faces too: a Sunburst redo gave nine-year-old Bo stubble until the note said "a smooth child's face, no beard".

**Describe the picture yourself, don't trust the model to read it.** The image models misread the drawings: a soldier became the king, Drake walked instead of riding, a river appeared from nowhere (007), Worm and Vulcan swapped colors (079), underground rooms went outdoors. Claude reads the drawings better than they do. So before coloring, write each picture's description from looking at the original and reading its page of the story: who is where, doing what, on what, and where it happens; and say what is NOT in it when the model is likely to add it (no crown, no river). After, compare each result with its original and its text, and redo what's wrong.
`recolor.mjs cover <book> <model> 5:4 <picture>` does the same for a book with no cover of its own: Mittu's cover was a low-resolution page picture (832px, blurry edges); Nano Banana Pro redrew it sharp and wider, the artwork unchanged ($0.14).

## A book from home with a style reference (Wild Kratts book 2, Nov 29)

A new story written for Yara as a book from home (kind "book", private to her account), drawn to match an earlier
book: `tools/illustrate-home.mjs`. It is the Julia and Toby method (sheets, then a board, then every page redrawn
from its panel) with three changes: it works on one long book, so a board covers a range of pages; the first
reference for sheets and boards is a page from the earlier book (`content/art/<art>/style.jpg`), which is how the new
book got the same red sub and the same cartoon look; and `contact` lays out plan, take 1 and take 2 for each page side
by side, which is how the takes get chosen.

The steps, for 54 pages in 7 chapters:

1. Sheets: 2 candidates per character, about 11 cents per character. Look at all of them together and copy the picks.
2. Boards: one per one or two chapters (7 to 15 drawn pages each), each passing on the board before it. About 16 cents each.
   Look at every numbered board before redrawing: what a board gets wrong, every redraw from it gets wrong too, unless a note fixes it.
3. Redraws: two takes per page, run two pages at a time. About 13 cents a page.
4. `contact` for 4 pages at a time, pick with `use`, redraw the misses with a short note.

The whole book came to about $10: $1 of sheets, $0.80 of boards, the rest redraws and retries.

**Money and limits.** The OpenRouter key has a weekly cap ($10) separate from the account balance, and the account
holds back budget for each image still being drawn: with $2 left, 4 images at once got `402 in_flight_budget_exhausted`
even though each costs 6 cents. A whole book needs more than one week's cap; check `/api/v1/key` (`limit_remaining`)
and `/api/v1/credits` before starting, and ask Eli for headroom up front instead of stopping halfway.

### What the model did, and what fixed it

- **It draws people the text names, even when the style says not to.** The style said "no humans are drawn", and the
  board prompt said the brothers appear only as silhouettes; the boards drew them anyway, as cartoon men in blue and
  green caps, in a third of the panels. The redraw note "No people: the two men appear only as two small dark
  silhouettes behind the sub's glass dome" worked every time. So expect to fix it in the redraw, and choose panels
  knowing the note will remove the people.
- **A sheet passed as a reference gets drawn.** Pages set inside the sub, with the sub's sheet in their cast, got a toy-sized
  sub sitting in the cabin. A page's `cast` lists only what is visible in the picture: inside a vehicle, leave the vehicle out.
- **It fills crowds with famous designs.** Asked for "Pip's pals" on a reef, the board drew clownfish and a blue tang.
  Name the species of background characters in the board note ("other parrotfish in different colours").
  A note in the redraw doesn't remove what the panel already has: change the board, or choose another panel.
- **A sequence in the text becomes copies in the picture.** "It gets out of its box. Then it gets out of the next box.
  Then it gets out of a box inside a box" drew three honey badgers. Ask for "only ONE honey badger" and show the rest
  as empty boxes.
- **Anatomy goes cartoon when an animal acts like a person.** The squid pointed with a human hand on the end of its
  arm; the aye-aye's long finger came out as a stick it was holding; the colossal squid drifted into an octopus (round
  head, no fins). Notes that worked: "a squid, not an octopus: a long pointed body with two fins at the top end, eight
  arms and two longer tentacles"; "its own very long, bony middle finger, part of its hand, not a stick".
- **It takes the setting literally.** A fish lay on the floor of the sub's dry cabin, because the panel had it there.
  Say where each animal can be ("Pip is outside in the sea").
- **Notes are short and say what to show, not how to pose.** The same lesson as Julia and Toby.

### Real photos in a drawn book

Eli wanted some real photos of the animals among the drawings, with the text pointing at them ("This is a real one.
Look at its claws."). One per animal, six in the book.

- **Wikimedia Commons** search works well through the API (`generator=search`, `gsrnamespace=6`, `filetype:bitmap` in
  the query, `prop=imageinfo` with `extmetadata` for `LicenseShortName` and `Artist`). But downloading from a script
  soon gets `429 ... does not comply with our robot policy`: Wikimedia wants a User-Agent with contact details, and
  we don't put Eli's in requests.
- **iNaturalist** has no such problem: `api.inaturalist.org/v1/observations?taxon_name=<latin name>&photo_license=cc-by,cc0&quality_grade=research&order_by=votes`
  gives photos with `license_code` and `attribution`; swap `square` for `original` in the URL for the full size.
  Good for animals; Commons is better for scenes (a mother and calf sperm whale, a lion mid-roar).
- Crop to 4:3 with sharp's attention strategy (`resize(1280, 960, { fit: 'cover', position: sharp.strategy.attention })`),
  then look at each crop. Choose photos that are friendly at five: no kills, no teeth bared at the camera.
- Credit each one: the page's `credit` field ("Aye-aye, by Barry Stewart, CC BY, iNaturalist"), and all of them in the book's `source`.

### Private books in a public repo

A book from home lives in `content/home/<id>/`, which git-crypt encrypts. In a cloud session without the git-crypt
key, git would commit it as plain text, so don't: list the folder in `.git/info/exclude` and keep the served copies
in D1 and R2. Characters from a TV show stay out of the drawings (animals and our own sub only); the art file and
sheets for such a book stay with it.
