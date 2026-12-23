// Writes README.md and assets/ from the wording below: node scripts/build.mjs
// Every SVG needs a width and height in px and a viewBox. Without them, Firefox squeezes it to half width on a 2x display.
// preserveAspectRatio="none" keeps the rows of a box in line when Safari shrinks them.
// Every height is a multiple of 4, the dither's tile, so the shadow lines up from one image to the next.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const NAME = 'Michael Murphy';
const INTRO =
  'Independent software engineer and part-time GNU/Linux enthusiast. In my spare time I build tools for coding agents, and run my homelab and Mac from Nix.';
const SITE = 'https://mich-murphy.com';
const LINKS = [
  ['site', 'mich-murphy.com', SITE],
  ['linkedin', 'michael-murphy-data', 'https://www.linkedin.com/in/michael-murphy-data/'],
];

// GitHub's README column on a desktop, and on a 390px phone
const WIDTH = { wide: 846, narrow: 308 };
const PALETTE = {
  dark: { fg: '#e6e2d6', muted: '#a39f93' },
  light: { fg: '#0f1214', muted: '#67655d' },
};
const ADVANCE = 0.62; // Monaspace's character width, in em

// The site's mark: # is ink, s is its shadow
const MARK = [
  '##############..', '##############..', '##..######..##s.', '##..######..##.s',
  '##....##....##s.', '##....##....##.s', '##..##..##..##s.', '##..##..##..##.s',
  '##..######..##s.', '##..######..##.s', '##..######..##s.', '##..######..##.s',
  '##############s.', '##############.s', '..s.s.s.s.s.s.s.', '...s.s.s.s.s.s.s',
];
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

const root = (f) => new URL(`../${f}`, import.meta.url);
const FONT = readFileSync(root('fonts/MMAr-Regular.woff2')).toString('base64');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function wrap(text, max) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    if (last && last.length + 1 + word.length > max) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines;
}

// The narrowest wrap that adds no lines, so the last line is never a lone word
function balance(text, max) {
  const count = wrap(text, max).length;
  while (wrap(text, max - 1).length === count) max--;
  return wrap(text, max);
}

const text = (x, y, size, cls, s) => `<text x="${x}" y="${y}" font-size="${size}" class="${cls}">${esc(s)}</text>`;
const rect = (x, y, w, h, fill = 'class="f"') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${fill}/>`;

// The ink fills in by ordered dither, in eight steps, then the shadow follows
function mark(x, y, px) {
  const paths = new Map();
  MARK.forEach((row, cy) =>
    [...row].forEach((c, cx) => {
      if (c === '.') return;
      const ms = c === '#' ? 200 + (BAYER[cy % 4][cx % 4] >> 1) * 90 : 1000 + (cx + cy) * 12;
      paths.set(ms, `${paths.get(ms) ?? ''}M${cx} ${cy}h1v1h-1z`);
    }),
  );
  const steps = [...paths].map(([ms, d]) => `<path class="in" style="animation-delay:${ms}ms" d="${d}"/>`);
  return `<g class="f px" transform="translate(${x} ${y}) scale(${px})">${steps.join('')}</g>`;
}

// A slice of a dithered box: a legend gives it a top edge, and bottom its foot. The right 8px hold the shadow
function box(w, h, { legend, bottom }) {
  const y0 = legend ? 10 : 0;
  const y1 = bottom ? h - 8 : h;
  const shadowTop = legend ? y0 + 8 : 0;
  const parts = [rect(0, y0, 1, y1 - y0), rect(w - 9, y0, 1, y1 - y0), rect(w - 8, shadowTop, 8, h - shadowTop, 'fill="url(#d)"')];
  if (bottom) parts.push(rect(0, y1 - 1, w - 8, 1), rect(8, y1, w - 16, 8, 'fill="url(#d)"'));
  if (!legend) return `<g class="px">${parts.join('')}</g>`;
  const gapEnd = 24 + Math.ceil(legend.length * 13 * ADVANCE);
  parts.push(rect(0, y0, 12, 1), rect(gapEnd, y0, w - 8 - gapEnd, 1));
  return `<g class="px">${parts.join('')}</g>${text(18, y0 + 4, 13, 'f', legend)}`;
}

function svg(w, h, label, body, { fg, muted }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
<style>@font-face{font-family:mm;src:url(data:font/woff2;base64,${FONT})format("woff2")}text{font-family:mm,ui-monospace,Menlo,Consolas,monospace}
.f{fill:${fg}}.m{fill:${muted}}.px{shape-rendering:crispEdges}.u{text-decoration:underline;text-underline-offset:3px}
@media(prefers-reduced-motion:no-preference){.in{opacity:0;animation:in 1ms linear forwards}}@keyframes in{to{opacity:1}}</style>
<defs><pattern id="d" width="4" height="4" patternUnits="userSpaceOnUse"><path class="f px" d="M0 0h1v1H0zM2 2h1v1H2z"/></pattern></defs>
${body}</svg>
`;
}

// Each part returns its height and body for the wide or narrow layout
const intro = (layout) => {
  const narrow = layout === 'narrow';
  const lines = balance(INTRO, narrow ? 27 : 60);
  const [x, y, size, lead] = narrow ? [15, 90, 14, 21] : [84, 44, 15, 24];
  const h = Math.ceil(((narrow ? 74 : 26) + lines.length * lead + 24) / 4) * 4;
  return [h, box(WIDTH[layout], h, { legend: NAME, bottom: true }) + (narrow ? mark(15, 28, 2) : mark(20, 30, 3)) +
    lines.map((l, i) => text(x, y + i * lead, size, 'f', l)).join('')];
};
const link = ([key, value], i) => (layout) => {
  const [pad, column] = layout === 'narrow' ? [15, 80] : [20, 88];
  const legend = i === 0 ? 'Elsewhere' : '';
  const bottom = i === LINKS.length - 1;
  const top = legend ? 24 : 0;
  const h = top + 28 + (bottom ? 16 : 0);
  return [h, box(WIDTH[layout], h, { legend, bottom }) + text(pad, top + 18, 13.5, 'm', key) + text(pad + column, top + 18, 13.5, 'f u', value)];
};

rmSync(root('assets'), { recursive: true, force: true });
mkdirSync(root('assets'));

function image(name, href, label, part) {
  for (const [layout, w] of Object.entries(WIDTH)) {
    const [h, body] = part(layout);
    for (const [theme, colours] of Object.entries(PALETTE)) writeFileSync(root(`assets/${name}-${layout}-${theme}.svg`), svg(w, h, label, body, colours));
  }
  const src = (v) => `assets/${name}-${v}.svg`;
  // GitHub's column is the window less 434px, so below 1150px the wide layout would shrink its text too far
  return `<a href="${href}"><picture><source media="(max-width: 1150px) and (prefers-color-scheme: dark)" srcset="${src('narrow-dark')}"><source media="(max-width: 1150px)" srcset="${src('narrow-light')}"><source media="(prefers-color-scheme: dark)" srcset="${src('wide-dark')}"><img src="${src('wide-light')}" align="top" alt="${esc(label)}"></picture></a>`;
}

const blocks = [
  [image('intro', SITE, `${NAME}. ${INTRO}`, intro)],
  LINKS.map((l, i) => image(`link-${l[0]}`, l[2], `${l[0]}: ${l[1]}`, link(l, i))),
];
writeFileSync(root('README.md'), `<!-- Written by scripts/build.mjs. Change the wording there. -->\n${blocks.map((b) => `<p>\n${b.join('<br>\n')}\n</p>\n`).join('\n')}`);
