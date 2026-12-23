// Writes README.md and assets/ from the wording below: node scripts/build.mjs
// The SVGs have no viewBox, so they stretch to GitHub's column without rescaling and the 1px dither stays sharp.
// Every height that stacks is a multiple of 4, the dither's tile, so the shadow lines up from one image to the next.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const NAME = 'Michael Murphy';
const INTRO =
  'Independent software engineer and part-time GNU/Linux enthusiast. I build tools for coding agents, and run my homelab and Mac from code.';
const GITHUB = 'https://github.com/mich-murphy';
const SITE = 'https://mich-murphy.com';
const PROJECTS = [
  ['pi-extensions', 'TypeScript', 'Pi coding agent extensions, from session messaging to Vim keys'],
  ['memory', 'Rust', 'Archives Claude Code, Codex and Pi sessions to S3 storage'],
  ['nix-config', 'Nix', 'One flake for my Mac and a cloud dev machine'],
  ['home-infra', 'Terraform', 'A one-server Proxmox homelab, with Ansible and Compose'],
];
const LINKS = [
  ['site', 'mich-murphy.com', SITE],
  ['linkedin', 'michael-murphy-data', 'https://www.linkedin.com/in/michael-murphy-data/'],
  ['feed', 'atom.xml', `${SITE}/atom.xml`],
];

