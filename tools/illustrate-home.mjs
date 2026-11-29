// Pictures for a book from home (content/home/<id>/book.json) drawn like Julia and Toby: sheets, a 4x4 board per
// group of chapters, every page redrawn on its own from its panel. Unlike illustrate.mjs it works on one long book
// (boards cover page ranges, not story files) and takes a style reference: a page from an earlier book, so a new book
// matches it. See docs/illustration.md, "A book from home with a style reference".
//   BOOK=<id> ART=<art-file-slug> node tools/illustrate-home.mjs sheet <cast> [n]
//   ... board <name> <firstPage>-<lastPage> [earlierBoard ...]
//   ... redraw <page>=<board>:<panel> [takes] ["note"]
//   ... use <page> <k>
//   ... contact <out.jpg> <page> ...          plan | take 1 | take 2 for each page, to choose from
// The art file content/art/<ART>.json is as for illustrate.mjs; content/art/<ART>/style.jpg is the style reference.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const root = new URL('..', import.meta.url).pathname;
const BOOK = process.env.BOOK, ART = process.env.ART;
if (!BOOK || !ART) throw new Error('set BOOK=<book id> and ART=<art file slug>');
const bookFile = join(root, 'content/home', BOOK, 'book.json');
const art = JSON.parse(readFileSync(join(root, 'content/art', `${ART}.json`), 'utf8'));
const dir = join(root, 'content/art', ART);
const STYLE = join(dir, 'style.jpg');
let spent = 0;

const webJpeg = (buf, width = 1024) => sharp(buf).resize({ width, withoutEnlargement: true }).jpeg({ quality: 80, progressive: true, mozjpeg: true }).toBuffer();

async function draw(prompt, refs = [], [width, height] = [1024, 768]) {
  const body = JSON.stringify({
    model: 'openai/gpt-image-2', prompt, quality: 'medium',
    ...(width > 2000 ? { size: `${width}x${height}` } : { aspect_ratio: width > height ? '4:3' : width < height ? '3:4' : '1:1' }),
    input_references: refs.map((file) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${readFileSync(file).toString('base64')}` } })),
    n: 1,
  });
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://openrouter.ai/api/v1/images', { method: 'POST', headers: { authorization: `Bearer ${process.env.OPENROUTER_API_TOKEN}`, 'content-type': 'application/json' }, body });
    const data = await res.json().catch(() => ({}));
    const image = data.data?.[0]?.b64_json;
    if (image) { spent += data.usage?.cost || 0; return Buffer.from(image, 'base64'); }
    if (attempt >= 3) throw new Error(`failed: ${res.status} ${JSON.stringify(data.error || data).slice(0, 300)}`);
    await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
}

const book = () => JSON.parse(readFileSync(bookFile, 'utf8'));
const sheets = (cast) => cast.filter((c) => existsSync(join(dir, `${c}.jpg`)));

async function preview(stem) {
  const W = 1536, H = 1152;
  const nums = Array.from({ length: 16 }, (_, i) => {
    const x = (i % 4) * (W / 4) + 14, y = Math.floor(i / 4) * (H / 4) + 14;
    return `<rect x="${x}" y="${y}" width="58" height="46" rx="10" fill="#3b1f4a" opacity="0.85"/><text x="${x + 29}" y="${y + 34}" font-family="sans-serif" font-size="30" font-weight="bold" fill="#fff" text-anchor="middle">${i + 1}</text>`;
  }).join('');
  await sharp(join(dir, 'boards', `${stem}.jpg`)).resize(W, H).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${nums}</svg>`) }]).jpeg({ quality: 82 }).toFile(join(dir, 'boards', `${stem}-numbered.jpg`));
}

