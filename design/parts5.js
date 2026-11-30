const fs = require('fs');
const FONT = fs.readFileSync('/home/user/picturinder/node_modules/@expo-google-fonts/inter-tight/800ExtraBold/InterTight_800ExtraBold.ttf').toString('base64');
const C = { bg:'#F3EFE6', ink:'#111111', cream:'#F3EFE6', paper:'#FFFFFF', yellow:'#FFE14D', keep:'#D7F75B', del:'#F2592A', group:'#2F7FE0', again:'#C9C2FF' };
// Mismos glifos que la app (cuadrícula de 48, trazo 7)
const G = {
  right: 'M5 24 H39 M25 9 Q27 22 42 24 M25 39 Q27 26 42 24',
  left: 'M43 24 H9 M23 9 Q21 22 6 24 M23 39 Q21 26 6 24',
  down: 'M24 5 V39 M9 25 Q22 27 24 42 M39 25 Q26 27 24 42',
  up: 'M24 43 V9 M9 23 Q22 21 24 6 M39 23 Q26 21 24 6',
};
const glyph = (name, cx, cy, size, color = C.ink) =>
  `<g transform="translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 48})"><path d="${G[name]}" fill="none" stroke="${color}" stroke-width="7"/></g>`;
const dot = (name, cx, cy, r, fill, border = r * 0.07) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${C.ink}" stroke-width="${border}"/>${glyph(name, cx, cy, r * 1.15)}`;
const font = `<style>@font-face{font-family:IT;src:url(data:font/ttf;base64,${FONT})}</style>`;
const photo = (tf, w, h, inner = C.group, pic = C.ink, fs = 150) => `<g transform="${tf}">
  <rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="${w*0.06}" fill="${C.paper}"/>
  <rect x="${-w/2 + w*0.09}" y="${-h/2 + w*0.09}" width="${w*0.82}" height="${h*0.66}" rx="${w*0.025}" fill="${inner}" stroke="${C.ink}" stroke-width="${w*0.03}"/>
  <text x="0" y="${-h/2 + w*0.09 + h*0.33}" text-anchor="middle" dominant-baseline="central" font-family="IT" font-size="${fs}" letter-spacing="${-fs*0.03}" fill="${pic}">PIC</text></g>`;
const wrap = (bg, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${font}${bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ''}${inner}</svg>`;

const V = {
  // 1: la foto y el gesto de guardar (flecha a la derecha)
  a: (bg = C.del) => wrap(bg, `${photo('translate(430 450) rotate(-8)', 470, 560)}${dot('right', 690, 690, 165, C.keep, 14)}`),
  // 2: los cuatro gestos, como en la pantalla de bienvenida
  b: (bg = C.bg) => wrap(bg, `${dot('left', 330, 330, 175, C.del, 14)}${dot('right', 694, 330, 175, C.keep, 14)}${dot('down', 330, 694, 175, C.group, 14)}${dot('up', 694, 694, 175, C.again, 14)}`),
  // 3: la foto en el centro y las cuatro direcciones alrededor
  c: (bg = C.yellow) => wrap(bg, `${photo('translate(512 512) rotate(-6)', 400, 470, C.group, C.ink, 128)}
     ${glyph('left', 150, 512, 190)}${glyph('right', 874, 512, 190)}${glyph('up', 512, 130, 190)}${glyph('down', 512, 894, 190)}`),
};
module.exports = { V, C, wrap, dot, photo, glyph };
