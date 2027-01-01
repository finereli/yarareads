// Turns a book with a picture on every page into a book of text pages with a few picture pages between them
// (Eli, Jan 1, for the Wild Kratts books: a picture on every page was distracting, and the drawings of the sub and
// the brothers weren't good; the animals came out better). Each picked picture gets a page of its own (text "", shown
// whole by the reader) right after the page of text it belongs to; every other picture is dropped.
//
//   node tools/picture-pages.mjs <book.json> [out.json]      picks come from PICKS by the book's id
//
// PICKS are indices into the book's pages as they were with a picture on every page. A book that already has
// picture pages is left as it is, so running it twice changes nothing.
import { readFileSync, writeFileSync } from 'node:fs';

export const PICKS = {
  // The Whale and the Squid: the whales and the squid, no sub. A squid has an eye on each side of its head, so only the
  // squid drawings that show one eye are in: most of the others have both on the front, like a face (Eli, Jan 1).
  'wild-kratts-1': [5, 9, 11, 13, 15, 24, 28, 36],
  // Lamps in the Deep: the six real photos, and the animal drawings without the sub.
  'wild-kratts-2': [1, 3, 15, 30, 33, 40, 43, 46, 47, 52],
};

// Books to repage too: characters to aim for on a page of text. Without a picture the whale book's pages (about 24 words)
// left the card half empty; 200 is about 40 words, as in Dragon Masters (Eli, Jan 1).
export const REPAGE = { 'wild-kratts-1': 200 };

// Lines to change, [from, to]. "Only one animal has an eye that big" was heard as the squid having one eye (Eli, Jan 1).
export const FIXES = {
  'wild-kratts-1': [['Only one animal has an eye that big. A giant squid!', 'Only a giant squid has eyes that big!']],
};

const PICTURE = ['image', 'photo', 'credit'];
const DRAWING_NOTES = ['cast', 'panel']; // how a page's picture was drawn: meaningless once it has none

export function fixText(book, fixes = FIXES[book.id] || []) {
  const change = (text) => fixes.reduce((t, [from, to]) => t.replace(from, to), text);
  return { ...book, pages: book.pages.map((p) => ({ ...p, text: change(p.text) })) };
}

export function picturePages(book, picks = PICKS[book.id]) {
  if (!picks) throw new Error(`no picks for ${book.id}`);
  if (book.pages.some((p) => p.image && !p.text.trim())) return book; // done already
  const pages = book.pages.flatMap((page, i) => {
    const text = Object.fromEntries(Object.entries(page).filter(([k]) => !PICTURE.includes(k) && !DRAWING_NOTES.includes(k)));
    if (!picks.includes(i) || !page.image) return [text];
    return [text, { text: '', ...Object.fromEntries(PICTURE.filter((k) => page[k]).map((k) => [k, page[k]])) }];
  });
  return { ...book, pages };
}

// Cuts the text into even pages of about `target` characters, between sentences. A picture keeps its place right after the
// text it belongs to, a chapter still starts a page, and a break never falls inside someone's speech. Breaks where a page
// already ended are preferred. `repaged` marks a book that's done, so a second run changes nothing.
export function repage(book, target = REPAGE[book.id]) {
  if (!target || book.repaged) return book;
  const pages = [];
  let run = [];
  const flush = () => { if (run.length) pages.push(...cut(run, target)); run = []; };
  for (const page of book.pages) {
    if (page.chapter || !page.text.trim()) flush();
    if (page.text.trim()) run.push(page);
    else pages.push(page);
  }
  flush();
  return { ...book, pages, repaged: target };
}

function cut(run, target) {
  const parts = []; // sentences; `ends` marks the last one of an old page
  for (const page of run) {
    const sentences = page.text.trim().split(/(?<=[.!?]["”]?)\s+(?=["“]?[A-Z])/);
    sentences.forEach((text, i) => parts.push({ text, ends: i === sentences.length - 1 }));
  }
  const n = parts.length, best = [{ cost: 0 }];
  for (let j = 1; j <= n; j++) {
    best[j] = { cost: Infinity };
    for (let i = 0; i < j; i++) {
      const text = parts.slice(i, j).map((p) => p.text).join(' ');
      // An odd quote mark means a speech runs over the break. Away from an old page's end, a page shouldn't open by
      // carrying on a speech ('"Deep enough to...'), or with a word whose meaning stayed on the page before ("Its suckers").
      const next = parts[j]?.text || '';
      const split = (text.match(/"/g) || []).length % 2 ? 1e6 : 0;
      const loose = j < n && !parts[j - 1].ends ? 2500 + (next.startsWith('"') ? 1e5 : /^(It|Its|He|His|She|Her|They|Their|And|But|This|That|All that)\b/.test(next) ? 8000 : 0) : 0;
      const over = Math.max(0, text.length - target * 1.2) ** 2;
      const cost = best[i].cost + (text.length - target) ** 2 + 4 * over + split + loose;
      if (cost < best[j].cost) best[j] = { cost, i, text };
    }
  }
  const out = [];
  for (let j = n; j > 0; j = best[j].i) out.unshift({ text: best[j].text });
  const { text, ...rest } = run[0]; // the chapter title, if the run starts one
  return out.map((p, k) => (k ? p : { ...p, ...rest }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [src, out = src] = process.argv.slice(2);
  const book = repage(picturePages(fixText(JSON.parse(readFileSync(src, 'utf8')))));
  writeFileSync(out, JSON.stringify(book, null, 2) + '\n');
  console.log(`${book.id}: ${book.pages.length} pages, ${book.pages.filter((p) => p.image).length} of them pictures`);
}