const grid = async (board) => {
  const { data, info } = await sharp(board).greyscale().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, white = (v) => v > 235;
  const colWhite = (x) => { let n = 0; for (let y = 0; y < H; y += 4) n += white(data[y * W + x]); return n / (H / 4) > 0.97; };
  const rowWhite = (y) => { let n = 0; for (let x = 0; x < W; x += 4) n += white(data[y * W + x]); return n / (W / 4) > 0.97; };
  const spans = (len, isWhite) => { const out = []; let start = null; for (let i = 0; i <= len; i++) { const w = i === len || isWhite(i); if (!w && start === null) start = i; if (w && start !== null) { if (i - start > len / 10) out.push([start, i]); start = null; } } return out; };
  const cols = spans(W, colWhite), rows = spans(H, rowWhite);
  // Boards are asked for as 4x4, but the model sometimes draws more rows (4x5 for 18 pages): follow the gutters it drew.
  if (cols.length >= 2 && rows.length >= 2) return { cols, rows };
  // fall back to an even split
  const even = (len) => [0, 1, 2, 3].map((i) => [Math.round((i * len) / 4) + 6, Math.round(((i + 1) * len) / 4) - 6]);
  console.warn(`${board}: grid ${cols.length}x${rows.length}, using an even split`);
  return { cols: even(W), rows: even(H) };
};

