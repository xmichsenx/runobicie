// Definicje zaklęć. Kształt -> zaklęcie.
export const SPELLS = {
  spark: { shape: 'line', name: 'ISKRA', desc: 'Szybki, tani pocisk', dmg: 9, mana: 7, cd: 0, speed: 46, r: 0.2, homing: 1.2, col: 0xffd23a, css: '#ffd23a', kind: 'proj', knock: 1.5 },
  disarm: { shape: 'v', name: 'ROZBRÓJ', desc: 'Przerywa i blokuje czary na 1,8 s', dmg: 8, mana: 18, cd: 3, speed: 36, r: 0.26, homing: 1.1, col: 0xff3355, css: '#ff4a66', kind: 'proj', knock: 7 },
  ice: { shape: 'caret', name: 'LODOWIEC', desc: 'Spowalnia na 3 s', dmg: 15, mana: 20, cd: 1.5, speed: 32, r: 0.28, homing: 1.0, col: 0x5fe3ff, css: '#6fe6ff', kind: 'proj', knock: 2 },
  fire: { shape: 'tri', name: 'KULA OGNIA', desc: 'Wybucha i podpala', dmg: 24, mana: 28, cd: 2, speed: 23, r: 0.36, homing: 0.7, aoe: 3.4, col: 0xff7a1a, css: '#ff8a2a', kind: 'proj', knock: 7 },
  bolt: { shape: 'z', name: 'PIORUN', desc: 'Trafia natychmiast', dmg: 19, mana: 28, cd: 2.5, col: 0xb18cff, css: '#c0a0ff', kind: 'hitscan', knock: 3 },
  shield: { shape: 'circle', name: 'TARCZA', desc: 'Blokuje, na początku odbija', mana: 20, cd: 3, col: 0x59a8ff, css: '#6fb6ff', kind: 'self', dur: 2.6, reflect: 0.8 },
  heal: { shape: 's', name: 'UZDROWIENIE', desc: 'Leczy 30 HP w 2,5 s', mana: 34, cd: 9, col: 0x7dff5a, css: '#8dff6a', kind: 'self', amount: 30, dur: 2.5 },
  void: { shape: 'spiral', name: 'OSOBLIWOŚĆ', desc: 'Czarna dziura: wciąga i miażdży', dmg: 10, mana: 55, cd: 14, speed: 17, r: 0.42, homing: 0.6, col: 0xe03cff, css: '#ee70ff', kind: 'proj', knock: 0 },
};
export const ORDER = ['spark', 'disarm', 'ice', 'fire', 'bolt', 'shield', 'heal', 'void'];
export const BY_SHAPE = Object.fromEntries(ORDER.map((k) => [SPELLS[k].shape, k]));
