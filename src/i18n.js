// Wszystkie teksty gry. Domyślny język: angielski.
const EN = {
  title: 'RUNOBICIE – Wizard Duels', sub: 'Wizard duels. No exams, no mercy.',
  play: 'FIGHT!', book: 'RUNE BOOK', mana: 'mana',
  keyMouse: 'MOUSE', keyRmb: 'RMB', keySpace: 'SPACE', aim: 'aim', draw: 'hold and draw, release to cast', move: 'move', jump: 'jump', dash: 'dash',
  sens: 'Mouse sensitivity', assist: 'Aim assist', sound: 'SOUND', vMaster: 'Master', vMusic: 'Music', vSfx: 'Effects', musicOn: 'Music (M)', mute: 'Mute all (N)',
  pause: 'PAUSED', resume: 'RESUME', quit: 'MAIN MENU', again: 'REMATCH', next: 'NEXT OPPONENT', dashHud: 'DASH',
  round: (n) => `ROUND ${n}`, ready: 'READY?', go: 'FIGHT!', ko: 'KNOCKOUT!', down: "YOU'RE DOWN!", win: 'VICTORY!', lose: 'DEFEAT',
  winLine: (n) => `${n} is picking teeth up off the floor.`, quote: (s) => `“${s}”`,
  stRounds: 'Rounds', stDmg: 'Damage dealt', stCasts: 'Spells cast', stAcc: 'Average rune accuracy', stBest: 'Best rune', stRefl: 'Projectiles reflected',
  hint: 'Aim, hold RMB and draw a rune from the bottom right corner, then release',
  crit: 'CRITICAL!', interrupted: 'INTERRUPTED!', disarmed: 'DISARMED!', block: 'BLOCKED', reflect: 'REFLECTED!', what: 'WHAT WAS THAT?', unknown: 'unknown rune', perfect: 'PERFECT',
  notReady: 'NOT READY YET', noMana: 'NOT ENOUGH MANA',
  st: { disarm: 'DISARMED', slow: 'FROZEN', burn: 'BURNING', shield: 'SHIELD', heal: 'HEALING' },
  webgl: 'This game needs WebGL 2. Turn on hardware acceleration in your browser and reload the page.',
  spells: {
    spark: ['SPARK', 'Fast, cheap projectile'], disarm: ['DISARM', 'Interrupts and blocks spells for 1.8 s'], ice: ['ICE LANCE', 'Slows for 3 s'], fire: ['FIREBALL', 'Explodes and burns'],
    bolt: ['LIGHTNING', 'Hits instantly'], shield: ['SHIELD', 'Blocks, reflects right after casting'], heal: ['HEAL', 'Restores 30 HP over 2.5 s'], void: ['SINGULARITY', 'Black hole: pulls in and crushes'],
  },
  foes: {
    dummy: { name: 'DUMMY', title: 'professional punching bag', diff: 'TRAINING', lines: { intro: "Go ahead, hit me. It's in my contract.", hit: ['Again.', 'Taking notes.', 'Still no bonus for this.'], win: ['How?!'], cast: [], low: ['My straw is coming out.'] } },
    adept: { name: 'COLIN CINDER', title: 'top of his summer school class', diff: 'EASY', lines: { intro: 'My dad knows the headmaster!', hit: ["Ow! That wasn't fair!", "I'm telling my mum!", "That wasn't on the exam!"], win: ['I passed! I PASSED!'], cast: ['Watch this!', 'I think it went like this...'], low: ['Referee! Time out!'] } },
    mag: { name: 'MORWENNA THORN', title: 'doctor of unclean sciences', diff: 'MEDIUM', lines: { intro: 'I need a volunteer for a dissection.', hit: ['Noted.', 'An interesting pain sample.', "You'll pay for this robe."], win: ['Results match the hypothesis.'], cast: ['Hold still.', 'This will hurt. Scientifically.'], low: ['The control group is rebelling!'] } },
    lord: { name: 'LORD DOUBTIMORT', title: 'he whose name everyone misspells', diff: 'NIGHTMARE', lines: { intro: "D-O-U-B-T-I-M-O-R-T. It's not that hard.", hit: ['Merely a scratch.', 'You dare?!', 'I have six spare souls left.'], win: ['Spell it right on your gravestone.'], cast: ['Die!', 'On your knees!', 'Kneel, mugg... mortal!'], low: ["Impossible! My horoscope said I'd win!"] } },
  },
};
const PL = {
  title: 'RUNOBICIE – pojedynki magów', sub: 'Pojedynki magów. Bez egzaminu, bez litości.',
  play: 'DO BOJU', book: 'KSIĘGA RUN', mana: 'many',
  keyMouse: 'MYSZ', keyRmb: 'PPM', keySpace: 'SPACJA', aim: 'celuj', draw: 'trzymaj i rysuj, puść = czar', move: 'ruch', jump: 'skok', dash: 'zryw',
  sens: 'Czułość myszy', assist: 'Asysta celowania', sound: 'DŹWIĘK', vMaster: 'Ogólna', vMusic: 'Muzyka', vSfx: 'Efekty', musicOn: 'Muzyka (M)', mute: 'Wycisz wszystko (N)',
  pause: 'PAUZA', resume: 'WRACAM', quit: 'DO MENU', again: 'REWANŻ', next: 'NASTĘPNY PRZECIWNIK', dashHud: 'ZRYW',
  round: (n) => `RUNDA ${n}`, ready: 'GOTÓW?', go: 'BIJ!', ko: 'NOKAUT!', down: 'LEŻYSZ!', win: 'WYGRANA!', lose: 'PORAŻKA',
  winLine: (n) => `${n} zbiera zęby z posadzki.`, quote: (s) => `„${s}”`,
  stRounds: 'Wynik rund', stDmg: 'Zadane obrażenia', stCasts: 'Rzucone czary', stAcc: 'Średnia dokładność run', stBest: 'Najlepsza runa', stRefl: 'Odbite pociski',
  hint: 'Wyceluj, przytrzymaj PPM i narysuj runę z prawego dolnego rogu, potem puść',
  crit: 'KRYTYK!', interrupted: 'PRZERWANO!', disarmed: 'ROZBROJONY!', block: 'BLOK', reflect: 'ODBICIE!', what: 'CO TO MA BYĆ?', unknown: 'runa nierozpoznana', perfect: 'PERFEKCYJNIE',
  notReady: 'JESZCZE NIE GOTOWE', noMana: 'ZA MAŁO MANY',
  st: { disarm: 'ROZBROJONY', slow: 'ZMROŻONY', burn: 'PŁONIE', shield: 'TARCZA', heal: 'LECZENIE' },
  webgl: 'Ta gra potrzebuje WebGL 2. Włącz akcelerację sprzętową w przeglądarce i odśwież stronę.',
  spells: {
    spark: ['ISKRA', 'Szybki, tani pocisk'], disarm: ['ROZBRÓJ', 'Przerywa i blokuje czary na 1,8 s'], ice: ['LODOWIEC', 'Spowalnia na 3 s'], fire: ['KULA OGNIA', 'Wybucha i podpala'],
    bolt: ['PIORUN', 'Trafia natychmiast'], shield: ['TARCZA', 'Blokuje, na początku odbija'], heal: ['UZDROWIENIE', 'Leczy 30 HP w 2,5 s'], void: ['OSOBLIWOŚĆ', 'Czarna dziura: wciąga i miażdży'],
  },
  foes: {
    dummy: { name: 'MANEKIN', title: 'zawodowy worek treningowy', diff: 'TRENING', lines: { intro: 'Możesz mnie bić. Mam to w umowie.', hit: ['Jeszcze raz.', 'Notuję.', 'Premii i tak nie będzie.'], win: ['Jak?!'], cast: [], low: ['Słoma mi wychodzi.'] } },
    adept: { name: 'KUBA OGIENEK', title: 'prymus z poprawki', diff: 'ŁATWY', lines: { intro: 'Mój tata zna dyrektora!', hit: ['Ała! To było nie fair!', 'Powiem mamie!', 'To nie było na egzaminie!'], win: ['Zdałem! ZDAŁEM!'], cast: ['Patrz na to!', 'Chyba tak to szło...'], low: ['Sędzia! Przerwa!'] } },
    mag: { name: 'MORWENA CIERŃ', title: 'doktor nauk nieczystych', diff: 'ŚREDNI', lines: { intro: 'Potrzebuję ochotnika do sekcji.', hit: ['Zanotowane.', 'Ciekawa próbka bólu.', 'Zapłacisz za tę szatę.'], win: ['Wynik zgodny z hipotezą.'], cast: ['Nie ruszaj się.', 'To zaboli. Naukowo.'], low: ['Grupa kontrolna się buntuje!'] } },
    lord: { name: 'LORD WĄTPIMORT', title: 'ten, którego imię zawsze ktoś przekręca', diff: 'KOSZMAR', lines: { intro: 'W-Ą-T-P-I-M-O-R-T. To nie jest trudne.', hit: ['Tylko draśnięcie.', 'Śmiesz?!', 'Mam jeszcze sześć zapasowych dusz.'], win: ['Przeliteruj to na nagrobku.'], cast: ['Giń!', 'Na kolana!', 'Klękaj, mugo... młokosie!'], low: ['Niemożliwe! Miałem to w horoskopie!'] } },
  },
};
export const LANGS = { en: EN, pl: PL };
export let T = EN; // żywe wiązanie: po setLang moduły widzą nowe teksty
export function setLang(l) { T = LANGS[l] || EN; return T === PL ? 'pl' : 'en'; }
