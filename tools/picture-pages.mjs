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
  // The Whale and the Squid: the whales and the squid, no sub. The squid drawings that came out as octopuses are out.
  'wild-kratts-1': [5, 9, 11, 22, 24, 32, 36],
  // Lamps in the Deep: the six real photos, and the animal drawings without the sub.
  'wild-kratts-2': [1, 3, 15, 30, 33, 40, 43, 46, 47, 52],
};

const PICTURE = ['image', 'photo', 'credit'];
const DRAWING_NOTES = ['cast', 'panel']; // how a page's picture was drawn: meaningless once it has none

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

if (import.meta.url === `file://${process.argv[1]}`) {
  const [src, out = src] = process.argv.slice(2);
  const book = picturePages(JSON.parse(readFileSync(src, 'utf8')));
  writeFileSync(out, JSON.stringify(book, null, 2) + '\n');
  console.log(`${book.id}: ${book.pages.length} pages, ${book.pages.filter((p) => p.image).length} of them pictures`);
}
