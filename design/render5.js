// uso: node render5.js <a|b|c> <carpeta>
const { chromium } = require('playwright');
const { V } = require('./parts5');
const [k, out] = process.argv.slice(2);
const BG = { a: '#F2592A', b: '#F3EFE6', c: '#FFE14D' }[k];
const scaled = (s) => V[k]('').replace('</style>', '</style><g transform="translate(512 512) scale(' + s + ') translate(-512 -512)">').replace(/<\/svg>$/, '</g></svg>');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  const shot = async (svg, name, t) => { await p.setContent(`<body style="margin:0;background:transparent">${svg}</body>`); await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${name}`, omitBackground: t }); };
  await shot(V[k](), 'icon.png', false);
  await shot(scaled(0.76), 'android-icon-foreground.png', true);
  await shot(scaled(0.85), 'splash-icon.png', true);
  await shot(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${BG}"/></svg>`, 'android-icon-background.png', false);
  await b.close();
})();