const PALETTE = {
  dark: { fg: '#e6e2d6', muted: '#a39f93', edge: '#3e454a' },
  light: { fg: '#0f1214', muted: '#67655d', edge: '#b3b0a6' },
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
const font = (f) => readFileSync(root(`fonts/${f}.woff2`)).toString('base64');
const FACES = { a: font('MMAr-Regular'), k: font('MMKr-Regular') };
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

const text = (x, y, size, cls, s, attrs = '') => `<text x="${x}" y="${y}" font-size="${size}" class="${cls}"${attrs}>${esc(s)}</text>`;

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

// A slice of a dithered box. Its right edge is 8px in, to leave room for the shadow
function box(h, { top = false, bottom = false, legend = '', divider = 0 }) {
  const y0 = top ? 10 : 0;
  const y1 = bottom ? h - 8 : h;
  const shadowTop = top ? y0 + 8 : 0;
  const inset = (dx, body) => `<svg x="${-dx}" width="100%" height="${h}">${body}</svg>`;
  const gap = legend ? Math.ceil(legend.length * 13 * ADVANCE) + 12 : 0;
  return `<g class="px"><rect x="100%" y="${shadowTop}" width="8" height="${h - shadowTop}" fill="url(#d)" transform="translate(-8 0)"/>
${bottom ? inset(8, `<rect x="16" y="${y1}" width="100%" height="8" fill="url(#d)"/>`) : ''}
<rect class="f" y="${y0}" width="1" height="${y1 - y0}"/><rect class="f" x="100%" y="${y0}" width="1" height="${y1 - y0}" transform="translate(-9 0)"/>
${top ? `<rect class="f" y="${y0}" width="12" height="1"/>${inset(8, `<rect class="f" x="${20 + gap}" y="${y0}" width="100%" height="1"/>`)}` : ''}
${bottom ? inset(8, `<rect class="f" x="8" y="${y1 - 1}" width="100%" height="1"/>`) : ''}
${divider ? inset(divider + 8, `<rect class="e" x="${2 * divider + 8}" y="${h - 1}" width="100%" height="1"/>`) : ''}</g>
${legend ? text(18, y0 + 4, 13, 'a f', legend) : ''}`;
}

function svg(h, label, body, theme) {
  const c = PALETTE[theme];
  const faces = Object.entries(FACES).filter(([k]) => body.includes(`class="${k} `));
  return `<svg xmlns="http://www.w3.org/2000/svg" height="${h}" role="img" aria-label="${esc(label)}">
<style>${faces.map(([k, d]) => `@font-face{font-family:mm${k};src:url(data:font/woff2;base64,${d})format("woff2")}.${k}{font-family:mm${k},ui-monospace,Menlo,Consolas,monospace}`).join('')}
.f{fill:${c.fg}}.m{fill:${c.muted}}.e{fill:${c.edge}}.px{shape-rendering:crispEdges}.u{text-decoration:underline;text-underline-offset:3px}
@media(prefers-reduced-motion:no-preference){.in{opacity:0;animation:in 1ms linear forwards}}@keyframes in{to{opacity:1}}</style>
<defs><pattern id="d" width="4" height="4" patternUnits="userSpaceOnUse"><path class="f px" d="M0 0h1v1H0zM2 2h1v1H2z"/></pattern></defs>
${body}</svg>
`;
}

// Each part returns its height and body for the wide or narrow layout
const intro = (narrow) => {
  const lines = wrap(INTRO, narrow ? 27 : 52);
  const [x, y, size, lead] = narrow ? [15, 90, 14, 21] : [84, 44, 15, 24];
  const h = Math.ceil(((narrow ? 74 : 26) + lines.length * lead + 24) / 4) * 4;
  return [h, box(h, { top: true, bottom: true, legend: NAME }) + (narrow ? mark(15, 28, 2) : mark(20, 30, 3)) + lines.map((l, i) => text(x, y + i * lead, size, 'a f', l)).join('')];
};
const cap = (legend) => () => [24, box(24, { top: true, legend })];
const project = ([name, lang, desc], last) => (narrow) => {
  const pad = narrow ? 15 : 20;
  const lines = wrap(desc, narrow ? 28 : 64);
  const h = 36 + lines.length * 20 + (last ? 16 : 0);
  return [h, box(h, { bottom: last, divider: last ? 0 : pad }) + text(pad, 22, narrow ? 15 : 16, 'a f u', name) +
    text('100%', 22, 12.5, 'k m', lang, ` text-anchor="end" transform="translate(${-pad - 8} 0)"`) +
    lines.map((l, i) => text(pad, 43 + i * 20, narrow ? 13 : 13.5, 'a m', l)).join('')];
};
const link = ([key, value], last) => (narrow) => {
  const pad = narrow ? 15 : 20;
  const h = last ? 44 : 28;
  return [h, box(h, { bottom: last }) + text(pad, 18, 13.5, 'a m', key) + text(pad + (narrow ? 80 : 88), 18, 13.5, 'a f u', value)];
};

rmSync(root('assets'), { recursive: true, force: true });
mkdirSync(root('assets'));

function image(name, href, label, part) {
  for (const layout of ['wide', 'narrow'])
    for (const theme of ['light', 'dark']) writeFileSync(root(`assets/${name}-${layout}-${theme}.svg`), svg(...((([h, body]) => [h, label, body])(part(layout === 'narrow'))), theme));
  const src = (v) => `assets/${name}-${v}.svg`;
  // GitHub's column is the window less 434px from 1012px up, and the wide layout needs 606px
  return `<a href="${href}"><picture><source media="(max-width: 1040px) and (prefers-color-scheme: dark)" srcset="${src('narrow-dark')}"><source media="(max-width: 1040px)" srcset="${src('narrow-light')}"><source media="(prefers-color-scheme: dark)" srcset="${src('wide-dark')}"><img src="${src('wide-light')}" width="100%" align="top" alt="${esc(label)}"></picture></a>`;
}

const isLast = (list, i) => i === list.length - 1;
const blocks = [
  [image('intro', SITE, `${NAME}. ${INTRO}`, intro)],
  [
    image('projects', `${GITHUB}?tab=repositories`, 'Projects', cap(`Projects · ${PROJECTS.length}`)),
    ...PROJECTS.map((p, i) => image(`project-${p[0]}`, `${GITHUB}/${p[0]}`, `${p[0]} (${p[1]}): ${p[2]}`, project(p, isLast(PROJECTS, i)))),
  ],
  [image('elsewhere', SITE, 'Elsewhere', cap('Elsewhere')), ...LINKS.map((l, i) => image(`link-${l[0]}`, l[2], `${l[0]}: ${l[1]}`, link(l, isLast(LINKS, i))))],
];
writeFileSync(root('README.md'), `<!-- Written by scripts/build.mjs. Change the wording there. -->\n${blocks.map((b) => `<p>\n${b.join('\n')}\n</p>\n`).join('\n')}`);
