// Regenerate the two palettes with: node scripts/render-terminal.mjs
import {readFileSync, writeFileSync} from 'node:fs';
const assets = new URL('../assets/', import.meta.url);
const palettes = {
  dark: {bg:'#000000', ink:'#33ff66', dim:'#8eb499', edge:'#21422c', accent:'#ffc266', line:'#8cffae'},
  light: {bg:'#faf8ee', ink:'#114c31', dim:'#455c49', edge:'#c2cbb8', accent:'#8b440a', line:'#314a32'},
};

// Text-mode tracing of corvus-noctis/web/www/icons/corvus-logo.png.
// The asterisks are the lantern beneath the raven's beak.
const raven = [
  '             ..+++++++++..',
  '         .+++..         ..+++.',
  '       +#..                 ..#+',
  '     +#.                       .#+',
  '   .#.                           .#.',
  '  .#.            ..++..           .#.',
  ' .#.          .#########+..        .#.',
  ' #.         .######+ ########+.     .#',
  '.#         .####################+    #.',
  '++        .###############+++..*..   ++',
  '++        +############.      ***    ++',
  '++        ############.       ***    ++',
  '.#        ###########.        ***    #.',
  ' ##+#++++++++++++++#++++++++++++++#+##',
  ' .#..+             +             +..#.',
  '  .#...            +            +.*#.',
  '   .#..+           +          *+.+#.',
  '     +#.+.         +         .++#+',
  '       +#++.       +      *.+##+',
  '         .+###+..  +  ..+###+.',
  '             ..++#####++..',
];
const file = (name, content) => writeFileSync(new URL(name, assets), content + '\n');
const mono = "ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace";
function image(width,height,title,desc,body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
<title id="title">${title}</title><desc id="desc">${desc}</desc>
${body}
</svg>`;
}
function boot(c) {
  const reveal = sec => `style="--delay:${sec}s" class="reveal"`;
  const glyphs = raven.map((row, i) => {
    const runs = [...row.matchAll(/\*+|[^ *]+/g)].map(match => {
      const x = (344 + match.index * 4.95).toFixed(2);
      const length = (match[0].length * 4.95).toFixed(2);
      const color = match[0].startsWith('*') ? c.accent : c.ink;
      return `<tspan x="${x}" fill="${color}" textLength="${length}" lengthAdjust="spacingAndGlyphs">${match[0]}</tspan>`;
    });
    return `<text y="${(76+i*7.3).toFixed(1)}" ${reveal((3.08+i*.075).toFixed(3))}>${runs.join('')}</text>`;
  }).join('\n');
  return image(568,292,'Corvus Noctis boot screen',
    'Boot ROM initializes the serial console and loads the Rust kernel. Corvus Noctis v0.2.0 for aarch64 displays its raven and lantern, then waits for login.',
    `<defs><pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 .5H4" stroke="${c.line}" opacity=".065"/></pattern></defs>
<style>
@keyframes reveal{from{opacity:0}to{opacity:1}}
@keyframes bootcursor{0%,76%,84%,92%{opacity:0}80%,88%,96%,100%{opacity:1}}
@media(prefers-reduced-motion:no-preference){.reveal{animation:reveal .12s steps(2,end) var(--delay) both}.cursor{animation:bootcursor 6s steps(1,end) 1 both}}
</style>
<rect width="568" height="292" fill="${c.bg}"/><rect x="6.5" y="6.5" width="555" height="279" fill="none" stroke="${c.edge}"/>
<path d="M7 24V7h17m520 0h17v17M7 268v17h17m520 0h17v-17" fill="none" stroke="${c.ink}" stroke-width="2"/>
<g font-family="${mono}" fill="${c.ink}">
<path d="M25 49h518M25 242h518" stroke="${c.edge}"/>
<path d="M26 25h4v11h-4zm7 0h2v11h-2zm5 0h5v11h-5zm8 0h2v11h-2z" fill="${c.accent}"/>
<text x="59" y="36" font-size="15" font-weight="bold" letter-spacing="1">CORVUS / BOOT ROM</text>
<text x="542" y="36" text-anchor="end" fill="${c.dim}" font-size="15">tty0</text>
<g fill="${c.dim}" font-size="16"><text x="26" y="78" ${reveal(.15)}>bios: init uart0 <tspan fill="${c.accent}">[ok]</tspan></text>
<text x="26" y="101" ${reveal(.85)}>load: rust kernel <tspan fill="${c.accent}">[ok]</tspan></text></g>
<g font-size="53" font-weight="bold" letter-spacing="-2" ${reveal(1.7)}>
<text x="22" y="159">CORVUS</text><text x="22" y="205">NOCTIS</text></g>
<text x="26" y="229" font-size="15" fill="${c.dim}" ${reveal(2.3)}>CORVUS NOCTIS v0.2.0 [aarch64]</text>
<g xml:space="preserve" font-size="10" font-weight="bold">${glyphs}</g>
<text x="26" y="270" font-size="17" fill="${c.accent}" ${reveal(4.95)}>tty0: awaiting login</text><rect class="cursor" x="241" y="256" width="9" height="16" fill="${c.ink}"/></g>
<rect width="568" height="292" fill="url(#scan)" pointer-events="none"/>`);
}
function cursor(c) {
  return image(16,20,'Terminal cursor','A blinking block cursor.',`<style>@keyframes blink{50%{opacity:0}}@media(prefers-reduced-motion:no-preference){rect{animation:blink 1.2s step-end infinite}}</style><rect x="2" y="3" width="10" height="14" fill="${c.ink}"/>`);
}

// Keep the historical sample tied to the original chart in this repository.
const source = readFileSync(new URL('coding-obsession.svg',assets),'utf8');
const samples = [...source.matchAll(/<text text-anchor="middle"[^>]*font-size="12">([0-9]+)<\/text>/g)].map(m=>Number(m[1]));
if (samples.length !== 14 || samples.reduce((a,b)=>a+b,0)!==380) throw Error('Check the date range and chart labels against the stats snapshot.');
function htop(c) {
  const peak = Math.max(...samples);
  const bars = samples.map((n,i)=>{
    const x=25+i*37, h=Math.round(n/peak*57);
    return `<g><rect x="${x}" y="${116-h}" width="24" height="${h}" fill="${n===peak ? c.accent:c.ink}"/><text x="${x+12}" y="${109-h}" fill="${c.ink}">${n}</text><text x="${x+12}" y="139" fill="${c.dim}">${String(i+7).padStart(2,'0')}</text></g>`;
  }).join('\n');
  return image(568,153,'htop — Corvus main','Daily commits for 7–20 November 2026, Brussels time. Counts: '+samples.join(', ')+'.',
    `<rect width="568" height="153" fill="${c.bg}"/><rect x=".5" y=".5" width="567" height="152" fill="none" stroke="${c.edge}"/>
<g font-family="${mono}"><text x="24" y="29" font-size="16" font-weight="bold" fill="${c.ink}">commits / day</text><text x="543" y="29" text-anchor="end" font-size="15" fill="${c.dim}">NOV 2026</text>
<path d="M22 116.5h523" stroke="${c.edge}"/><g font-size="14" text-anchor="middle">${bars}</g></g>`);
}
for (const [mode, colors] of Object.entries(palettes)) {
  const suffix = mode==='dark' ? '' : '-light';
  file('boot'+suffix+'.svg',boot(colors));
  file('cursor'+suffix+'.svg',cursor(colors));
  file('htop'+suffix+'.svg',htop(colors));
}