async function cutPanel(boardName, panel) {
  const board = join(dir, 'boards', `${boardName}.jpg`);
  const { cols, rows } = await grid(board);
  const [x0, x1] = cols[(panel - 1) % cols.length], [y0, y1] = rows[Math.floor((panel - 1) / cols.length)];
  return sharp(board).extract({ left: x0 + 3, top: y0 + 3, width: x1 - x0 - 6, height: y1 - y0 - 6 }).resize(1024, 768, { fit: 'cover' }).toBuffer();
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'sheet') {
  const [id, n = 2] = args;
  const c = art.cast[id];
  mkdirSync(join(dir, 'candidates'), { recursive: true });
  const prompt = c.object
    ? `${art.style} Image 1 is a page from the first book of this series: match its drawing style exactly${id === 'sub' ? ', and draw the very same red sub' : ''}. Reference sheet: ${c.look} The object alone, no people or animals, three-quarter side view, on a plain warm off-white background, centered.`
    : `${art.style} Image 1 is a page from the first book of this series: match its drawing style exactly. Character reference sheet: ${c.look} Shown full body, facing three-quarters toward the viewer, on a plain warm off-white background. One single figure, centered.`;
  await Promise.all(Array.from({ length: Number(n) }, async (_, i) => {
    const size = [1024, 768];
    writeFileSync(join(dir, 'candidates', `${id}-${i + 1}.jpg`), await webJpeg(await draw(prompt, [STYLE], size)));
  }));
  console.log(`${id}: ${n} candidates  $${spent.toFixed(2)}`);
} else if (cmd === 'board') {
  const [name, range, ...earlier] = args;
  const [a, b] = range.split('-').map(Number);
  const pages = book().pages.slice(a - 1, b);
  const cast = [...new Set(pages.flatMap((p) => p.cast || []))];
  const sh = sheets(cast);
  mkdirSync(join(dir, 'boards'), { recursive: true });
  const refs = [STYLE, ...sh.map((c) => join(dir, `${c}.jpg`)), ...earlier.map((e) => join(dir, 'boards', `${e}.jpg`))];
  const said = [`Image 1 is a page from the first book of this series: match its drawing style and its red sub.`,
    ...sh.map((c, i) => `Image ${i + 2} is ${art.cast[c].look} Keep this exact design.`),
    ...earlier.map((e, i) => `Image ${sh.length + i + 2} is the board for an earlier part of the same book: keep its places, objects, colours and style.`)].join(' ');
  const text = pages.map((p, i) => `Page ${i + 1}: ${p.photo ? `(a real photo goes here; draw a panel of ${p.photo} anyway) ` : ''}${p.text.replace(/\n/g, ' ')}${p.note ? ` [Picture: ${p.note}]` : ''}`).join('\n');
  const prompt = `${art.style}

Illustrate this part of a children's picture book as ONE image: a 4 by 4 grid of 16 equal picture-book panels, read left to
right, top to bottom, following the story in order. Each panel is its own complete 4:3 illustration of one moment.
Thin plain white gutters between panels. No panel borders, no numbers, no captions, no speech bubbles, no text of any kind.
Keep the characters, places, objects, light and time of day consistent from panel to panel, as one illustrator drawing one book.
${art.boardNote || ''}

Reference images: ${said}

The pages:
${text}`;
  const png = await draw(prompt, refs, [3072, 2304]);
  await sharp(png).jpeg({ quality: 88, mozjpeg: true }).toFile(join(dir, 'boards', `${name}.jpg`));
  await preview(name);
  console.log(`board ${name} (pages ${range})  $${spent.toFixed(2)}`);
} else if (cmd === 'redraw') {
  const [spec, takes = 2, note = ''] = args;
  const [pageStr, from] = spec.split('=');
  const [boardName, panel] = from.split(':');
  const n = Number(pageStr);
  const page = book().pages[n - 1];
  mkdirSync(join(dir, 'redraws'), { recursive: true });
  const plan = join(dir, 'redraws', `p${n}-plan.jpg`);
  writeFileSync(plan, await webJpeg(await cutPanel(boardName, Number(panel))));
  const sh = sheets(page.cast || []);
  const refs = [plan, ...sh.map((c) => join(dir, `${c}.jpg`))];
  const who = sh.map((c, i) => `Image ${i + 2} is the reference for ${art.cast[c].look} Keep this exact design and colours.`).join(' ');
  const prompt = `${art.style} Image 1 is a small sketch of this page. Draw it again as a finished full-page illustration: the same place, the same
moment, the same characters in the same spots. Draw each character once, with natural, correct anatomy. ${who}
The words on this page of the story are: "${page.text.replace(/\n/g, ' ')}" ${note}`.replace(/\s+/g, ' ');
  await Promise.all(Array.from({ length: Number(takes) }, async (_, k) => {
    writeFileSync(join(dir, 'redraws', `p${n}-${k + 1}.jpg`), await webJpeg(await draw(prompt, refs)));
  }));
  console.log(`page ${n} from ${from}: ${takes} takes  $${spent.toFixed(2)}`);
} else if (cmd === 'use') {
  const [n, k] = args;
  const b = book();
  const out = join(root, 'content/home', BOOK, `${String(n).padStart(2, '0')}.jpg`);
  writeFileSync(out, readFileSync(join(dir, 'redraws', `p${n}-${k}.jpg`)));
  b.pages[Number(n) - 1].image = `${BOOK}/${String(n).padStart(2, '0')}.jpg`;
  b.pages[Number(n) - 1].panel = `redraw ${k}`;
  writeFileSync(bookFile, JSON.stringify(b, null, 2));
  console.log(`page ${n} = redraw ${k}`);
}
else if (cmd === 'contact') {
  const [out, ...pages] = args;
  const w = 640, h = 480, comps = [];
  pages.forEach((n, r) => ['plan', '1', '2'].forEach((k, c) => {
    const f = join(dir, 'redraws', `p${n}-${k}.jpg`);
    if (existsSync(f)) comps.push({ f, left: c * w, top: r * h, label: `p${n} ${k}` });
  }));
  const label = (t) => Buffer.from(`<svg width="${w}" height="${h}"><rect width="130" height="44" fill="#000" opacity=".7"/><text x="10" y="32" font-size="28" fill="#fff" font-family="sans-serif">${t}</text></svg>`);
  const parts = await Promise.all(comps.map(async (x) => ({ input: await sharp(x.f).resize(w, h).composite([{ input: label(x.label) }]).toBuffer(), left: x.left, top: x.top })));
  await sharp({ create: { width: 3 * w, height: pages.length * h, channels: 3, background: '#fff' } }).composite(parts).jpeg({ quality: 80 }).toFile(out);
}
