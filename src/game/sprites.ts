// Procedural 16x16 pixel-art sprite generator with dark outlines.
// All sprites are drawn into offscreen HTML5 canvases at 16x16 (or 12x12/8x8)
// and exported both as HTMLCanvasElement (for fast Canvas blitting) and DataURL (for React HUD slots).

const OUTLINE = '#101018';

type Palette = Record<string, string>;

function buildSpriteCanvas(grid: string[], palette: Palette, addOutline = true): HTMLCanvasElement {
  const h = grid.length;
  const w = grid[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // First pass: optional 1px dark outline around non-transparent pixels
  if (addOutline) {
    ctx.fillStyle = OUTLINE;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (grid[y][x] !== '.') {
          const dirs = [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ];
          for (const [dx, dy] of dirs) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < w && ny >= 0 && ny < h && grid[ny][nx] === '.') {
              ctx.fillRect(nx, ny, 1, 1);
            }
          }
        }
      }
    }
  }

  // Second pass: colored pixels
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = grid[y][x];
      if (ch !== '.' && palette[ch]) {
        ctx.fillStyle = palette[ch];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  return canvas;
}

export interface SpriteBank {
  canvases: Record<string, HTMLCanvasElement>;
  dataUrls: Record<string, string>;
}

let cachedBank: SpriteBank | null = null;

export function getSpriteBank(): SpriteBank {
  if (cachedBank) return cachedBank;

  const canvases: Record<string, HTMLCanvasElement> = {};
  const dataUrls: Record<string, string> = {};

  const reg = (id: string, grid: string[], palette: Palette, outline = true) => {
    const c = buildSpriteCanvas(grid, palette, outline);
    canvases[id] = c;
    dataUrls[id] = c.toDataURL();
  };

  // === PLAYER: WIZARD (16x16) ===
  const wizardPal: Palette = {
    H: '#4f46e5', // hat blue
    h: '#818cf8', // hat highlight
    B: '#facc15', // gold band
    S: '#fde68a', // skin
    E: '#111827', // eyes
    W: '#e5e7eb', // beard
    R: '#3730a3', // robe
    r: '#6366f1', // robe trim
    T: '#92400e', // staff wood
    G: '#c084fc', // staff gem
  };

  reg(
    'wizard_down_0',
    [
      '................',
      '......HHH.......',
      '.....HhhHH......',
      '....HHHHHHH.....',
      '...BBBBBBBBB....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '.....WWWWW......',
      '....RRRRRRR.....',
      '...TRrRRRrRR....',
      '..GTRRRRRRRR....',
      '...TRrRRRrRR....',
      '...T.RRRRR......',
      '.....RR.RR......',
      '....BBB.BBB.....',
      '................',
    ],
    wizardPal
  );

  reg(
    'wizard_down_1',
    [
      '................',
      '......HHH.......',
      '.....HhhHH......',
      '....HHHHHHH.....',
      '...BBBBBBBBB....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '.....WWWWW......',
      '....RRRRRRR.....',
      '..GTRrRRRrRR....',
      '...TRRRRRRRR....',
      '...TRrRRRrRR....',
      '...T.RRRRR......',
      '....RR...RR.....',
      '...BBB...BBB....',
      '................',
    ],
    wizardPal
  );

  reg(
    'wizard_up_0',
    [
      '................',
      '......HHH.......',
      '.....HhhHH......',
      '....HHHHHHH.....',
      '...BBBBBBBBB....',
      '....HHHHHHH.....',
      '....RRRRRRR.....',
      '...TRRRRRRRR....',
      '..GTRrRRRrRR....',
      '...TRRRRRRRR....',
      '...TRrRRRrRR....',
      '.....RRRRR......',
      '.....RR.RR......',
      '....BBB.BBB.....',
      '................',
      '................',
    ],
    wizardPal
  );

  // === PLAYER: ARCHER (16x16) ===
  const archerPal: Palette = {
    H: '#15803d', // hood green
    h: '#4ade80', // feather/highlight
    S: '#fde68a', // skin
    E: '#111827', // eyes
    R: '#166534', // tunic
    r: '#22c55e', // trim
    B: '#78350f', // bow/leather
    W: '#e5e7eb', // bowstring
  };
  reg(
    'archer_down_0',
    [
      '................',
      '.....Hh.........',
      '....HHHHHHH.....',
      '...HHHhhHHHH....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....RRRRRRR.....',
      '..B.RrRRRrRR....',
      '.BWRRRRRRRRR....',
      '.BWRrRRRrRR.....',
      '..B.RRRRRRR.....',
      '.....RR.RR......',
      '....BBB.BBB.....',
      '................',
      '................',
      '................',
    ],
    archerPal
  );
  reg(
    'archer_down_1',
    [
      '................',
      '.....Hh.........',
      '....HHHHHHH.....',
      '...HHHhhHHHH....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....RRRRRRR.....',
      '.B..RrRRRrRR....',
      'BWRRRRRRRRRR....',
      'BWRRrRRRrRR.....',
      '.B..RRRRRRR.....',
      '....RR...RR.....',
      '...BBB...BBB....',
      '................',
      '................',
      '................',
    ],
    archerPal
  );
  reg(
    'archer_up_0',
    [
      '................',
      '.....Hh.........',
      '....HHHHHHH.....',
      '...HHHHHHHHH....',
      '....BBBBBBB.....',
      '....RRRRRRR.....',
      '..B.RrRRRrRR....',
      '.BWRRRRRRRRR....',
      '.BWRrRRRrRR.....',
      '..B.RRRRRRR.....',
      '.....RR.RR......',
      '....BBB.BBB.....',
      '................',
      '................',
      '................',
      '................',
    ],
    archerPal
  );

  // === PLAYER: KNIGHT (16x16) ===
  const knightPal: Palette = {
    M: '#64748b', // steel
    m: '#cbd5e1', // steel highlight
    P: '#dc2626', // plume
    K: '#0f172a', // visor dark
    Y: '#facc15', // gold trim
    S: '#e2e8f0', // blade
  };
  reg(
    'knight_down_0',
    [
      '......PPP.......',
      '.....PppPP......',
      '....MMMMMMM.....',
      '...MMmmmmmMM....',
      '...MMKKKKKMM....',
      '....MMMMMMM.....',
      '...MMMMMMMMM....',
      '..SMMYMMMYMMS...',
      '..SMMMMMMMMMM...',
      '..YMMMMMMMMM....',
      '....MMMMMMM.....',
      '.....MM.MM......',
      '....MMM.MMM.....',
      '................',
      '................',
      '................',
    ],
    { ...knightPal, p: '#f87171' }
  );
  reg(
    'knight_down_1',
    [
      '......PPP.......',
      '.....PppPP......',
      '....MMMMMMM.....',
      '...MMmmmmmMM....',
      '...MMKKKKKMM....',
      '....MMMMMMM.....',
      '...MMMMMMMMM....',
      '.SMMMYMMMYMMS...',
      '.SMMMMMMMMMMM...',
      '.Y.MMMMMMMMM....',
      '....MMMMMMM.....',
      '....MM...MM.....',
      '...MMM...MMM....',
      '................',
      '................',
      '................',
    ],
    { ...knightPal, p: '#f87171' }
  );
  reg(
    'knight_up_0',
    [
      '......PPP.......',
      '.....PppPP......',
      '....MMMMMMM.....',
      '...MMMMMMMMM....',
      '...MMmmmmmMM....',
      '....MMMMMMM.....',
      '...MMMMMMMMM....',
      '..SMMMMMMMMMM...',
      '..SMMMMMMMMMM...',
      '..Y.MMMMMMM.....',
      '....MMMMMMM.....',
      '.....MM.MM......',
      '....MMM.MMM.....',
      '................',
      '................',
      '................',
    ],
    { ...knightPal, p: '#f87171' }
  );

  // === PLAYER: PRIEST (16x16) ===
  const priestPal: Palette = {
    W: '#f8fafc', // white robe
    w: '#cbd5e1', // shading
    Y: '#facc15', // gold cross/trim
    S: '#fde68a', // skin
    E: '#111827', // eyes
    T: '#92400e', // wand wood
    G: '#fde047', // holy gem
  };
  reg(
    'priest_down_0',
    [
      '................',
      '.....YYYYY......',
      '....WWWWWWW.....',
      '....WYYWYYW.....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....WWWWWWW.....',
      '...TWWYYYWWW....',
      '..GTWWWWWWWW....',
      '...TWWwYwWWW....',
      '...T.WWWWW......',
      '.....WW.WW......',
      '....YYY.YYY.....',
      '................',
      '................',
      '................',
    ],
    priestPal
  );
  reg(
    'priest_down_1',
    [
      '................',
      '.....YYYYY......',
      '....WWWWWWW.....',
      '....WYYWYYW.....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....WWWWWWW.....',
      '..GTWWYYYWWW....',
      '...TWWWWWWWW....',
      '...TWWwYwWWW....',
      '...T.WWWWW......',
      '....WW...WW.....',
      '...YYY...YYY....',
      '................',
      '................',
      '................',
    ],
    priestPal
  );
  reg(
    'priest_up_0',
    [
      '................',
      '.....YYYYY......',
      '....WWWWWWW.....',
      '....WWWWWWW.....',
      '....WWWWWWW.....',
      '...TWWYYYWWW....',
      '..GTWWWWWWWW....',
      '...TWWWWWWWW....',
      '...T.WWWWW......',
      '.....WW.WW......',
      '....YYY.YYY.....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    priestPal
  );

  // === PLAYER: ROGUE (16x16) ===
  const roguePal: Palette = {
    D: '#1f2937', // dark hood
    d: '#4b5563', // trim
    R: '#dc2626', // red scarf
    S: '#fde68a', // skin
    E: '#ef4444', // eyes
    M: '#e2e8f0', // dagger
  };
  reg(
    'rogue_down_0',
    [
      '................',
      '.....DDDDD......',
      '....DdddddD.....',
      '....DSSSSSD.....',
      '....DSEEDSD.....',
      '....RRRRRRR.....',
      '...DDDDDDDDD....',
      '..MMDRRRDRRD....',
      '...DDRDDDDD.....',
      '.....DDDDD......',
      '.....DD.DD......',
      '....DDD.DDD.....',
      '................',
      '................',
      '................',
      '................',
    ],
    roguePal
  );
  reg(
    'rogue_down_1',
    [
      '................',
      '.....DDDDD......',
      '....DdddddD.....',
      '....DSSSSSD.....',
      '....DSEEDSD.....',
      '....RRRRRRR.....',
      '...DDDDDDDDD....',
      '.MM.DRRRDRRD....',
      '..M.DRDDDDD.....',
      '.....DDDDD......',
      '....DD...DD.....',
      '...DDD...DDD....',
      '................',
      '................',
      '................',
      '................',
    ],
    roguePal
  );
  reg(
    'rogue_up_0',
    [
      '................',
      '.....DDDDD......',
      '....DdddddD.....',
      '....DDDDDDD.....',
      '....RRRRRRR.....',
      '...DDDDDDDDD....',
      '..MMDDDDDDDD....',
      '...DDDDDDDD.....',
      '.....DDDDD......',
      '.....DD.DD......',
      '....DDD.DDD.....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    roguePal
  );

  // === PLAYER: NECROMANCER (16x16) ===
  const necroPal: Palette = {
    H: '#064e3b', // dark emerald hood
    h: '#10b981', // glow trim
    W: '#e2e8f0', // skull mask
    E: '#34d399', // glowing eyes
    R: '#111827', // dark robe
    r: '#059669', // rune trim
    T: '#475569', // staff
    G: '#34d399', // soul gem
  };
  reg(
    'necromancer_down_0',
    [
      '................',
      '.....HHHHH......',
      '....HhhhhhH.....',
      '....HWWWWWH.....',
      '....HWEWEWH.....',
      '.....WWWWW......',
      '....RRRRRRR.....',
      '...TRrRRRrRR....',
      '..GTRRRRRRRR....',
      '...TRrRRRrRR....',
      '...T.RRRRR......',
      '.....RR.RR......',
      '....HHH.HHH.....',
      '................',
      '................',
      '................',
    ],
    necroPal
  );
  reg(
    'necromancer_down_1',
    [
      '................',
      '.....HHHHH......',
      '....HhhhhhH.....',
      '....HWWWWWH.....',
      '....HWEWEWH.....',
      '.....WWWWW......',
      '....RRRRRRR.....',
      '..GTRrRRRrRR....',
      '...TRRRRRRRR....',
      '...TRrRRRrRR....',
      '...T.RRRRR......',
      '....RR...RR.....',
      '...HHH...HHH....',
      '................',
      '................',
      '................',
    ],
    necroPal
  );
  reg(
    'necromancer_up_0',
    [
      '................',
      '.....HHHHH......',
      '....HhhhhhH.....',
      '....HHHHHHH.....',
      '....RRRRRRR.....',
      '...TRRRRRRRR....',
      '..GTRrRRRrRR....',
      '...TRRRRRRRR....',
      '...TRrRRRrRR....',
      '.....RRRRR......',
      '.....RR.RR......',
      '....HHH.HHH.....',
      '................',
      '................',
      '................',
      '................',
    ],
    necroPal
  );

  // === PRESTIGE CHARACTER SPRITES (10,000+ FAME UPGRADES) ===
  const prestigeWizPal: Palette = {
    R: '#c084fc',
    r: '#f0abfc',
    H: '#eab308',
    h: '#fef08a',
    S: '#fed7aa',
    E: '#1e1b4b',
    G: '#38bdf8',
    W: '#facc15',
  };
  reg(
    'wizard_prestige_down_0',
    [
      '.....Y...Y......',
      '.....HHHHH......',
      '....HHhhhHH.....',
      '...HHHHHHHHH....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....WRRRRRW.....',
      '...WRrRRRrRRG...',
      '..WRRRRRRRRRWG..',
      '..WRRrRRRrRRW...',
      '...WRRRRRRRRW...',
      '.....RR.RR......',
      '....HHH.HHH.....',
      '................',
      '................',
      '................',
    ],
    { ...prestigeWizPal, Y: '#fef08a' }
  );
  reg(
    'wizard_prestige_down_1',
    [
      '.....Y...Y......',
      '.....HHHHH......',
      '....HHhhhHH.....',
      '...HHHHHHHHH....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....WRRRRRW.....',
      '...WRrRRRrRR.G..',
      '..WRRRRRRRRRWG..',
      '..WRRrRRRrRRW...',
      '...WRRRRRRRRW...',
      '....RR...RR.....',
      '...HHH...HHH....',
      '................',
      '................',
      '................',
    ],
    { ...prestigeWizPal, Y: '#fef08a' }
  );
  reg(
    'wizard_prestige_up_0',
    [
      '.....Y...Y......',
      '.....HHHHH......',
      '....HHhhhHH.....',
      '...HHHHHHHHH....',
      '....RRRRRRR.....',
      '....WRRRRRW.....',
      '...WRrRRRrRRG...',
      '..WRRRRRRRRRWG..',
      '..WRRrRRRrRRW...',
      '.....RRRRR......',
      '.....RR.RR......',
      '....HHH.HHH.....',
      '................',
      '................',
      '................',
      '................',
    ],
    { ...prestigeWizPal, Y: '#fef08a' }
  );

  const prestigeArchPal: Palette = {
    R: '#059669',
    r: '#34d399',
    H: '#0f766e',
    h: '#fef08a',
    S: '#fed7aa',
    E: '#1e293b',
    B: '#facc15',
    W: '#38bdf8',
  };
  reg(
    'archer_prestige_down_0',
    [
      '.....h.h........',
      '.....Hh.........',
      '....HHHHHHH.....',
      '...HHHhhHHHH....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....BRRRRRB.....',
      '..B.RrRRRrRR....',
      '.BWRRRRRRRRR....',
      '.BWRrRRRrRR.....',
      '..B.BRRRRBB.....',
      '.....RR.RR......',
      '....BBB.BBB.....',
      '................',
      '................',
      '................',
    ],
    prestigeArchPal
  );
  reg(
    'archer_prestige_down_1',
    [
      '.....h.h........',
      '.....Hh.........',
      '....HHHHHHH.....',
      '...HHHhhHHHH....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....BRRRRRB.....',
      '.B..RrRRRrRR....',
      'BWRRRRRRRRRR....',
      'BWRRrRRRrRR.....',
      '.B..BRRRRBB.....',
      '....RR...RR.....',
      '...BBB...BBB....',
      '................',
      '................',
      '................',
    ],
    prestigeArchPal
  );
  reg(
    'archer_prestige_up_0',
    [
      '.....h.h........',
      '.....Hh.........',
      '....HHHHHHH.....',
      '...HHHHHHHHH....',
      '....BBBBBBB.....',
      '....BRRRRRB.....',
      '..B.RrRRRrRR....',
      '.BWRRRRRRRRR....',
      '.BWRrRRRrRR.....',
      '..B.BRRRRBB.....',
      '.....RR.RR......',
      '....BBB.BBB.....',
      '................',
      '................',
      '................',
      '................',
    ],
    prestigeArchPal
  );

  const prestigePaladinPal: Palette = {
    M: '#facc15',
    m: '#fef08a',
    P: '#ef4444',
    p: '#fca5a5',
    K: '#1e1b4b',
    Y: '#ffffff',
    S: '#38bdf8',
  };
  reg(
    'knight_prestige_down_0',
    [
      '.....PPPPP......',
      '....PpppppP.....',
      '....MMMMMMM.....',
      '...MMmmmmmMM....',
      '...MMKKKKKMM....',
      '....MMMMMMM.....',
      '...MMYYYYYMM....',
      '..SMMYMMMYMMS...',
      '..SMMMMMMMMMM...',
      '..SMMYMMMYMMS...',
      '...MMMMMMMMM....',
      '.....MM.MM......',
      '....YYY.YYY.....',
      '................',
      '................',
      '................',
    ],
    prestigePaladinPal
  );
  reg(
    'knight_prestige_down_1',
    [
      '.....PPPPP......',
      '....PpppppP.....',
      '....MMMMMMM.....',
      '...MMmmmmmMM....',
      '...MMKKKKKMM....',
      '....MMMMMMM.....',
      '...MMYYYYYMM....',
      '.S.MMYMMMYMMS...',
      '.SMMMMMMMMMMM...',
      '.S.MMYMMMYMMS...',
      '...MMMMMMMMM....',
      '....MM...MM.....',
      '...YYY...YYY....',
      '................',
      '................',
      '................',
    ],
    prestigePaladinPal
  );
  reg(
    'knight_prestige_up_0',
    [
      '.....PPPPP......',
      '....PpppppP.....',
      '....MMMMMMM.....',
      '...MMMMMMMMM....',
      '...MMMMMMMMM....',
      '....MMMMMMM.....',
      '...MMYYYYYMM....',
      '..SMMMMMMMMMM...',
      '..SMMMMMMMMMM...',
      '...MMYYYYYMM....',
      '.....MM.MM......',
      '....YYY.YYY.....',
      '................',
      '................',
      '................',
      '................',
    ],
    prestigePaladinPal
  );

  const prestigePriestPal: Palette = {
    R: '#fef08a',
    r: '#fde047',
    G: '#38bdf8',
    H: '#eab308',
    h: '#ffffff',
    S: '#fed7aa',
    E: '#0f172a',
    W: '#f59e0b',
  };
  reg(
    'priest_prestige_down_0',
    [
      '....hhhhhhh.....',
      '....H.....H.....',
      '....HHHHHHH.....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....WRRRRRW.....',
      '...GRrRRRrRR....',
      '..hGRRRRRRRR....',
      '...GRrRRRrRR....',
      '....WRRRRRW.....',
      '.....RR.RR......',
      '....GGG.GGG.....',
      '................',
      '................',
      '................',
      '................',
    ],
    prestigePriestPal
  );
  reg(
    'priest_prestige_down_1',
    [
      '....hhhhhhh.....',
      '....H.....H.....',
      '....HHHHHHH.....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....WRRRRRW.....',
      '..G.RrRRRrRR....',
      '.hG.RRRRRRRR....',
      '..G.RrRRRrRR....',
      '....WRRRRRW.....',
      '....RR...RR.....',
      '...GGG...GGG....',
      '................',
      '................',
      '................',
      '................',
    ],
    prestigePriestPal
  );
  reg(
    'priest_prestige_up_0',
    [
      '....hhhhhhh.....',
      '....H.....H.....',
      '....HHHHHHH.....',
      '....HHHHHHH.....',
      '....WRRRRRW.....',
      '...GRRRRRRRR....',
      '..hGRrRRRrRR....',
      '...GRRRRRRRR....',
      '....WRRRRRW.....',
      '.....RRRRR......',
      '.....RR.RR......',
      '....GGG.GGG.....',
      '................',
      '................',
      '................',
      '................',
    ],
    prestigePriestPal
  );

  const prestigeRoguePal: Palette = {
    R: '#312e81',
    r: '#6366f1',
    H: '#4c1d95',
    h: '#c084fc',
    S: '#fed7aa',
    E: '#f43f5e',
    D: '#facc15',
    K: '#e2e8f0',
  };
  reg(
    'rogue_prestige_down_0',
    [
      '.....HHHHH......',
      '....HhhhhhH.....',
      '....HHhhHHH.....',
      '....SSSSSSS.....',
      '....KEEKESS.....',
      '....DRRRRRD.....',
      '...DRrRRRrRD....',
      '..KDRRRRRRRD....',
      '...DRrRRRrRD....',
      '.....RRRRR......',
      '.....RR.RR......',
      '....DDD.DDD.....',
      '................',
      '................',
      '................',
      '................',
    ],
    prestigeRoguePal
  );
  reg(
    'rogue_prestige_down_1',
    [
      '.....HHHHH......',
      '....HhhhhhH.....',
      '....HHhhHHH.....',
      '....SSSSSSS.....',
      '....KEEKESS.....',
      '....DRRRRRD.....',
      '..D.RrRRRrRD....',
      '.KD.RRRRRRRD....',
      '..D.RrRRRrRD....',
      '.....RRRRR......',
      '....RR...RR.....',
      '...DDD...DDD....',
      '................',
      '................',
      '................',
      '................',
    ],
    prestigeRoguePal
  );
  reg(
    'rogue_prestige_up_0',
    [
      '.....HHHHH......',
      '....HhhhhhH.....',
      '....HHHHHHH.....',
      '....HHHHHHH.....',
      '....DRRRRRD.....',
      '...DRRRRRRRR....',
      '..KDRrRRRrRR....',
      '...DRRRRRRRR....',
      '.....RRRRR......',
      '.....RRRRR......',
      '.....RR.RR......',
      '....DDD.DDD.....',
      '................',
      '................',
      '................',
      '................',
    ],
    prestigeRoguePal
  );

  const prestigeNecroPal: Palette = {
    R: '#7e22ce',
    r: '#2dd4bf',
    H: '#eab308',
    h: '#fef08a',
    W: '#f8fafc',
    E: '#22d3ee',
    T: '#475569',
    G: '#5eead4',
  };
  reg(
    'necromancer_prestige_down_0',
    [
      '....H..H..H.....',
      '....HHHHHHH.....',
      '....HhhhhhH.....',
      '.....WWWWW......',
      '....WEEWEWW.....',
      '.....WWWWW......',
      '....RRRRRRR.....',
      '...TRrRRRrRR....',
      '..GTRRRRRRRR....',
      '...TRrRRRrRR....',
      '....WRRRRRW.....',
      '.....RR.RR......',
      '....HHH.HHH.....',
      '................',
      '................',
      '................',
    ],
    prestigeNecroPal
  );
  reg(
    'necromancer_prestige_down_1',
    [
      '....H..H..H.....',
      '....HHHHHHH.....',
      '....HhhhhhH.....',
      '.....WWWWW......',
      '....WEEWEWW.....',
      '.....WWWWW......',
      '....RRRRRRR.....',
      '..GTRrRRRrRR....',
      '...TRRRRRRRR....',
      '...TRrRRRrRR....',
      '...T.WRRRRW.....',
      '....RR...RR.....',
      '...HHH...HHH....',
      '................',
      '................',
      '................',
    ],
    prestigeNecroPal
  );
  reg(
    'necromancer_prestige_up_0',
    [
      '....H..H..H.....',
      '....HHHHHHH.....',
      '....HhhhhhH.....',
      '....HHHHHHH.....',
      '....RRRRRRR.....',
      '...TRRRRRRRR....',
      '..GTRrRRRrRR....',
      '...TRRRRRRRR....',
      '...TRrRRRrRR....',
      '.....WRRRRW.....',
      '.....RR.RR......',
      '....HHH.HHH.....',
      '................',
      '................',
      '................',
      '................',
    ],
    prestigeNecroPal
  );

  // === ENEMIES (16x16) ===
  // Beach Pirate
  reg(
    'enemy_pirate',
    [
      '................',
      '.....DDDDD......',
      '....DddddDD.....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '.....RRRRR......',
      '....BBBBBBB.....',
      '...CCBBBBBBW....',
      '...CCBBBBBW.....',
      '.....BBBBB......',
      '.....KK.KK......',
      '.....KK.KK......',
      '....DDD.DDD.....',
      '................',
      '................',
      '................',
    ],
    {
      D: '#7f1d1d',
      d: '#dc2626',
      S: '#f59e0b',
      E: '#111827',
      R: '#991b1b',
      B: '#f3f4f6',
      C: '#9ca3af',
      W: '#d1d5db',
      K: '#374151',
    }
  );

  // Sand Crab
  reg(
    'enemy_crab',
    [
      '................',
      '..OO........OO..',
      '.OyyO......OyyO.',
      '.OyyO......OyyO.',
      '..OO.OOOOOO.OO..',
      '....OyyyyyyO....',
      '...OyyEyyEyyO...',
      '...OyyyyyyyyO...',
      '..OO.OOOOOO.OO..',
      '.OO..OOOOOO..OO.',
      'OO....O..O....OO',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { O: '#c2410c', y: '#fb923c', E: '#111827' }
  );

  // Lowland Goblin
  reg(
    'enemy_goblin',
    [
      '................',
      '..GG......GG....',
      '...GGggggGG.....',
      '....GggggG......',
      '....GEggEG......',
      '....GggggG......',
      '.....BBBB.......',
      '...MMBBBBBM.....',
      '...MMBBBBBB.....',
      '.....BBBB.......',
      '.....GG.GG......',
      '....GG...GG.....',
      '................',
      '................',
      '................',
      '................',
    ],
    { G: '#15803d', g: '#4ade80', E: '#ef4444', B: '#78350f', M: '#9ca3af' }
  );

  // Hobbit Mage
  reg(
    'enemy_mage',
    [
      '................',
      '.....PPPPP......',
      '....PppppPP.....',
      '....SSSSSSS.....',
      '....SEESESS.....',
      '....PPPPPPP.....',
      '...TPpPPPpPP....',
      '..CTPPPPPPPP....',
      '...TPpPPPpPP....',
      '.....PPPPP......',
      '.....PP.PP......',
      '....PPP.PPP.....',
      '................',
      '................',
      '................',
      '................',
    ],
    { P: '#7e22ce', p: '#c084fc', S: '#fde68a', E: '#111827', T: '#78350f', C: '#38bdf8' }
  );

  // Highland Ent
  reg(
    'enemy_ent',
    [
      '....GGGGGGGG....',
      '...GggggggggG...',
      '..GgggGGGGgggG..',
      '..GggBBBBBBggG..',
      '...GBBBBBBBBG...',
      '...GBYBBBBYBG...',
      '....BBBBBBBB....',
      '..BBbBBBBBBbBB..',
      '.BB..BBBBBB..BB.',
      '.....BBBBBB.....',
      '....BBB..BBB....',
      '...BBB....BBB...',
      '..BBB......BBB..',
      '................',
      '................',
      '................',
    ],
    { G: '#166534', g: '#22c55e', B: '#713f12', b: '#a16207', Y: '#facc15' }
  );

  // Minotaur Brute
  reg(
    'enemy_minotaur',
    [
      '.WW..........WW.',
      '..WW........WW..',
      '...WWBBBBBBWW...',
      '....BBRRRRBB....',
      '....BRYBBYRB....',
      '....BBBBBBBB....',
      '...BBBBYYBBBB...',
      '..MMBBBBBBBBMM..',
      '..MMBBBBBBBBMM..',
      '....BBBBBBBB....',
      '....BBB..BBB....',
      '...BBB....BBB...',
      '..KKK......KKK..',
      '................',
      '................',
      '................',
    ],
    { W: '#e5e7eb', B: '#7c2d12', R: '#9a3412', Y: '#f59e0b', M: '#64748b', K: '#1f2937' }
  );

  // Medusa (Godlands!)
  reg(
    'enemy_medusa',
    [
      '...GG..GG..GG...',
      '..GgGGgGGgGGgG..',
      '...GggggggggG...',
      '....GggggggG....',
      '....GEggggEG....',
      '....GgRRRRgG....',
      '.....GggggG.....',
      '....GGGGGGGG....',
      '...GggggggggG...',
      '....GGGGGGGG....',
      '.....GggggG.....',
      '......GGGG......',
      '.....GgggG......',
      '....GgggG.......',
      '.....GG.........',
      '................',
    ],
    { G: '#14532d', g: '#22c55e', E: '#fef08a', R: '#dc2626' }
  );

  // Beholder (Godlands!)
  reg(
    'enemy_beholder',
    [
      '....PPPPPPPP....',
      '...PppppppppP...',
      '..PppWWWWWWppP..',
      '..PpWWWWWWWWpP..',
      '.PpWWCCCCCCWWpP.',
      '.PpWWCCKKCCWWpP.',
      '.PpWWCCCCCCWWpP.',
      '..PpWWWWWWWWpP..',
      '..PppWWWWWWppP..',
      '...PppppppppP...',
      '....PPPPPPPP....',
      '..PP..PPPP..PP..',
      '.PP....PP....PP.',
      '................',
      '................',
      '................',
    ],
    { P: '#581c87', p: '#a855f7', W: '#f8fafc', C: '#06b6d4', K: '#09090b' }
  );

  // Ghost God (Godlands!)
  reg(
    'enemy_ghost_god',
    [
      '.....CCCCCC.....',
      '...CCccccccCC...',
      '..CccccccccccC..',
      '..CccKKccKKccC..',
      '..CccccKKccccC..',
      '..CccccccccccC..',
      '..CccCCCCCCccC..',
      '..CccccccccccC..',
      '..CccC.CC.CccC..',
      '...CC..CC..CC...',
      '.......CC.......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { C: '#64748b', c: '#e2e8f0', K: '#0f172a' }
  );

  // === DUNGEON ENEMIES & BOSSES (16x16) ===
  reg(
    'enemy_cove_deckhand',
    [
      '................',
      '....RRRRRRRR....',
      '...RrrrrrrrrR...',
      '....SSSSSSSS....',
      '....SKKSSKKS....',
      '....SSSSSSSS....',
      '...BBBBBBBBBB...',
      '..MBBWWBBWWBBM..',
      '..MBBBBBBBBBBM..',
      '....BBBBBBBB....',
      '....KK....KK....',
      '....KK....KK....',
      '...DDD....DDD...',
      '................',
      '................',
      '................',
    ],
    { R: '#0f766e', r: '#2dd4bf', S: '#f1c27d', K: '#0f172a', B: '#1e293b', W: '#e2e8f0', M: '#94a3b8', D: '#78350f' }
  );
  reg(
    'enemy_cove_captain',
    [
      '....KKKKKKKK....',
      '..KKYYYYYYYYKK..',
      '.KYYRRRRRRRRYYK.',
      '....SSSSSSSS....',
      '....SKKSSYYS....',
      '....SWWWWWWS....',
      '...RRRRRRRRRR...',
      '..MRRYYYYYYRRM..',
      '..MRRRRRRRRRRM..',
      '....RRRRRRRR....',
      '....KK....KK....',
      '....KK....KK....',
      '...YYY....YYY...',
      '................',
      '................',
      '................',
    ],
    { K: '#0f172a', Y: '#facc15', R: '#991b1b', S: '#f1c27d', W: '#e2e8f0', M: '#cbd5e1' }
  );
  reg(
    'enemy_crypt_skeleton',
    [
      '................',
      '....WWWWWWWW....',
      '...WwwwwwwwwW...',
      '...WwKKwwKKwW...',
      '...WwwwwwwwwW...',
      '....WWwKKwWW....',
      '.....WWWWWW.....',
      '...PPWwwwwWPP...',
      '..MPPWwwwwWPPM..',
      '.....WWWWWW.....',
      '....WW....WW....',
      '....WW....WW....',
      '...KKK....KKK...',
      '................',
      '................',
      '................',
    ],
    { W: '#cbd5e1', w: '#f8fafc', K: '#0f172a', P: '#475569', M: '#38bdf8' }
  );
  reg(
    'enemy_crypt_lich',
    [
      '...YY......YY...',
      '..YYYYYYYYYYYY..',
      '...PPPPPPPPPP...',
      '...PWWWWWWWWP...',
      '...PWCCWWCCWP...',
      '...PWWWWWWWWP...',
      '..PPPPPPPPPPPP..',
      '.CPpPPYYYYPPpPC.',
      '.CPPPPPPPPPPPPC.',
      '...PPPPPPPPPP...',
      '...PPP....PPP...',
      '...PPP....PPP...',
      '..CCCC....CCCC..',
      '................',
      '................',
      '................',
    ],
    { Y: '#facc15', P: '#4c1d95', p: '#a855f7', W: '#e2e8f0', C: '#22d3ee' }
  );
  reg(
    'enemy_lair_spider',
    [
      '................',
      '..K..........K..',
      '.K.K..GGGG..K.K.',
      'K..KGggggggGK..K',
      '...GggRggRggG...',
      '..KGggggggggGK..',
      '.K.KGggggggGK.K.',
      'K...GGGGGGGG...K',
      '..K..GggggG..K..',
      '.K....GGGG....K.',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#1e1b4b', G: '#14532d', g: '#22c55e', R: '#ef4444' }
  );
  reg(
    'enemy_lair_broodmother',
    [
      '.K............K.',
      'K.K..PPPPPP..K.K',
      '.K.KPppppppPK.K.',
      '..K.PpRRpRRpP.K.',
      '...KPpppppppPK..',
      '..KPpGGGGGGpPPK.',
      '.K.PPGGGGGGPP.K.',
      'K..KPppppppPK..K',
      '..K..PPPPPP..K..',
      '.K....GGGG....K.',
      '.K............K.',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#09090b', P: '#581c87', p: '#a855f7', R: '#f43f5e', G: '#4ade80' }
  );
  reg(
    'enemy_forge_golem',
    [
      '....SSSSSSSS....',
      '...SssssssssS...',
      '..SssOOssOOssS..',
      '..SssssssssssS..',
      '.SSSSSSSSSSSSSS.',
      '.SSssOOOOOOssSS.',
      '.SSssORRRROssSS.',
      '..SssOOOOOOssS..',
      '..SSSSSSSSSSSS..',
      '...SSSS..SSSS...',
      '...SSSS..SSSS...',
      '..OOOOO..OOOOO..',
      '................',
      '................',
      '................',
      '................',
    ],
    { S: '#334155', s: '#64748b', O: '#f97316', R: '#dc2626' }
  );
  reg(
    'enemy_forge_colossus',
    [
      '..OO........OO..',
      '..OYYYYYYYYYYO..',
      '.SSRRRRRRRRRRSS.',
      '.SSRYYRRRRYYRSS.',
      'SSSRRRRRRRRRRSSS',
      'SSROOOOOOOOOORSS',
      'SSROOYYYYYYOORSS',
      '.SSROOOOOOOORSS.',
      '..SSSSSSSSSSSS..',
      '...SSSS..SSSS...',
      '..RRRRR..RRRRR..',
      '..OOOOO..OOOOO..',
      '................',
      '................',
      '................',
      '................',
    ],
    { O: '#f97316', Y: '#fef08a', S: '#1e293b', R: '#dc2626' }
  );
  reg(
    'enemy_sanctum_acolyte',
    [
      '................',
      '.....BBBBBB.....',
      '....BbbbbbbB....',
      '....BCCCCCCB....',
      '....BCKKCKCB....',
      '....BCCCCCCB....',
      '...PPPPPPPPPP...',
      '..CPpCCCCCCpPC..',
      '..CPPPPPPPPPPC..',
      '....PPPPPPPP....',
      '....PP....PP....',
      '...CCC....CCC...',
      '................',
      '................',
      '................',
      '................',
    ],
    { B: '#1e1b4b', b: '#4338ca', C: '#38bdf8', K: '#09090b', P: '#312e81', p: '#a855f7' }
  );
  reg(
    'enemy_sanctum_archon',
    [
      '..YY..WWWW..YY..',
      '..YCCCCCCCCCCY..',
      '...CPPPPPPPPC...',
      '..CCPWWCCWWPPC..',
      '..CCPPPPPPPPCC..',
      '.WPPPPYYYYPPPPW.',
      '.WPPPYWWWWYPPPW.',
      '..PPPPYYYYPPPP..',
      '...PPPPPPPPPP...',
      '...PPP....PPP...',
      '..CCCC....CCCC..',
      '..YYYY....YYYY..',
      '................',
      '................',
      '................',
      '................',
    ],
    { Y: '#facc15', W: '#ffffff', C: '#22d3ee', P: '#581c87' }
  );

  // Raid Boss & Guards: Crimson Citadel
  reg(
    'enemy_raid_crimson_guard',
    [
      '................',
      '.....RR..RR.....',
      '....RRRRRRRR....',
      '...RRKKKKKKRR...',
      '...RRKYYYYKRR...',
      '..SSRRRRRRRRSS..',
      '..SSRRRRRRRRSS..',
      '...RRRRYYRRRR...',
      '....RRRRRRRR....',
      '....RRR..RRR....',
      '...KKKK..KKKK...',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { R: '#b91c1c', K: '#18181b', Y: '#facc15', S: '#94a3b8' }
  );
  reg(
    'enemy_raid_crimson_overlord',
    [
      '.Y...YY..YY...Y.',
      '.YY.RRRRRRRR.YY.',
      '..RRRRYYYYRRRR..',
      '..RRKKKKKKKKRR..',
      '..RRKYWWWWYKRR..',
      '.RRRRRRRRRRRRRR.',
      'WWRRRYYYYYYRRRWW',
      'WWRRRYWWWWYRRRWW',
      '.RRRRYYYYYYRRRR.',
      '..RRRRRRRRRRRR..',
      '...RRR....RRR...',
      '..YYYY....YYYY..',
      '..KKKK....KKKK..',
      '................',
      '................',
      '................',
    ],
    { Y: '#facc15', W: '#fef08a', R: '#dc2626', K: '#09090b' }
  );

  // Training Dummy
  reg(
    'enemy_dummy',
    [
      '................',
      '......TTTT......',
      '.....TttttT.....',
      '.....TKKKKT.....',
      '......TTTT......',
      '..TTTTTTTTTTTT..',
      '..TttttttttttT..',
      '.....TttttT.....',
      '.....TttttT.....',
      '......TTTT......',
      '......BBBB......',
      '.....BBBBBB.....',
      '................',
      '................',
      '................',
      '................',
    ],
    { T: '#b45309', t: '#f59e0b', K: '#111827', B: '#78350f' }
  );

  // Tutorial Slime (easy starter mob)
  reg(
    'enemy_slime',
    [
      '................',
      '................',
      '................',
      '.....GGGGGG.....',
      '....GggggggG....',
      '...GgWWggWWgG...',
      '...GgWKggWKgG...',
      '..GggggggggggG..',
      '..GggGggggGggG..',
      '..GggggggggggG..',
      '...GGGGGGGGGG...',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { G: '#0d9488', g: '#2dd4bf', W: '#f8fafc', K: '#0f172a' }
  );

  // Tutorial Midway Elite (Shadow Vanguard)
  reg(
    'enemy_tutorial_elite',
    [
      '...PP......PP...',
      '..PPPSSSSSSPPP..',
      '...PSSssssSSP...',
      '....SSKKKKSS....',
      '....SKVKKVKS....',
      '....SSSSSSSS....',
      '..VVSSSSSSSSVV..',
      '.VVvSSPPPPSSvVV.',
      '.VVvSSssssSSvVV.',
      '.VVV.SSSSSS.VVV.',
      '.....SS..SS.....',
      '....SSS..SSS....',
      '...KKKK..KKKK...',
      '................',
      '................',
      '................',
    ],
    { P: '#7e22ce', S: '#334155', s: '#94a3b8', K: '#0f172a', V: '#c084fc', v: '#e9d5ff' }
  );

  // Tutorial Demi-Boss (Hollow Shadowlord)
  reg(
    'enemy_tutorial_boss',
    [
      '.YY..PPPPPP..YY.',
      '..YPPppppppPPY..',
      '..PPpKKKKKKpPP..',
      '..PPKVVKKVVKP...',
      '..PPKKkkkkKKPP..',
      '...PPPPPPPPPP...',
      '..DDPPPPPPPPDD..',
      '.DDdPYYYYYYPdDD.',
      '.DDdPPPPPPPPdDD.',
      '.DDpPddddddPpDD.',
      '.DDD.PPPPPP.DDD.',
      '....PPp..pPP....',
      '...PPK....KPP...',
      '...KK......KK...',
      '................',
      '................',
    ],
    { Y: '#facc15', P: '#312e81', p: '#5b21b6', K: '#09090b', V: '#f0abfc', k: '#a855f7', D: '#1e1b4b', d: '#7c3aed' }
  );

  // Mini Octopus (World Boss bridge & submerge wave minions)
  reg(
    'enemy_mini_octopus',
    [
      '................',
      '.....PPPPPP.....',
      '...PPppppppPP...',
      '..PPppWWppWWPP..',
      '..PpppKKppKKpP..',
      '..PppppppppppP..',
      '..PPpPPPPPPpPP..',
      '...PppCCCCppP...',
      '..PP.PP..PP.PP..',
      '.PP..P....P..PP.',
      '.P..PP....PP..P.',
      '....P......P....',
      '................',
      '................',
      '................',
      '................',
    ],
    { P: '#7e22ce', p: '#c084fc', W: '#fef08a', K: '#0f172a', C: '#22d3ee' }
  );

  // === WORLD PROPS & GRAVE ===
  reg(
    'prop_portal_0',
    [
      '.....CCCCCC.....',
      '...CCbbbbbbCC...',
      '..CbbccccccbbC..',
      '.CbccWWWWWWccbC.',
      '.CbcWWccccWWcbC.',
      '.CbcWcWWWWcWcbC.',
      '.CbcWcWWWWcWcbC.',
      '.CbcWWccccWWcbC.',
      '.CbccWWWWWWccbC.',
      '..CbbccccccbbC..',
      '...CCbbbbbbCC...',
      '....CCCCCCCC....',
      '.....SSSSSS.....',
      '................',
      '................',
      '................',
    ],
    { C: '#1d4ed8', b: '#3b82f6', c: '#38bdf8', W: '#e0f2fe', S: '#475569' }
  );

  reg(
    'prop_portal_1',
    [
      '.....CCCCCC.....',
      '...CCccccccCC...',
      '..CccbbbbbbccC..',
      '.CcbccWWWWccbCC.',
      '.CcWWccccccWWcC.',
      '.CcWcWWWWWWcWcC.',
      '.CcWcWWWWWWcWcC.',
      '.CcWWccccccWWcC.',
      '.CcbccWWWWccbCC.',
      '..CccbbbbbbccC..',
      '...CCccccccCC...',
      '....CCCCCCCC....',
      '.....SSSSSS.....',
      '................',
      '................',
      '................',
    ],
    { C: '#1d4ed8', b: '#60a5fa', c: '#22d3ee', W: '#ffffff', S: '#475569' }
  );

  reg(
    'prop_palm',
    [
      '..GG......GG....',
      '.GggGGGGGGggG...',
      'GGgGGGGGGGGgGG..',
      '.....GGGG.......',
      '....BB..........',
      '.....BB.........',
      '......BB........',
      '......BB........',
      '.......BB.......',
      '.......BB.......',
      '......BBBB......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { G: '#15803d', g: '#4ade80', B: '#92400e' }
  );

  reg(
    'prop_pine',
    [
      '.......GG.......',
      '......GggG......',
      '.....GggggG.....',
      '....GGggggGG....',
      '.....GggggG.....',
      '...GGGggggGGG...',
      '..GggggggggggG..',
      '....GGggggGG....',
      '..GGGGggggGGGG..',
      '.GggggggggggggG.',
      '......BBBB......',
      '......BBBB......',
      '................',
      '................',
      '................',
      '................',
    ],
    { G: '#14532d', g: '#16a34a', B: '#78350f' }
  );

  reg(
    'prop_rock',
    [
      '................',
      '................',
      '.....SSSSS......',
      '...SSlllllSS....',
      '..SlllllllllS...',
      '..SlllSSSlllS...',
      '..SSSSSSSSSSS...',
      '...SSSSSSSSS....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { S: '#475569', l: '#94a3b8' }
  );

  reg(
    'prop_obsidian',
    [
      '......PP........',
      '.....PppP.......',
      '....PppppP......',
      '....PppppP......',
      '...PppRRppP.....',
      '...PppRRppP.....',
      '..PppppppppP....',
      '..PppppppppP....',
      '..PPPPPPPPPP....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { P: '#1e1b4b', p: '#4338ca', R: '#f97316' }
  );

  reg(
    'prop_fountain',
    [
      '....SSSSSSSS....',
      '..SSCCCCCCCCSS..',
      '.SSCCWWWWWWCCSS.',
      '.SCWWccccccWWCS.',
      '.SCWcWWWWWWcWCS.',
      '.SCWWccccccWWCS.',
      '.SSCCWWWWWWCCSS.',
      '..SSCCCCCCCCSS..',
      '....SSSSSSSS....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { S: '#94a3b8', C: '#0284c7', c: '#38bdf8', W: '#e0f2fe' }
  );

  reg(
    'prop_grave',
    [
      '................',
      '.....SSSSSS.....',
      '....SllllllS....',
      '....SllKKllS....',
      '....SlKKKKlS....',
      '....SllKKllS....',
      '....SllKKllS....',
      '....SllllllS....',
      '...SSSSSSSSSS...',
      '..GGGGGGGGGGGG..',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { S: '#64748b', l: '#cbd5e1', K: '#1e293b', G: '#3f6212' }
  );

  // Grand Marble Pillar (Nexus / Citadel)
  reg(
    'prop_pillar',
    [
      '...YYYYYYYYYY...',
      '..YSSSSSSSSSSY..',
      '...SSllllllSS...',
      '....SllWWllS....',
      '....SllWWllS....',
      '....SllWWllS....',
      '....SllWWllS....',
      '....SllWWllS....',
      '....SllWWllS....',
      '....SllWWllS....',
      '....SllWWllS....',
      '...SSllllllSS...',
      '..YSSSSSSSSSSY..',
      '..SSSSSSSSSSSS..',
      '................',
      '................',
    ],
    { Y: '#eab308', S: '#64748b', l: '#cbd5e1', W: '#f1f5f9' }
  );

  // Warm Sanctuary Brazier (Nexus)
  reg(
    'prop_brazier',
    [
      '.......YY.......',
      '......YOOY......',
      '.....YOOOOY.....',
      '.....ORRRRO.....',
      '...SSSSSSSSSS...',
      '....SMMMMMMS....',
      '.....SMMMMS.....',
      '......SMMS......',
      '......SMMS......',
      '.....SMMMMS.....',
      '....SSSSSSSS....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { Y: '#fef08a', O: '#f97316', R: '#dc2626', S: '#475569', M: '#94a3b8' }
  );

  // Hellfire Brazier (Godlands Fortresses)
  reg(
    'prop_hell_brazier',
    [
      '.......YY.......',
      '......YOOY......',
      '.....ORRRRO.....',
      '....ORRRRRRO....',
      '...KKKKKKKKKK...',
      '....KRRRRRRK....',
      '.....KPPPPK.....',
      '......KPPK......',
      '......KPPK......',
      '.....KPPPPK.....',
      '....KKKKKKKK....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { Y: '#fde047', O: '#fb923c', R: '#ef4444', K: '#1e1b2e', P: '#581c87' }
  );

  // Royal Sanctuary Banner (Nexus)
  reg(
    'prop_banner',
    [
      '......YYYY......',
      '....YYWWWWYY....',
      '....PPPPPPPP....',
      '....PppYYppP....',
      '....PpYYYYpP....',
      '....PppYYppP....',
      '....PPPPPPPP....',
      '....PppppppP....',
      '....PP.PP.PP....',
      '.....P.PP.P.....',
      '.......TT.......',
      '......TTTT......',
      '................',
      '................',
      '................',
      '................',
    ],
    { Y: '#facc15', W: '#fef08a', P: '#581c87', p: '#9333ea', T: '#475569' }
  );

  // Coastal Seashell & Starfish (non-solid Beach detail)
  reg(
    'prop_shell',
    [
      '................',
      '................',
      '................',
      '................',
      '.....WWWW.......',
      '....WppppW......',
      '....WpWWpW......',
      '.....WWWW.......',
      '.........OO.....',
      '........OOOO....',
      '.........OO.....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { W: '#fef3c7', p: '#fbcfe8', O: '#fb7185' },
    false
  );

  // Wildflower Cluster (non-solid Meadow detail)
  reg(
    'prop_flower',
    [
      '................',
      '................',
      '................',
      '....Y...........',
      '...YRY......W...',
      '....Y......WBW..',
      '...G.G......W...',
      '..GGGGG....G.G..',
      '...........GGG..',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { Y: '#fef08a', R: '#f43f5e', W: '#f8fafc', B: '#38bdf8', G: '#15803d' },
    false
  );

  // Low Leafy Shrub
  reg(
    'prop_bush',
    [
      '................',
      '................',
      '................',
      '.....GGGGGG.....',
      '...GGggggggGG...',
      '..GgggllllgggG..',
      '..GggggggggggG..',
      '...GGGggggGGG...',
      '....GGGGGGGG....',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { G: '#14532d', g: '#16a34a', l: '#4ade80' }
  );

  // === LOOT BAGS (12x12) ===
  const bagGrid = [
    '............',
    '....RRRR....',
    '.....BB.....',
    '...BBBBBB...',
    '..BbbbbbbB..',
    '..BbbRRbbB..',
    '..BbbbbbbB..',
    '..BbbbbbbB..',
    '...BBBBBB...',
    '............',
    '............',
    '............',
  ];
  reg('bag_brown', bagGrid, { B: '#78350f', b: '#b45309', R: '#f59e0b' });
  reg('bag_purple', bagGrid, { B: '#581c87', b: '#9333ea', R: '#facc15' });
  reg('bag_blue', bagGrid, { B: '#1e3a8a', b: '#2563eb', R: '#38bdf8' });
  reg('bag_crimson', bagGrid, { B: '#7f1d1d', b: '#dc2626', R: '#facc15' });
  reg('bag_gold', bagGrid, { B: '#a16207', b: '#facc15', R: '#ffffff' });

  // === ITEM ICONS (12x12) ===
  const staffGrid = [
    '............',
    '........GGG.',
    '.......GGgG.',
    '.......GGG..',
    '......TT....',
    '.....TT.....',
    '....TT......',
    '...TT.......',
    '..TT........',
    '.TT.........',
    '............',
    '............',
  ];
  reg('item_staff_t0', staffGrid, { T: '#92400e', G: '#9333ea', g: '#e9d5ff' });
  reg('item_staff_t1', staffGrid, { T: '#78350f', G: '#ea580c', g: '#fed7aa' });
  reg('item_staff_t2', staffGrid, { T: '#1e40af', G: '#0284c7', g: '#bae6fd' });
  reg('item_staff_t3', staffGrid, { T: '#581c87', G: '#d946ef', g: '#fae8ff' });
  reg('item_staff_t4', staffGrid, { T: '#be123c', G: '#fb7185', g: '#fef08a' });
  reg('item_staff_t5', staffGrid, { T: '#0369a1', G: '#38bdf8', g: '#e0f2fe' });
  reg('item_staff_t6', staffGrid, { T: '#581c87', G: '#a855f7', g: '#f3e8ff' });
  reg('item_staff_t7', staffGrid, { T: '#9a3412', G: '#fb923c', g: '#ffedd5' });
  reg('item_staff_t8', staffGrid, { T: '#86198f', G: '#e879f9', g: '#ffffff' });
  reg('item_staff_r', staffGrid, { T: '#065f46', G: '#34d399', g: '#d1fae5' });
  reg('item_staff_ur', staffGrid, { T: '#eab308', G: '#22d3ee', g: '#ffffff' });
  reg('item_staff_mr', staffGrid, { T: '#9d174d', G: '#f472b6', g: '#ffffff' });
  reg('item_staff_g', staffGrid, { T: '#ca8a04', G: '#fef08a', g: '#ffffff' });

  const spellGrid = [
    '............',
    '..SSSSSSSS..',
    '.SppPPPPppS.',
    '.SpWWWWWpS..',
    '.SpPppppPpS.',
    '.SpWWWWWpS..',
    '.SpPppppPpS.',
    '.SppppppppS.',
    '..SSSSSSSS..',
    '............',
    '............',
    '............',
  ];
  reg('item_spell_t0', spellGrid, { S: '#9a3412', P: '#ea580c', p: '#fdba74', W: '#fef3c7' });
  reg('item_spell_t1', spellGrid, { S: '#9f1239', P: '#e11d48', p: '#fda4af', W: '#fff1f2' });
  reg('item_spell_t2', spellGrid, { S: '#075985', P: '#0284c7', p: '#7dd3fc', W: '#f0f9ff' });
  reg('item_spell_t3', spellGrid, { S: '#6b21a8', P: '#9333ea', p: '#d8b4fe', W: '#faf5ff' });
  reg('item_spell_t4', spellGrid, { S: '#9f1239', P: '#f43f5e', p: '#fda4af', W: '#fef08a' });
  reg('item_spell_t5', spellGrid, { S: '#0369a1', P: '#0284c7', p: '#7dd3fc', W: '#e0f2fe' });
  reg('item_spell_t6', spellGrid, { S: '#581c87', P: '#9333ea', p: '#d8b4fe', W: '#f3e8ff' });
  reg('item_spell_t7', spellGrid, { S: '#9a3412', P: '#ea580c', p: '#fdba74', W: '#fef08a' });
  reg('item_spell_t8', spellGrid, { S: '#86198f', P: '#d946ef', p: '#f5d0fe', W: '#ffffff' });
  reg('item_spell_r', spellGrid, { S: '#065f46', P: '#10b981', p: '#6ee7b7', W: '#ecfdf5' });
  reg('item_spell_ur', spellGrid, { S: '#155e75', P: '#06b6d4', p: '#a5f3fc', W: '#facc15' });
  reg('item_spell_mr', spellGrid, { S: '#9d174d', P: '#ec4899', p: '#fbcfe8', W: '#ffffff' });
  reg('item_spell_g', spellGrid, { S: '#a16207', P: '#facc15', p: '#fef08a', W: '#ffffff' });

  const robeGrid = [
    '............',
    '...RR..RR...',
    '..RRRBBBRR..',
    '.RRRRBBRRRR.',
    '.RR.RRRR.RR.',
    '....RRRR....',
    '...RRRRRR...',
    '...RRBBBR...',
    '..RRRRRRRR..',
    '..RR....RR..',
    '............',
    '............',
  ];
  reg('item_robe_t0', robeGrid, { R: '#4338ca', B: '#94a3b8' });
  reg('item_robe_t1', robeGrid, { R: '#1d4ed8', B: '#38bdf8' });
  reg('item_robe_t2', robeGrid, { R: '#7e22ce', B: '#e879f9' });
  reg('item_robe_t3', robeGrid, { R: '#312e81', B: '#facc15' });
  reg('item_robe_t4', robeGrid, { R: '#881337', B: '#fda4af' });
  reg('item_robe_t5', robeGrid, { R: '#0369a1', B: '#7dd3fc' });
  reg('item_robe_t6', robeGrid, { R: '#581c87', B: '#c084fc' });
  reg('item_robe_t7', robeGrid, { R: '#9a3412', B: '#fdba74' });
  reg('item_robe_t8', robeGrid, { R: '#701a75', B: '#f0abfc' });
  reg('item_robe_r', robeGrid, { R: '#065f46', B: '#34d399' });
  reg('item_robe_ur', robeGrid, { R: '#18181b', B: '#dc2626' });
  reg('item_robe_mr', robeGrid, { R: '#831843', B: '#f472b6' });
  reg('item_robe_g', robeGrid, { R: '#a16207', B: '#fef9c3' });

  // Bows
  const bowGrid = [
    '............',
    '.....BBB....',
    '...BB..SW...',
    '..B.....W...',
    '.B......W...',
    '.B.....SW...',
    '.B......W...',
    '..B.....W...',
    '...BB..SW...',
    '.....BBB....',
    '............',
    '............',
  ];
  reg('item_bow_t0', bowGrid, { B: '#92400e', W: '#e5e7eb', S: '#4ade80' });
  reg('item_bow_t1', bowGrid, { B: '#64748b', W: '#f8fafc', S: '#86efac' });
  reg('item_bow_t2', bowGrid, { B: '#15803d', W: '#e5e7eb', S: '#22d3ee' });
  reg('item_bow_t3', bowGrid, { B: '#047857', W: '#fef08a', S: '#a3e635' });
  reg('item_bow_t4', bowGrid, { B: '#9f1239', W: '#fde047', S: '#fb7185' });
  reg('item_bow_t5', bowGrid, { B: '#0369a1', W: '#e0f2fe', S: '#38bdf8' });
  reg('item_bow_t6', bowGrid, { B: '#581c87', W: '#f3e8ff', S: '#a855f7' });
  reg('item_bow_t7', bowGrid, { B: '#9a3412', W: '#ffedd5', S: '#fb923c' });
  reg('item_bow_t8', bowGrid, { B: '#86198f', W: '#fae8ff', S: '#e879f9' });
  reg('item_bow_r', bowGrid, { B: '#065f46', W: '#d1fae5', S: '#34d399' });
  reg('item_bow_ur', bowGrid, { B: '#7f1d1d', W: '#fca5a5', S: '#facc15' });
  reg('item_bow_mr', bowGrid, { B: '#9d174d', W: '#fce7f3', S: '#f472b6' });
  reg('item_bow_g', bowGrid, { B: '#a16207', W: '#ffffff', S: '#fef08a' });

  // Swords
  const swordGrid = [
    '............',
    '.........BB.',
    '........BBB.',
    '.......BBB..',
    '......BBB...',
    '.....BBB....',
    '...GBBB.....',
    '...GGG......',
    '..TT........',
    '.TT.........',
    '............',
    '............',
  ];
  reg('item_sword_t0', swordGrid, { B: '#cbd5e1', G: '#64748b', T: '#78350f' });
  reg('item_sword_t1', swordGrid, { B: '#facc15', G: '#ca8a04', T: '#78350f' });
  reg('item_sword_t2', swordGrid, { B: '#38bdf8', G: '#1e3a8a', T: '#475569' });
  reg('item_sword_t3', swordGrid, { B: '#f97316', G: '#facc15', T: '#7f1d1d' });
  reg('item_sword_t4', swordGrid, { B: '#fb7185', G: '#fef08a', T: '#881337' });
  reg('item_sword_t5', swordGrid, { B: '#38bdf8', G: '#bae6fd', T: '#0369a1' });
  reg('item_sword_t6', swordGrid, { B: '#c084fc', G: '#f3e8ff', T: '#581c87' });
  reg('item_sword_t7', swordGrid, { B: '#fb923c', G: '#fef08a', T: '#9a3412' });
  reg('item_sword_t8', swordGrid, { B: '#e879f9', G: '#ffffff', T: '#86198f' });
  reg('item_sword_r', swordGrid, { B: '#34d399', G: '#d1fae5', T: '#065f46' });
  reg('item_sword_ur', swordGrid, { B: '#ef4444', G: '#18181b', T: '#facc15' });
  reg('item_sword_mr', swordGrid, { B: '#f472b6', G: '#ffffff', T: '#9d174d' });
  reg('item_sword_g', swordGrid, { B: '#fef08a', G: '#ffffff', T: '#a16207' });

  // Wands
  const wandGrid = [
    '............',
    '........GG..',
    '.......GGGG.',
    '........GG..',
    '......TT....',
    '.....TT.....',
    '....TT......',
    '...TT.......',
    '..TT........',
    '............',
    '............',
    '............',
  ];
  reg('item_wand_t0', wandGrid, { T: '#92400e', G: '#fde047' });
  reg('item_wand_t1', wandGrid, { T: '#7c2d12', G: '#fb923c' });
  reg('item_wand_t2', wandGrid, { T: '#1e40af', G: '#38bdf8' });
  reg('item_wand_t3', wandGrid, { T: '#e2e8f0', G: '#facc15' });
  reg('item_wand_t4', wandGrid, { T: '#881337', G: '#fda4af' });
  reg('item_wand_t5', wandGrid, { T: '#0369a1', G: '#38bdf8' });
  reg('item_wand_t6', wandGrid, { T: '#581c87', G: '#a855f7' });
  reg('item_wand_t7', wandGrid, { T: '#9a3412', G: '#fb923c' });
  reg('item_wand_t8', wandGrid, { T: '#86198f', G: '#e879f9' });
  reg('item_wand_r', wandGrid, { T: '#065f46', G: '#34d399' });
  reg('item_wand_ur', wandGrid, { T: '#312e81', G: '#c084fc' });
  reg('item_wand_mr', wandGrid, { T: '#9d174d', G: '#f472b6' });
  reg('item_wand_g', wandGrid, { T: '#a16207', G: '#fef08a' });

  // Daggers
  const daggerGrid = [
    '............',
    '............',
    '.......BB...',
    '......BBB...',
    '.....BBB....',
    '....BBB.....',
    '...GGG......',
    '..TT........',
    '.TT.........',
    '............',
    '............',
    '............',
  ];
  reg('item_dagger_t0', daggerGrid, { B: '#cbd5e1', G: '#475569', T: '#78350f' });
  reg('item_dagger_t1', daggerGrid, { B: '#f87171', G: '#991b1b', T: '#374151' });
  reg('item_dagger_t2', daggerGrid, { B: '#4ade80', G: '#166534', T: '#1f2937' });
  reg('item_dagger_t3', daggerGrid, { B: '#e879f9', G: '#581c87', T: '#111827' });
  reg('item_dagger_t4', daggerGrid, { B: '#fb7185', G: '#fef08a', T: '#4c0519' });
  reg('item_dagger_t5', daggerGrid, { B: '#38bdf8', G: '#0284c7', T: '#0c4a6e' });
  reg('item_dagger_t6', daggerGrid, { B: '#c084fc', G: '#7e22ce', T: '#3b0764' });
  reg('item_dagger_t7', daggerGrid, { B: '#fb923c', G: '#ea580c', T: '#7c2d12' });
  reg('item_dagger_t8', daggerGrid, { B: '#e879f9', G: '#a21caf', T: '#4a044e' });
  reg('item_dagger_r', daggerGrid, { B: '#34d399', G: '#059669', T: '#064e3b' });
  reg('item_dagger_ur', daggerGrid, { B: '#22d3ee', G: '#facc15', T: '#0f172a' });
  reg('item_dagger_mr', daggerGrid, { B: '#f472b6', G: '#ffffff', T: '#831843' });
  reg('item_dagger_g', daggerGrid, { B: '#fef08a', G: '#ffffff', T: '#a16207' });

  // Quivers
  const quiverGrid = [
    '............',
    '...YY..YY...',
    '...WW..WW...',
    '...QQQQQQ...',
    '...QqqqqQ...',
    '...QqqqqQ...',
    '....QqqQ....',
    '....QqqQ....',
    '.....QQ.....',
    '............',
    '............',
    '............',
  ];
  reg('item_quiver_t0', quiverGrid, { Q: '#78350f', q: '#b45309', W: '#e5e7eb', Y: '#4ade80' });
  reg('item_quiver_t1', quiverGrid, { Q: '#475569', q: '#94a3b8', W: '#f8fafc', Y: '#22d3ee' });
  reg('item_quiver_t2', quiverGrid, { Q: '#ca8a04', q: '#facc15', W: '#fef3c7', Y: '#f97316' });
  reg('item_quiver_t3', quiverGrid, { Q: '#166534', q: '#22c55e', W: '#f8fafc', Y: '#a3e635' });
  reg('item_quiver_t4', quiverGrid, { Q: '#881337', q: '#f43f5e', W: '#fef08a', Y: '#fda4af' });
  reg('item_quiver_t5', quiverGrid, { Q: '#0369a1', q: '#0284c7', W: '#e0f2fe', Y: '#38bdf8' });
  reg('item_quiver_t6', quiverGrid, { Q: '#581c87', q: '#9333ea', W: '#f3e8ff', Y: '#c084fc' });
  reg('item_quiver_t7', quiverGrid, { Q: '#9a3412', q: '#ea580c', W: '#fef08a', Y: '#fb923c' });
  reg('item_quiver_t8', quiverGrid, { Q: '#86198f', q: '#d946ef', W: '#ffffff', Y: '#f0abfc' });
  reg('item_quiver_r', quiverGrid, { Q: '#065f46', q: '#10b981', W: '#ecfdf5', Y: '#34d399' });
  reg('item_quiver_ur', quiverGrid, { Q: '#1e3a8a', q: '#38bdf8', W: '#facc15', Y: '#ffffff' });
  reg('item_quiver_mr', quiverGrid, { Q: '#9d174d', q: '#ec4899', W: '#ffffff', Y: '#f9a8d4' });
  reg('item_quiver_g', quiverGrid, { Q: '#a16207', q: '#eab308', W: '#ffffff', Y: '#fef08a' });

  // Shields
  const shieldGrid = [
    '............',
    '..SSSSSSSS..',
    '..SmmmmmmS..',
    '..SmYYYYmS..',
    '..SmYYYYmS..',
    '..SmmmmmmS..',
    '...SmmmmS...',
    '....SmmS....',
    '.....SS.....',
    '............',
    '............',
    '............',
  ];
  reg('item_shield_t0', shieldGrid, { S: '#78350f', m: '#b45309', Y: '#cbd5e1' });
  reg('item_shield_t1', shieldGrid, { S: '#475569', m: '#94a3b8', Y: '#f8fafc' });
  reg('item_shield_t2', shieldGrid, { S: '#1e40af', m: '#38bdf8', Y: '#e0f2fe' });
  reg('item_shield_t3', shieldGrid, { S: '#ca8a04', m: '#facc15', Y: '#ffffff' });
  reg('item_shield_t4', shieldGrid, { S: '#881337', m: '#fb7185', Y: '#fef08a' });
  reg('item_shield_t5', shieldGrid, { S: '#0369a1', m: '#38bdf8', Y: '#e0f2fe' });
  reg('item_shield_t6', shieldGrid, { S: '#581c87', m: '#a855f7', Y: '#f3e8ff' });
  reg('item_shield_t7', shieldGrid, { S: '#9a3412', m: '#fb923c', Y: '#fef08a' });
  reg('item_shield_t8', shieldGrid, { S: '#86198f', m: '#e879f9', Y: '#ffffff' });
  reg('item_shield_r', shieldGrid, { S: '#065f46', m: '#34d399', Y: '#d1fae5' });
  reg('item_shield_ur', shieldGrid, { S: '#7f1d1d', m: '#18181b', Y: '#ef4444' });
  reg('item_shield_mr', shieldGrid, { S: '#9d174d', m: '#f472b6', Y: '#ffffff' });
  reg('item_shield_g', shieldGrid, { S: '#a16207', m: '#fef08a', Y: '#ffffff' });

  // Tomes
  const tomeGrid = [
    '............',
    '..CCCCCCCC..',
    '.CWWWWWWWWC.',
    '.CWYYWWYYWC.',
    '.CWWYYYYWWC.',
    '.CWYYWWYYWC.',
    '.CWWWWWWWWC.',
    '.CccccccccC.',
    '..CCCCCCCC..',
    '............',
    '............',
    '............',
  ];
  reg('item_tome_t0', tomeGrid, { C: '#78350f', c: '#92400e', W: '#f8fafc', Y: '#facc15' });
  reg('item_tome_t1', tomeGrid, { C: '#ca8a04', c: '#facc15', W: '#fffbeb', Y: '#f97316' });
  reg('item_tome_t2', tomeGrid, { C: '#0284c7', c: '#38bdf8', W: '#f0f9ff', Y: '#facc15' });
  reg('item_tome_t3', tomeGrid, { C: '#7e22ce', c: '#c084fc', W: '#faf5ff', Y: '#facc15' });
  reg('item_tome_t4', tomeGrid, { C: '#9f1239', c: '#fb7185', W: '#fff1f2', Y: '#fef08a' });
  reg('item_tome_t5', tomeGrid, { C: '#0369a1', c: '#38bdf8', W: '#f0f9ff', Y: '#bae6fd' });
  reg('item_tome_t6', tomeGrid, { C: '#581c87', c: '#a855f7', W: '#faf5ff', Y: '#e9d5ff' });
  reg('item_tome_t7', tomeGrid, { C: '#9a3412', c: '#fb923c', W: '#fff7ed', Y: '#facc15' });
  reg('item_tome_t8', tomeGrid, { C: '#86198f', c: '#e879f9', W: '#fdf4ff', Y: '#ffffff' });
  reg('item_tome_r', tomeGrid, { C: '#065f46', c: '#34d399', W: '#ecfdf5', Y: '#a7f3d0' });
  reg('item_tome_ur', tomeGrid, { C: '#e2e8f0', c: '#ffffff', W: '#fef08a', Y: '#38bdf8' });
  reg('item_tome_mr', tomeGrid, { C: '#9d174d', c: '#f472b6', W: '#fdf2f8', Y: '#ffffff' });
  reg('item_tome_g', tomeGrid, { C: '#a16207', c: '#facc15', W: '#ffffff', Y: '#fef08a' });

  // Cloaks
  const cloakGrid = [
    '............',
    '....RRRR....',
    '...CCCCCC...',
    '..CccccccC..',
    '..CccccccC..',
    '.CccccccccC.',
    '.CccCccCccC.',
    '.Ccc.cc.ccC.',
    '..CC....CC..',
    '............',
    '............',
    '............',
  ];
  reg('item_cloak_t0', cloakGrid, { C: '#1f2937', c: '#4b5563', R: '#dc2626' });
  reg('item_cloak_t1', cloakGrid, { C: '#7f1d1d', c: '#dc2626', R: '#facc15' });
  reg('item_cloak_t2', cloakGrid, { C: '#581c87', c: '#9333ea', R: '#e879f9' });
  reg('item_cloak_t3', cloakGrid, { C: '#1e3a8a', c: '#3b82f6', R: '#38bdf8' });
  reg('item_cloak_t4', cloakGrid, { C: '#881337', c: '#f43f5e', R: '#fef08a' });
  reg('item_cloak_t5', cloakGrid, { C: '#0369a1', c: '#38bdf8', R: '#e0f2fe' });
  reg('item_cloak_t6', cloakGrid, { C: '#581c87', c: '#a855f7', R: '#f3e8ff' });
  reg('item_cloak_t7', cloakGrid, { C: '#9a3412', c: '#fb923c', R: '#facc15' });
  reg('item_cloak_t8', cloakGrid, { C: '#86198f', c: '#e879f9', R: '#ffffff' });
  reg('item_cloak_r', cloakGrid, { C: '#065f46', c: '#34d399', R: '#d1fae5' });
  reg('item_cloak_ur', cloakGrid, { C: '#0f172a', c: '#22d3ee', R: '#facc15' });
  reg('item_cloak_mr', cloakGrid, { C: '#9d174d', c: '#f472b6', R: '#ffffff' });
  reg('item_cloak_g', cloakGrid, { C: '#a16207', c: '#fef08a', R: '#ffffff' });

  // Skulls
  const skullGrid = [
    '............',
    '...WWWWWW...',
    '..WwwwwwwW..',
    '..WwEEwEEw..',
    '..WwwwwwwW..',
    '...WwKKwW...',
    '...WWWWWW...',
    '....W.W.W...',
    '............',
    '............',
    '............',
    '............',
  ];
  reg('item_skull_t0', skullGrid, { W: '#cbd5e1', w: '#f8fafc', E: '#10b981', K: '#0f172a' });
  reg('item_skull_t1', skullGrid, { W: '#94a3b8', w: '#e2e8f0', E: '#34d399', K: '#0f172a' });
  reg('item_skull_t2', skullGrid, { W: '#38bdf8', w: '#bae6fd', E: '#22d3ee', K: '#0f172a' });
  reg('item_skull_t3', skullGrid, { W: '#fb7185', w: '#ffe4e6', E: '#ef4444', K: '#0f172a' });
  reg('item_skull_t4', skullGrid, { W: '#fda4af', w: '#fff1f2', E: '#facc15', K: '#0f172a' });
  reg('item_skull_t5', skullGrid, { W: '#38bdf8', w: '#e0f2fe', E: '#0284c7', K: '#0f172a' });
  reg('item_skull_t6', skullGrid, { W: '#c084fc', w: '#f3e8ff', E: '#9333ea', K: '#0f172a' });
  reg('item_skull_t7', skullGrid, { W: '#fb923c', w: '#ffedd5', E: '#ea580c', K: '#0f172a' });
  reg('item_skull_t8', skullGrid, { W: '#e879f9', w: '#fdf4ff', E: '#c026d3', K: '#0f172a' });
  reg('item_skull_r', skullGrid, { W: '#34d399', w: '#d1fae5', E: '#059669', K: '#0f172a' });
  reg('item_skull_ur', skullGrid, { W: '#facc15', w: '#fef08a', E: '#a855f7', K: '#0f172a' });
  reg('item_skull_mr', skullGrid, { W: '#f472b6', w: '#fdf2f8', E: '#db2777', K: '#0f172a' });
  reg('item_skull_g', skullGrid, { W: '#fef08a', w: '#ffffff', E: '#f59e0b', K: '#0f172a' });

  // Leather Armor (Archer / Rogue) — fitted sleeveless tunic with belt & split coat
  const leatherGrid = [
    '............',
    '...RR..RR...',
    '..RRRRRRRR..',
    '..RRRBRRRR..',
    '..RRRRBRRR..',
    '...RRRRRR...',
    '...BBBBBB...',
    '..RRRRRRRR..',
    '..RRR..RRR..',
    '..RR....RR..',
    '............',
    '............',
  ];
  reg('item_leather_t0', leatherGrid, { R: '#78350f', B: '#b45309' });
  reg('item_leather_t1', leatherGrid, { R: '#475569', B: '#94a3b8' });
  reg('item_leather_t2', leatherGrid, { R: '#92400e', B: '#facc15' });
  reg('item_leather_t3', leatherGrid, { R: '#15803d', B: '#4ade80' });
  reg('item_leather_t4', leatherGrid, { R: '#9f1239', B: '#fb7185' });
  reg('item_leather_t5', leatherGrid, { R: '#0369a1', B: '#38bdf8' });
  reg('item_leather_t6', leatherGrid, { R: '#581c87', B: '#c084fc' });
  reg('item_leather_t7', leatherGrid, { R: '#9a3412', B: '#fb923c' });
  reg('item_leather_t8', leatherGrid, { R: '#86198f', B: '#e879f9' });
  reg('item_leather_r', leatherGrid, { R: '#065f46', B: '#34d399' });
  reg('item_leather_ur', leatherGrid, { R: '#0284c7', B: '#f472b6' });
  reg('item_leather_mr', leatherGrid, { R: '#9d174d', B: '#f9a8d4' });
  reg('item_leather_g', leatherGrid, { R: '#a16207', B: '#fef08a' });

  // Heavy Armor (Knight) — broad shoulder pauldrons, armored chestplate & tassets
  const heavyGrid = [
    '............',
    '.BBB....BBB.',
    'BRRRB..BRRRB',
    'BRRRRRRRRRRB',
    '.RRRRBBRRRR.',
    '..RRRBBBRR..',
    '..RRRRRRRR..',
    '..BBBBBBBB..',
    '..RRR..RRR..',
    '..RRR..RRR..',
    '............',
    '............',
  ];
  reg('item_heavy_t0', heavyGrid, { R: '#64748b', B: '#cbd5e1' });
  reg('item_heavy_t1', heavyGrid, { R: '#94a3b8', B: '#f8fafc' });
  reg('item_heavy_t2', heavyGrid, { R: '#991b1b', B: '#facc15' });
  reg('item_heavy_t3', heavyGrid, { R: '#334155', B: '#38bdf8' });
  reg('item_heavy_t4', heavyGrid, { R: '#881337', B: '#fda4af' });
  reg('item_heavy_t5', heavyGrid, { R: '#0369a1', B: '#7dd3fc' });
  reg('item_heavy_t6', heavyGrid, { R: '#581c87', B: '#d8b4fe' });
  reg('item_heavy_t7', heavyGrid, { R: '#9a3412', B: '#fdba74' });
  reg('item_heavy_t8', heavyGrid, { R: '#86198f', B: '#f5d0fe' });
  reg('item_heavy_r', heavyGrid, { R: '#065f46', B: '#6ee7b7' });
  reg('item_heavy_ur', heavyGrid, { R: '#ca8a04', B: '#fef08a' });
  reg('item_heavy_mr', heavyGrid, { R: '#9d174d', B: '#fbcfe8' });
  reg('item_heavy_g', heavyGrid, { R: '#facc15', B: '#ffffff' });

  const ringGrid = [
    '............',
    '............',
    '....GGGG....',
    '...GggggG...',
    '..BB....BB..',
    '..BB....BB..',
    '..BB....BB..',
    '...BBBBBB...',
    '....BBBB....',
    '............',
    '............',
    '............',
  ];
  reg('item_ring_t1', ringGrid, { B: '#cbd5e1', G: '#dc2626', g: '#fca5a5' });
  reg('item_ring_t2', ringGrid, { B: '#94a3b8', G: '#334155', g: '#cbd5e1' });
  reg('item_ring_t3', ringGrid, { B: '#facc15', G: '#16a34a', g: '#86efac' });
  reg('item_ring_t3_att', ringGrid, { B: '#facc15', G: '#9333ea', g: '#e9d5ff' });
  reg('item_ring_t4', ringGrid, { B: '#facc15', G: '#f43f5e', g: '#fecdd3' });
  reg('item_ring_t5', ringGrid, { B: '#94a3b8', G: '#0284c7', g: '#bae6fd' });
  reg('item_ring_t6', ringGrid, { B: '#cbd5e1', G: '#9333ea', g: '#e9d5ff' });
  reg('item_ring_t7', ringGrid, { B: '#facc15', G: '#ea580c', g: '#fed7aa' });
  reg('item_ring_t8', ringGrid, { B: '#facc15', G: '#d946ef', g: '#fae8ff' });
  reg('item_ring_r', ringGrid, { B: '#a7f3d0', G: '#10b981', g: '#ecfdf5' });
  reg('item_ring_ur', ringGrid, { B: '#22d3ee', G: '#facc15', g: '#ffffff' });
  reg('item_ring_mr', ringGrid, { B: '#f9a8d4', G: '#ec4899', g: '#ffffff' });
  reg('item_ring_g', ringGrid, { B: '#ffffff', G: '#facc15', g: '#fef08a' });

  // Necklaces (Universal Slot)
  const neckGrid = [
    '............',
    '...CC..CC...',
    '..C......C..',
    '..C......C..',
    '...C....C...',
    '....C..C....',
    '....GGGG....',
    '...GGggGG...',
    '...GGggGG...',
    '....GGGG....',
    '.....GG.....',
    '............',
  ];
  reg('item_neck_t1', neckGrid, { C: '#cbd5e1', G: '#64748b', g: '#e2e8f0' });
  reg('item_neck_t2', neckGrid, { C: '#94a3b8', G: '#16a34a', g: '#86efac' });
  reg('item_neck_t3', neckGrid, { C: '#facc15', G: '#f59e0b', g: '#fef08a' });
  reg('item_neck_t4', neckGrid, { C: '#facc15', G: '#e11d48', g: '#fecdd3' });
  reg('item_neck_t5', neckGrid, { C: '#bae6fd', G: '#0284c7', g: '#e0f2fe' });
  reg('item_neck_t6', neckGrid, { C: '#e9d5ff', G: '#9333ea', g: '#f3e8ff' });
  reg('item_neck_t7', neckGrid, { C: '#facc15', G: '#ea580c', g: '#ffedd5' });
  reg('item_neck_t8', neckGrid, { C: '#f5d0fe', G: '#d946ef', g: '#ffffff' });
  reg('item_neck_r', neckGrid, { C: '#a7f3d0', G: '#10b981', g: '#ffffff' });
  reg('item_neck_ur', neckGrid, { C: '#22d3ee', G: '#f43f5e', g: '#fef08a' });
  reg('item_neck_mr', neckGrid, { C: '#fbcfe8', G: '#ec4899', g: '#ffffff' });
  reg('item_neck_g', neckGrid, { C: '#ffffff', G: '#facc15', g: '#fef08a' });

  const potGrid = [
    '............',
    '.....CC.....',
    '.....BB.....',
    '....BBBB....',
    '...BppppB...',
    '..BppppppB..',
    '..BppWWppB..',
    '..BppppppB..',
    '...BBBBBB...',
    '............',
    '............',
    '............',
  ];
  reg('item_hp_pot', potGrid, { C: '#d97706', B: '#e2e8f0', p: '#ef4444', W: '#fecaca' });
  reg('item_mp_pot', potGrid, { C: '#d97706', B: '#e2e8f0', p: '#3b82f6', W: '#bfdbfe' });
  reg('item_stat_att', potGrid, { C: '#facc15', B: '#e2e8f0', p: '#9333ea', W: '#f3e8ff' });
  reg('item_stat_def', potGrid, { C: '#facc15', B: '#e2e8f0', p: '#334155', W: '#94a3b8' });
  reg('item_stat_spd', potGrid, { C: '#facc15', B: '#e2e8f0', p: '#16a34a', W: '#bbf7d0' });
  reg('item_stat_dex', potGrid, { C: '#facc15', B: '#e2e8f0', p: '#f97316', W: '#ffedd5' });

  const greaterPotGrid = [
    '............',
    '....YYYY....',
    '....BBBB....',
    '...BppppB...',
    '..BppppppB..',
    '..BppWWppB..',
    '..BppppppB..',
    '..BppppppB..',
    '...BBBBBB...',
    '....YYYY....',
    '............',
    '............',
  ];
  reg('item_greater_hp_pot', greaterPotGrid, { Y: '#facc15', B: '#f8fafc', p: '#dc2626', W: '#fee2e2' });
  reg('item_greater_mp_pot', greaterPotGrid, { Y: '#facc15', B: '#f8fafc', p: '#2563eb', W: '#dbeafe' });
  reg('item_elixir_renewal', greaterPotGrid, { Y: '#facc15', B: '#f8fafc', p: '#a855f7', W: '#fae8ff' });

  const goldSackGrid = [
    '............',
    '....KKKK....',
    '....GGGG....',
    '....TTTT....',
    '...KBBBBK...',
    '..KBBBBBBK..',
    '..KBBggBBK..',
    '..KBBGGGBK..',
    '..KBBBBBBK..',
    '...KKKKKK...',
    '............',
    '............',
  ];
  reg('item_gold_sack_small', goldSackGrid, { K: '#451a03', G: '#facc15', g: '#fef08a', T: '#d97706', B: '#92400e' });
  reg('item_gold_sack_medium', goldSackGrid, { K: '#3b0764', G: '#fde047', g: '#ffffff', T: '#f59e0b', B: '#7c2d12' });
  reg('item_gold_sack_large', goldSackGrid, { K: '#422006', G: '#fde047', g: '#ffffff', T: '#38bdf8', B: '#b45309' });

  // Colored Nexus Portals (Vault = Amber/Gold, Auction = Violet, Housing = Emerald)
  const portalGrid0 = [
    '.....CCCCCC.....',
    '...CCbbbbbbCC...',
    '..CbbccccccbbC..',
    '.CbccWWWWWWccbC.',
    '.CbcWWccccWWcbC.',
    '.CbcWcWWWWcWcbC.',
    '.CbcWcWWWWcWcbC.',
    '.CbcWWccccWWcbC.',
    '.CbccWWWWWWccbC.',
    '..CbbccccccbbC..',
    '...CCbbbbbbCC...',
    '....CCCCCCCC....',
    '.....SSSSSS.....',
    '................',
    '................',
    '................',
  ];
  const portalGrid1 = [
    '.....CCCCCC.....',
    '...CCccccccCC...',
    '..CccbbbbbbccC..',
    '.CcbccWWWWccbCC.',
    '.CcWWccccccWWcC.',
    '.CcWcWWWWWWcWcC.',
    '.CcWcWWWWWWcWcC.',
    '.CcWWccccccWWcC.',
    '.CcbccWWWWccbCC.',
    '..CccbbbbbbccC..',
    '...CCccccccCC...',
    '....CCCCCCCC....',
    '.....SSSSSS.....',
    '................',
    '................',
    '................',
  ];
  reg('prop_portal_vault_0', portalGrid0, { C: '#b45309', b: '#f59e0b', c: '#fbbf24', W: '#fef3c7', S: '#475569' });
  reg('prop_portal_vault_1', portalGrid1, { C: '#b45309', b: '#fbbf24', c: '#fde047', W: '#ffffff', S: '#475569' });
  reg('prop_portal_auction_0', portalGrid0, { C: '#6b21a8', b: '#9333ea', c: '#c084fc', W: '#f3e8ff', S: '#475569' });
  reg('prop_portal_auction_1', portalGrid1, { C: '#6b21a8', b: '#a855f7', c: '#e879f9', W: '#ffffff', S: '#475569' });
  reg('prop_portal_housing_0', portalGrid0, { C: '#047857', b: '#10b981', c: '#34d399', W: '#d1fae5', S: '#475569' });
  reg('prop_portal_housing_1', portalGrid1, { C: '#047857', b: '#34d399', c: '#6ee7b7', W: '#ffffff', S: '#475569' });
  reg('prop_portal_professions_0', portalGrid0, { C: '#a16207', b: '#eab308', c: '#facc15', W: '#fef08a', S: '#475569' });
  reg('prop_portal_professions_1', portalGrid0, { C: '#a16207', b: '#eab308', c: '#facc15', W: '#fef08a', S: '#475569' });
  reg('prop_portal_casino_0', portalGrid0, { C: '#b45309', b: '#f59e0b', c: '#38bdf8', W: '#fef08a', S: '#475569' });
  reg('prop_portal_casino_1', portalGrid1, { C: '#d97706', b: '#facc15', c: '#67e8f9', W: '#ffffff', S: '#475569' });
  reg('prop_portal_bank_0', portalGrid0, { C: '#065f46', b: '#10b981', c: '#fbbf24', W: '#fef9c3', S: '#475569' });
  reg('prop_portal_bank_1', portalGrid1, { C: '#047857', b: '#34d399', c: '#fde047', W: '#ffffff', S: '#475569' });

  // NPCs (Merchant, Vault Keeper, Auctioneer)
  const npcMerchantGrid = [
    '................',
    '.....YYYYYY.....',
    '....YyyyyyyY....',
    '....SSSSSSSS....',
    '....SFFKKFFS....',
    '....SFFFFFFS....',
    '...GGGGGGGGGG...',
    '..GggYYYYYYggG..',
    '..GggGggggGggG..',
    '..GggGGGGGGggG..',
    '..K..GGGGGG..K..',
    '.....GG..GG.....',
    '.....BB..BB.....',
    '....KKK..KKK....',
    '................',
    '................',
  ];
  reg('npc_merchant', npcMerchantGrid, {
    Y: '#ca8a04',
    y: '#facc15',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#15803d',
    g: '#22c55e',
    B: '#78350f',
  });

  reg('npc_quest_guide', npcMerchantGrid, {
    Y: '#ca8a04',
    y: '#fef08a',
    S: '#e2e8f0',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#1d4ed8',
    g: '#60a5fa',
    B: '#475569',
  });

  // Old Gandalf-style Dwarf Quest Master (Commander Vael)
  reg(
    'npc_quest_commander',
    [
      '......HH........',
      '.....HhhH.......',
      '....HhhhH...y...',
      '...HHhhhHH.yCy..',
      '..HHhhhhhHH.T...',
      '..WWWWWWWW..T...',
      '...WKFFKW...T...',
      '...WWWWWW...T...',
      '..GGWWWWGG..T...',
      '..GgWWWWgG.FT...',
      '..GGwWWwGG..T...',
      '..GGBYYBGG..T...',
      '..GGGGGGGG..T...',
      '...GGwwGG...T...',
      '...bb..bb.......',
      '..bbb..bbb......',
    ],
    {
      H: '#334155',
      h: '#64748b',
      G: '#475569',
      g: '#94a3b8',
      W: '#f8fafc',
      w: '#cbd5e1',
      F: '#f1c27d',
      K: '#0f172a',
      B: '#78350f',
      Y: '#facc15',
      T: '#92400e',
      C: '#fef08a',
      y: '#38bdf8',
      b: '#1e293b',
    }
  );

  reg('npc_vault', npcMerchantGrid, {
    Y: '#94a3b8',
    y: '#f8fafc',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#b45309',
    g: '#f59e0b',
    B: '#475569',
  });

  reg('npc_auctioneer', npcMerchantGrid, {
    Y: '#facc15',
    y: '#fef08a',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#6b21a8',
    g: '#a855f7',
    B: '#334155',
  });

  reg('npc_architect', npcMerchantGrid, {
    Y: '#34d399',
    y: '#a7f3d0',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#065f46',
    g: '#10b981',
    B: '#78350f',
  });

  reg('npc_miner', npcMerchantGrid, {
    Y: '#f59e0b',
    y: '#fde047',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#0369a1',
    g: '#38bdf8',
    B: '#475569',
  });

  reg('npc_woodcutter', npcMerchantGrid, {
    Y: '#15803d',
    y: '#4ade80',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#78350f',
    g: '#b45309',
    B: '#3f6212',
  });

  reg('npc_enchanter', npcMerchantGrid, {
    Y: '#a855f7',
    y: '#e9d5ff',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#581c87',
    g: '#c084fc',
    B: '#1e1b4b',
  });

  reg('npc_smith', npcMerchantGrid, {
    Y: '#ea580c',
    y: '#fdba74',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#7c2d12',
    g: '#fb923c',
    B: '#334155',
  });

  reg('npc_angler', npcMerchantGrid, {
    Y: '#0891b2',
    y: '#67e8f9',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#155e75',
    g: '#22d3ee',
    B: '#1e293b',
  });

  reg('npc_casino_dealer', npcMerchantGrid, {
    Y: '#b91c1c',
    y: '#facc15',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#7f1d1d',
    g: '#ef4444',
    B: '#111827',
  });

  // Casino Roulette Table & Golden Slot Machine
  reg(
    'prop_casino_roulette',
    [
      '................',
      '..YYYYYYYYYYYY..',
      '.YGGGGGGGGGGGGY.',
      '.YGKKRRRRRRKKGY.',
      '.YGKRYKYKYKYKGY.',
      '.YGKRKYYYYKRKGY.',
      '.YGKRYKYWYKYKGY.',
      '.YGKKRRRRRRKKGY.',
      '.YGGGGGGGGGGGGY.',
      '..YYYYYYYYYYYY..',
      '..BBBBBBBBBBBB..',
      '...BB......BB...',
      '................',
      '................',
      '................',
      '................',
    ],
    { Y: '#eab308', G: '#15803d', K: '#0f172a', R: '#dc2626', W: '#ffffff', B: '#78350f' }
  );

  reg(
    'prop_casino_slots',
    [
      '....YYYYYYYY....',
      '...YRRRRRRRRY...',
      '...YRYYYYYYRY...',
      '...YWWWWWWWWY.K.',
      '...YWRWYWWRWY.R.',
      '...YWWWWWWWWY.K.',
      '...YRRRRRRRRY.K.',
      '...YRYYYYYYRY...',
      '...YRRRRRRRRY...',
      '...YKYYYYYYKY...',
      '...YRRRRRRRRY...',
      '..YYYYYYYYYYYY..',
      '................',
      '................',
      '................',
      '................',
    ],
    { Y: '#facc15', R: '#dc2626', W: '#f8fafc', K: '#334155' }
  );

  // Chest (Vault & Housing Storage)
  reg(
    'prop_chest',
    [
      '................',
      '................',
      '...YYYYYYYYYY...',
      '..YBBBBBBBBBBY..',
      '..YbbbbbbbbbbY..',
      '..YYYYYYYYYYYY..',
      '..YbbYYWWYYbbY..',
      '..YbbYYKKYYbbY..',
      '..YbbbbbbbbbbY..',
      '..YBBBBBBBBBBY..',
      '...YYYYYYYYYY...',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { Y: '#facc15', B: '#78350f', b: '#b45309', W: '#fef08a', K: '#0f172a' }
  );

  // Market Stall / Crate
  reg(
    'prop_stall',
    [
      '................',
      '..RRRRWWWWWRRR..',
      '.RRRRRWWWWWRRRR.',
      '..BBBBBBBBBBBB..',
      '..B..........B..',
      '..B..YY..GG..B..',
      '..BBBBBBBBBBBB..',
      '..BbbbbbbbbbbB..',
      '..BbbBbbbbBbbB..',
      '..BbbbbbbbbbbB..',
      '..BBBBBBBBBBBB..',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { R: '#dc2626', W: '#f8fafc', B: '#78350f', b: '#b45309', Y: '#facc15', G: '#22c55e' }
  );

  // Nexus Hall of Legends Leaderboard Sign (16x16)
  reg(
    'prop_leaderboard_sign',
    [
      '......YYYY......',
      '..YYYYWWWWYYYY..',
      '.YBBBBBBBBBBBBY.',
      '.YBYWYYYYYYWYBY.',
      '.YBbGGGGGGGGbBY.',
      '.YBYSSSSSSSSYBY.',
      '.YBbCCCCCCCCbBY.',
      '.YBYWWWWWWWWYBY.',
      '.YBBBBBBBBBBBBY.',
      '..YYYYYYYYYYYY..',
      '....BB....BB....',
      '....BB....BB....',
      '...BBB....BBB...',
      '................',
      '................',
      '................',
    ],
    {
      Y: '#eab308',
      W: '#fef08a',
      B: '#78350f',
      b: '#92400e',
      G: '#facc15',
      S: '#cbd5e1',
      C: '#d97706',
    }
  );

  // Pet Home (Cozy Sanctuary Kennel)
  reg(
    'prop_pet_home',
    [
      '................',
      '......RRRR......',
      '....RRRRRRRR....',
      '..RRRRRRRRRRRR..',
      '.RRBBBBBBBBBBBR.',
      '..BBBBBBBBBBBB..',
      '..BbbKKKKKKbbB..',
      '..BbbKKKKKKbbB..',
      '..BbbKKYYKKbbB..',
      '..BbbKKKKKKbbB..',
      '..GGGGGGGGGGGG..',
      '..GggggggggggG..',
      '................',
      '................',
      '................',
      '................',
    ],
    { R: '#dc2626', B: '#92400e', b: '#d97706', K: '#1e293b', Y: '#facc15', G: '#15803d', g: '#4ade80' }
  );

  // Potion Station (Alchemy Bench & Cauldron)
  reg(
    'prop_alchemy',
    [
      '................',
      '....RR....BB....',
      '....RR....BB....',
      '..WWWWWWWWWWWW..',
      '..WppppppppppW..',
      '...SSSSSSSSSS...',
      '...SccccccccS...',
      '..SScGGGGGGcSS..',
      '..SScGggggGcSS..',
      '...SSccccccSS...',
      '....SSSSSSSS....',
      '.....OO..OO.....',
      '................',
      '................',
      '................',
      '................',
    ],
    {
      R: '#ef4444',
      B: '#3b82f6',
      W: '#92400e',
      p: '#b45309',
      S: '#475569',
      c: '#64748b',
      G: '#10b981',
      g: '#6ee7b7',
      O: '#f97316',
    }
  );

  // === DUNGEON & RAID KEYS (12x12) ===
  const keyGrid = [
    '............',
    '...GGGG.....',
    '..GggggG....',
    '..Gg..gG....',
    '..GggggG....',
    '...GGGGG....',
    '.....GG.....',
    '.....GG.....',
    '.....GGGG...',
    '.....GG.....',
    '.....GGG....',
    '............',
  ];
  reg('item_key_cove', keyGrid, { G: '#0f766e', g: '#5eead4' });
  reg('item_key_crypt', keyGrid, { G: '#581c87', g: '#d8b4fe' });
  reg('item_key_lair', keyGrid, { G: '#15803d', g: '#86efac' });
  reg('item_key_forge', keyGrid, { G: '#c2410c', g: '#fdba74' });
  reg('item_key_sanctum', keyGrid, { G: '#1d4ed8', g: '#7dd3fc' });
  reg('item_raid_key_citadel', keyGrid, { G: '#b91c1c', g: '#fef08a' });
  reg('item_raid_key_abyss', keyGrid, { G: '#0e7490', g: '#fef08a' });
  reg('item_raid_key_pantheon', keyGrid, { G: '#ca8a04', g: '#ffffff' });

  const crateKeyGrid = [
    '............',
    '..GGGGGG....',
    '.GggWWggG...',
    '.Gg.KK.gG...',
    '..GGGGGG....',
    '....GG......',
    '....GGg.....',
    '....GG......',
    '....GGGG....',
    '....GG......',
    '....GGG.....',
    '............',
  ];
  reg('item_crate_key_cove', crateKeyGrid, { G: '#0d9488', g: '#5eead4', W: '#ffffff', K: '#0f172a' });
  reg('item_crate_key_crypt', crateKeyGrid, { G: '#7e22ce', g: '#e9d5ff', W: '#ffffff', K: '#0f172a' });
  reg('item_crate_key_lair', crateKeyGrid, { G: '#16a34a', g: '#86efac', W: '#ffffff', K: '#0f172a' });
  reg('item_crate_key_forge', crateKeyGrid, { G: '#ea580c', g: '#fed7aa', W: '#fef08a', K: '#0f172a' });
  reg('item_crate_key_sanctum', crateKeyGrid, { G: '#0284c7', g: '#7dd3fc', W: '#fef08a', K: '#0f172a' });

  // === WORLD & BOSS CHESTS (16x16) ===
  const worldChestGrid = [
    '................',
    '................',
    '...YYYYYYYYYY...',
    '..YBBBBBBBBBBY..',
    '..YbbbbbbbbbbY..',
    '..YYYYYYYYYYYY..',
    '..YbbYYWWYYbbY..',
    '..YbbYYKKYYbbY..',
    '..YbbbbbbbbbbY..',
    '..YBBBBBBBBBBY..',
    '...YYYYYYYYYY...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ];
  reg('prop_world_chest', worldChestGrid, { Y: '#eab308', B: '#78350f', b: '#d97706', W: '#fef08a', K: '#0f172a' });
  reg('prop_world_chest_open', worldChestGrid, { Y: '#64748b', B: '#334155', b: '#475569', W: '#94a3b8', K: '#09090b' });
  reg('prop_boss_chest', worldChestGrid, { Y: '#fef08a', B: '#a16207', b: '#facc15', W: '#ffffff', K: '#7c2d12' });
  reg('prop_boss_chest_open', worldChestGrid, { Y: '#94a3b8', B: '#475569', b: '#64748b', W: '#cbd5e1', K: '#0f172a' });

  // === DUNGEON DOORS (16x16) ===
  const doorGrid = [
    '...SSSSSSSSSS...',
    '..SSDDDDDDDDSS..',
    '.SSDddddddddDSS.',
    '.SDdGGGGGGGGdDS.',
    '.SDdGddddddGdDS.',
    '.SDdGdKKKKdGdDS.',
    '.SDdGdKYYKdGdDS.',
    '.SDdGdKKKKdGdDS.',
    '.SDdGddddddGdDS.',
    '.SDdGGGGGGGGdDS.',
    '.SDddddddddddDS.',
    '.SDddddddddddDS.',
    '.SSSSSSSSSSSSSS.',
    '................',
    '................',
    '................',
  ];
  reg('door_cove', doorGrid, { S: '#475569', D: '#0f766e', d: '#14b8a6', G: '#99f6e4', K: '#0f172a', Y: '#facc15' });
  reg('door_crypt', doorGrid, { S: '#334155', D: '#4c1d95', d: '#7e22ce', G: '#c084fc', K: '#09090b', Y: '#38bdf8' });
  reg('door_lair', doorGrid, { S: '#3f6212', D: '#14532d', d: '#16a34a', G: '#86efac', K: '#09090b', Y: '#facc15' });
  reg('door_forge', doorGrid, { S: '#292524', D: '#9a3412', d: '#ea580c', G: '#fb923c', K: '#09090b', Y: '#fef08a' });
  reg('door_sanctum', doorGrid, { S: '#1e293b', D: '#1e3a8a', d: '#3b82f6', G: '#7dd3fc', K: '#09090b', Y: '#fef08a' });
  reg('door_raid_citadel', doorGrid, { S: '#450a0a', D: '#991b1b', d: '#dc2626', G: '#facc15', K: '#09090b', Y: '#fef08a' });

  // === GATHERABLE WORLD NODES (16x16) ===
  const berryBushGrid = [
    '................',
    '....GGGGGGGG....',
    '..GGggBGGggBGG..',
    '.GGgGGgGGgGGgGG.',
    '.GBggGGGGGGggBG.',
    '.GGgBBGGgGGgBGG.',
    '.GGgGGgBGGGggGG.',
    '..GGgGGGGgGGgG..',
    '...GGGGGGGGGG...',
    '.....BBBBBB.....',
    '......BBBB......',
    '................',
    '................',
    '................',
    '................',
    '................',
  ];
  reg('prop_berry_bush_wild', berryBushGrid, { G: '#15803d', g: '#4ade80', B: '#ef4444' });
  reg('prop_berry_bush_sun', berryBushGrid, { G: '#166534', g: '#86efac', B: '#facc15' });
  reg('prop_berry_bush_moon', berryBushGrid, { G: '#1e3a8a', g: '#38bdf8', B: '#e879f9' });

  reg(
    'prop_oak_tree',
    [
      '....GGGGGGGG....',
      '..GGGggggggGGG..',
      '.GGgGGGGGGGGgGG.',
      '.GGgGggGGggGgGG.',
      'GGgGGGGGGGGGGgGG',
      'GGggGGGGGGGGggGG',
      '.GGGGGGGGGGGGGG.',
      '..GGGGGGGGGGGG..',
      '.....TTTTTT.....',
      '.....TttttT.....',
      '.....TttttT.....',
      '.....TttttT.....',
      '....TTttttTT....',
      '................',
      '................',
      '................',
    ],
    { G: '#14532d', g: '#22c55e', T: '#78350f', t: '#b45309' }
  );

  const stoneVeinGrid = [
    '................',
    '......KK........',
    '.....KrrK..KK...',
    '....KrrWWKKrrK..',
    '...KrWOOrKrOOrK.',
    '..KDrrOOrDROrDrK',
    '..KDrRRWOrDRrDrK',
    '.KDDrrROOOrRRDDK',
    '.KDDDrrrOOrRrrDK',
    '.KDDDDrrrrrDDDDK',
    '..KKKKKKKKKKKKK.',
    '...SSSSSSSSSSS..',
    '................',
    '................',
    '................',
    '................',
  ];
  const ironVeinGrid = [
    '................',
    '....KK...KK.....',
    '...KrrK.KWWK....',
    '..KrOOrKKOOrK...',
    '..KDrOOrMOOrDK..',
    '.KDDrrWOOrDrDDK.',
    '.KDrROOrMRrOOrDK',
    '.KDrOORRRrROOrDK',
    '.KDDrrMMRrRRDDDK',
    '.KDDDDrrrrrrrrDK',
    '..KKKKKKKKKKKKK.',
    '...SSSSSSSSSSS..',
    '................',
    '................',
    '................',
    '................',
  ];
  const arcaneVeinGrid = [
    '.......CC.......',
    '......CWWC......',
    '...KK.COOC.CC...',
    '..KrrKCOOCWOOC..',
    '..KrOOKrrCOOrK..',
    '.KDrOOCrrWOrDrK.',
    '.KDrrCOOCrROrDDK',
    '.KDrCOOWOOCrRDDK',
    '.KDDrrCOOCrrDDDK',
    '.KDDDDrrrrrDDDDK',
    '..KKKKKKKKKKKKK.',
    '...SSSSSSSSSSS..',
    '................',
    '................',
    '................',
    '................',
  ];
  reg('prop_stone_vein', stoneVeinGrid, {
    K: '#0f172a',
    D: '#334155',
    R: '#475569',
    r: '#64748b',
    O: '#cbd5e1',
    W: '#f8fafc',
    S: '#1e293b',
  });
  reg('prop_iron_vein', ironVeinGrid, {
    K: '#0f172a',
    D: '#1e293b',
    R: '#334155',
    r: '#475569',
    M: '#d97706',
    O: '#e2e8f0',
    W: '#ffffff',
    S: '#090d16',
  });
  reg('prop_mithril_vein', arcaneVeinGrid, {
    K: '#090b16',
    D: '#1e1b4b',
    R: '#312e81',
    r: '#4338ca',
    C: '#06b6d4',
    O: '#67e8f9',
    W: '#e0f2fe',
    S: '#1e1b4b',
  });

  // === MATERIALS & BERRIES ICONS (12x12) ===
  reg(
    'mat_timber',
    [
      '............',
      '..BBBBBBBB..',
      '.BbbbbbbbbB.',
      '.BbbWWWWbbB.',
      '..BBBBBBBB..',
      '..BbbbbbbB..',
      '..BbbbbbbB..',
      '..BBBBBBBB..',
      '............',
      '............',
      '............',
      '............',
    ],
    { B: '#78350f', b: '#b45309', W: '#fbbf24' }
  );
  reg(
    'mat_stone',
    [
      '............',
      '....SSSS....',
      '..SSssssSS..',
      '.SSssWWssSS.',
      '.SsssssssSS.',
      '..SSssssSS..',
      '...SSSSSS...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    { S: '#475569', s: '#94a3b8', W: '#e2e8f0' }
  );
  reg(
    'mat_iron_ore',
    [
      '............',
      '...RRRRRR...',
      '..RrOOOrRR..',
      '.RRrOOrOOrR.',
      '.RRRrrrOORR.',
      '..RRRRRRRR..',
      '...RRRRRR...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    { R: '#334155', r: '#64748b', O: '#f1f5f9' }
  );
  reg(
    'mat_arcane_dust',
    [
      '............',
      '.....WW.....',
      '....PppP....',
      '...PppppP...',
      '..PppWWppP..',
      '..PPPPPPPP..',
      '...PPPPPP...',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    { P: '#7e22ce', p: '#c084fc', W: '#f5d0fe' }
  );
  reg(
    'mat_boss_core',
    [
      '............',
      '....GGGG....',
      '..GGrrrrGG..',
      '.GrrWWWWrrG.',
      '.GrWWrrWWrG.',
      '.GrrWWWWrrG.',
      '..GGrrrrGG..',
      '....GGGG....',
      '............',
      '............',
      '............',
      '............',
    ],
    { G: '#facc15', r: '#ef4444', W: '#ffffff' }
  );

  const berryIconGrid = [
    '............',
    '.....GG.....',
    '....GggG....',
    '...BBBBBB...',
    '..BbbbbbbB..',
    '..BbWWbbbB..',
    '..BbbbbbbB..',
    '...BBBBBB...',
    '....BBBB....',
    '............',
    '............',
    '............',
  ];
  reg('mat_wild_berry', berryIconGrid, { G: '#15803d', g: '#4ade80', B: '#b91c1c', b: '#ef4444', W: '#fecaca' });
  reg('mat_sun_berry', berryIconGrid, { G: '#15803d', g: '#4ade80', B: '#ca8a04', b: '#facc15', W: '#fef08a' });
  reg('mat_moon_berry', berryIconGrid, { G: '#312e81', g: '#818cf8', B: '#a21caf', b: '#e879f9', W: '#fdf4ff' });

  reg(
    'mat_oak_plank',
    [
      '............',
      '.BBBBBBBBBB.',
      '.BbbbbbbbbB.',
      '.BBBBBBBBBB.',
      '.BbbbbbbbbB.',
      '.BBBBBBBBBB.',
      '.BbbbbbbbbB.',
      '.BBBBBBBBBB.',
      '............',
      '............',
      '............',
      '............',
    ],
    { B: '#713f12', b: '#d97706' }
  );
  reg(
    'mat_iron_ingot',
    [
      '............',
      '...SSSSSS...',
      '..SssssssS..',
      '.SSsWWWWsSS.',
      '.SssssssssS.',
      '.SSSSSSSSSS.',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    { S: '#475569', s: '#cbd5e1', W: '#ffffff' }
  );
  reg(
    'mat_enchant_scroll',
    [
      '............',
      '..YYYYYYYY..',
      '..YPPPPPPY..',
      '..YPWWWWPY..',
      '..YPPPPPPY..',
      '..YPWPPWPY..',
      '..YYYYYYYY..',
      '............',
      '............',
      '............',
      '............',
      '............',
    ],
    { Y: '#eab308', P: '#9333ea', W: '#f3e8ff' }
  );

  // === GIANT BOSS HAZARD PROJECTILES (16x16) ===
  const giantOrbGrid = [
    '....OOOOOOOO....',
    '..OOooooooooOO..',
    '.OOooYYYYYYooOO.',
    '.OoYYWWWWWWYYoO.',
    'OOoYWWWWWWWWYoOO',
    'OoYWWWWWWWWWWYoO',
    'OoYWWWWWWWWWWYoO',
    'OOoYWWWWWWWWYoOO',
    '.OoYYWWWWWWYYoO.',
    '.OOooYYYYYYooOO.',
    '..OOooooooooOO..',
    '....OOOOOOOO....',
    '................',
    '................',
    '................',
    '................',
  ];
  reg('proj_giant_fireball', giantOrbGrid, { O: '#991b1b', o: '#ef4444', Y: '#fb923c', W: '#fef08a' });
  reg('proj_giant_poison', giantOrbGrid, { O: '#14532d', o: '#16a34a', Y: '#4ade80', W: '#d9f99d' });

  // === BREAKABLE CRACKED WALL BLOCKS (16x16) ===
  reg(
    'prop_cracked_wall',
    [
      'SSSSSSSSSSSSSSSS',
      'SsssssKssKsssssS',
      'SssssKssssKssssS',
      'SKKKKsKssKsKKKKS',
      'SssKKssssssKKssS',
      'SssKsssKKsssKssS',
      'SsssssKssKsssssS',
      'SKKKKsKssKsKKKKS',
      'SssssKssssKssssS',
      'SsssKssssssKsssS',
      'SssKssssssssKssS',
      'SKKKKssssssKKKKS',
      'SsssssKssKsssssS',
      'SsssssKssKsssssS',
      'SssssssssssssssS',
      'SSSSSSSSSSSSSSSS',
    ],
    { S: '#334155', s: '#64748b', K: '#0f172a' }
  );
  reg(
    'prop_cracked_wall_damaged',
    [
      'SSSSSSSSSSSSSSSS',
      'SssYYKssKYYssssS',
      'SsssKssssKsssssS',
      'SKKKYKKssKKYKKKS',
      'SssKKYssssYKKssS',
      'SssKssYKKYssKssS',
      'SssssYKssKYssssS',
      'SKKKKYKssKYKKKKS',
      'SsssKYYssYYKsssS',
      'SssKssYssYssKssS',
      'SsKssssssssssKsS',
      'SKKKKssssssKKKKS',
      'SsssssKYYKsssssS',
      'SsssssKssKsssssS',
      'SssssssssssssssS',
      'SSSSSSSSSSSSSSSS',
    ],
    { S: '#475569', s: '#94a3b8', K: '#090b10', Y: '#fbbf24' }
  );

  // === CRATE ROOM: 5 CRATE MODELS & VAULTMASTER NPC (16x16) ===
  const crateGrid = [
    '................',
    '..TTTTTTTTTTTT..',
    '.TBBBBBBBBBBBBT.',
    '.TBbbTTTTTTbbBT.',
    '.TBbTCCCCCCBbBT.',
    '.TTTTTTTTTTTTTT.',
    '.TBbbTTWWTTbbBT.',
    '.TBbbTTKKTTbbBT.',
    '.TBBBBBBBBBBBBT.',
    '.TBbbBTTTTBbbBT.',
    '.TBbbBCCCCBbbBT.',
    '.TBBBBBBBBBBBBT.',
    '..TTTTTTTTTTTT..',
    '................',
    '................',
    '................',
  ];
  reg('prop_crate_cove', crateGrid, { T: '#f59e0b', B: '#78350f', b: '#b45309', C: '#2dd4bf', W: '#fef08a', K: '#0f172a' });
  reg('prop_crate_crypt', crateGrid, { T: '#c084fc', B: '#3b0764', b: '#6b21a8', C: '#e9d5ff', W: '#ffffff', K: '#0f172a' });
  reg('prop_crate_lair', crateGrid, { T: '#4ade80', B: '#14532d', b: '#15803d', C: '#bbf7d0', W: '#fef08a', K: '#0f172a' });
  reg('prop_crate_forge', crateGrid, { T: '#fb923c', B: '#7c2d12', b: '#c2410c', C: '#fef08a', W: '#ffffff', K: '#0f172a' });
  reg('prop_crate_sanctum', crateGrid, { T: '#facc15', B: '#1e3a8a', b: '#0284c7', C: '#7dd3fc', W: '#ffffff', K: '#0f172a' });

  reg('npc_crate_keeper', npcMerchantGrid, {
    Y: '#facc15',
    y: '#fef08a',
    S: '#f1c27d',
    F: '#ffdbac',
    K: '#0f172a',
    G: '#0369a1',
    g: '#38bdf8',
    B: '#78350f',
  });

  reg('npc_banker', npcMerchantGrid, {
    Y: '#fde047',
    y: '#fef9c3',
    S: '#e0ac69',
    F: '#ffdbac',
    K: '#1c1917',
    G: '#78350f',
    g: '#f59e0b',
    B: '#451a03',
  });

  // Bank ATM Machine (non-bobbing prop_ prefix)
  const atmGrid = [
    '..YYYYYYYYYYYY..',
    '.YMMMMMMMMMMMMy.',
    '.YMSGGGGGGGGSMY.',
    '.YMSgWWggWWgSMY.',
    '.YMSgWWgWWggSMY.',
    '.YMSggWWgWWgSMY.',
    '.YMSGGGGGGGGSMY.',
    '.YMMMMMMMMMMMMy.',
    '.YMKWKWKWKMMBMy.',
    '.YMKKKWKKKMMBMy.',
    '.YMMMMMMMMMMMMy.',
    '.YMDDDDDDDDDDMY.',
    '.YMDGGGGGGGGDMY.',
    '.YMMMMMMMMMMMMy.',
    '.BBBBBBBBBBBBBB.',
    '..KKKKKKKKKKKK..',
  ];
  reg('prop_atm', atmGrid, {
    Y: '#f59e0b',
    y: '#fde047',
    M: '#334155',
    S: '#1e293b',
    G: '#047857',
    g: '#10b981',
    W: '#fef9c3',
    K: '#0f172a',
    B: '#475569',
    D: '#090d16',
  });

  // === HOUSING TIERS 1..5 DISTINCT MODELS (CHEST, ALCHEMY, PET HOME, ARCHITECT, DECOR) ===
  reg('prop_chest_t1', worldChestGrid, { Y: '#92400e', B: '#451a03', b: '#78350f', W: '#cbd5e1', K: '#0f172a' });
  reg('prop_chest_t2', worldChestGrid, { Y: '#cbd5e1', B: '#78350f', b: '#b45309', W: '#fef08a', K: '#0f172a' });
  reg('prop_chest_t3', worldChestGrid, { Y: '#38bdf8', B: '#1e293b', b: '#475569', W: '#e0f2fe', K: '#09090b' });
  reg('prop_chest_t4', worldChestGrid, { Y: '#c084fc', B: '#3b0764', b: '#7e22ce', W: '#fae8ff', K: '#09090b' });
  reg('prop_chest_t5', worldChestGrid, { Y: '#fde047', B: '#991b1b', b: '#eab308', W: '#ffffff', K: '#450a0a' });

  const alchemyGrid = [
    '................',
    '....RR....BB....',
    '....RR....BB....',
    '..WWWWWWWWWWWW..',
    '..WppppppppppW..',
    '...SSSSSSSSSS...',
    '...SccccccccS...',
    '..SScGGGGGGcSS..',
    '..SScGggggGcSS..',
    '...SSccccccSS...',
    '....SSSSSSSS....',
    '.....OO..OO.....',
    '................',
    '................',
    '................',
    '................',
  ];
  reg('prop_alchemy_t1', alchemyGrid, { R: '#ef4444', B: '#3b82f6', W: '#78350f', p: '#92400e', S: '#475569', c: '#64748b', G: '#15803d', g: '#4ade80', O: '#f97316' });
  reg('prop_alchemy_t2', alchemyGrid, { R: '#f87171', B: '#60a5fa', W: '#b45309', p: '#d97706', S: '#334155', c: '#94a3b8', G: '#10b981', g: '#6ee7b7', O: '#fbbf24' });
  reg('prop_alchemy_t3', alchemyGrid, { R: '#38bdf8', B: '#c084fc', W: '#475569', p: '#64748b', S: '#1e293b', c: '#38bdf8', G: '#0284c7', g: '#7dd3fc', O: '#38bdf8' });
  reg('prop_alchemy_t4', alchemyGrid, { R: '#e879f9', B: '#22d3ee', W: '#581c87', p: '#9333ea', S: '#1e1b4b', c: '#a855f7', G: '#d946ef', g: '#f5d0fe', O: '#e879f9' });
  reg('prop_alchemy_t5', alchemyGrid, { R: '#fde047', B: '#fb7185', W: '#ca8a04', p: '#facc15', S: '#450a0a', c: '#fbbf24', G: '#facc15', g: '#ffffff', O: '#fde047' });

  const petHomeGrid = [
    '................',
    '......RRRR......',
    '....RRRRRRRR....',
    '..RRRRRRRRRRRR..',
    '.RRBBBBBBBBBBBR.',
    '..BBBBBBBBBBBB..',
    '..BbbKKKKKKbbB..',
    '..BbbKKKKKKbbB..',
    '..BbbKKYYKKbbB..',
    '..BbbKKKKKKbbB..',
    '..GGGGGGGGGGGG..',
    '..GggggggggggG..',
    '................',
    '................',
    '................',
    '................',
  ];
  reg('prop_pet_home_t1', petHomeGrid, { R: '#92400e', B: '#78350f', b: '#b45309', K: '#1e293b', Y: '#facc15', G: '#15803d', g: '#4ade80' });
  reg('prop_pet_home_t2', petHomeGrid, { R: '#dc2626', B: '#92400e', b: '#d97706', K: '#0f172a', Y: '#fde047', G: '#16a34a', g: '#86efac' });
  reg('prop_pet_home_t3', petHomeGrid, { R: '#2563eb', B: '#334155', b: '#64748b', K: '#0f172a', Y: '#38bdf8', G: '#1e40af', g: '#93c5fd' });
  reg('prop_pet_home_t4', petHomeGrid, { R: '#9333ea', B: '#312e81', b: '#6366f1', K: '#090b16', Y: '#e879f9', G: '#581c87', g: '#d8b4fe' });
  reg('prop_pet_home_t5', petHomeGrid, { R: '#eab308', B: '#7f1d1d', b: '#dc2626', K: '#111827', Y: '#ffffff', G: '#ca8a04', g: '#fef08a' });

  reg('npc_architect_t1', npcMerchantGrid, { Y: '#78350f', y: '#d97706', S: '#f1c27d', F: '#ffdbac', K: '#0f172a', G: '#065f46', g: '#10b981', B: '#78350f' });
  reg('npc_architect_t2', npcMerchantGrid, { Y: '#34d399', y: '#a7f3d0', S: '#f1c27d', F: '#ffdbac', K: '#0f172a', G: '#047857', g: '#34d399', B: '#78350f' });
  reg('npc_architect_t3', npcMerchantGrid, { Y: '#38bdf8', y: '#bae6fd', S: '#f1c27d', F: '#ffdbac', K: '#0f172a', G: '#1e3a8a', g: '#3b82f6', B: '#334155' });
  reg('npc_architect_t4', npcMerchantGrid, { Y: '#e879f9', y: '#fae8ff', S: '#f1c27d', F: '#ffdbac', K: '#0f172a', G: '#581c87', g: '#a855f7', B: '#1e1b4b' });
  reg('npc_architect_t5', npcMerchantGrid, { Y: '#facc15', y: '#ffffff', S: '#f1c27d', F: '#ffdbac', K: '#0f172a', G: '#991b1b', g: '#eab308', B: '#450a0a' });

  reg(
    'prop_crystal_spire',
    [
      '.......CC.......',
      '......CWWC......',
      '.....CWccWC.....',
      '.....CcWWcC.....',
      '....CCcWWcCC....',
      '....CccWWccC....',
      '....CccccccC....',
      '...CCccccccCC...',
      '...CccccccccC...',
      '...SSSSSSSSSS...',
      '..SSssssssssSS..',
      '..SSSSSSSSSSSS..',
      '................',
      '................',
      '................',
      '................',
    ],
    { C: '#7e22ce', c: '#c084fc', W: '#fae8ff', S: '#312e81', s: '#6366f1' }
  );

  reg(
    'prop_gold_pillar',
    [
      '...YYYYYYYYYY...',
      '..YWWWWWWWWWWY..',
      '...YYYYYYYYYY...',
      '....YYWWWWYY....',
      '....YYWWWWYY....',
      '....YYWWWWYY....',
      '....YYWWWWYY....',
      '....YYWWWWYY....',
      '....YYWWWWYY....',
      '....YYWWWWYY....',
      '...YYYYYYYYYY...',
      '..YYYYWWWWYYYY..',
      '..YYYYYYYYYYYY..',
      '................',
      '................',
      '................',
    ],
    { Y: '#ca8a04', W: '#fef08a' }
  );

  reg(
    'prop_bookshelf',
    [
      '..BBBBBBBBBBBB..',
      '.BbbbbbbbbbbbbB.',
      '.BbRRBBGGYYCCbB.',
      '.BbRRBBGGYYCCbB.',
      '.BbbbbbbbbbbbbB.',
      '.BbPPCCRRBBGGbB.',
      '.BbPPCCRRBBGGbB.',
      '.BbbbbbbbbbbbbB.',
      '.BbYYPPGGCCRRbB.',
      '.BbYYPPGGCCRRbB.',
      '..BBBBBBBBBBBB..',
      '..BB........BB..',
      '................',
      '................',
      '................',
      '................',
    ],
    { B: '#451a03', b: '#78350f', R: '#ef4444', G: '#22c55e', Y: '#facc15', C: '#38bdf8', P: '#c084fc' }
  );

  // === 12 PET EGG SPRITES (T1..T8, R, UR, MR, G) ===
  const eggBase = [
    '................',
    '......KKKK......',
    '....KKWWWWKK....',
    '...KWWSSSSWWK...',
    '...KWSSBBSSWK...',
    '..KWSSBWWBSSWK..',
    '..KWSBWWWWBSWK..',
    '..KWSSSSSSSSWK..',
    '..KWSSBWWBSSWK..',
    '..KWWSSBBSSWWK..',
    '...KWWWSSWWWK...',
    '...KWWSSSSWWK...',
    '....KKWWWWKK....',
    '......KKKK......',
    '................',
    '................',
  ];
  const eggPalettes: [string, Record<string, string>][] = [
    ['item_pet_egg_t1', { K: '#451a03', W: '#fef3c7', S: '#d97706', B: '#92400e' }],
    ['item_pet_egg_t2', { K: '#14532d', W: '#dcfce7', S: '#22c55e', B: '#15803d' }],
    ['item_pet_egg_t3', { K: '#881337', W: '#ffe4e6', S: '#fb7185', B: '#e11d48' }],
    ['item_pet_egg_t4', { K: '#7c2d12', W: '#ffedd5', S: '#f97316', B: '#c2410c' }],
    ['item_pet_egg_t5', { K: '#0c4a6e', W: '#e0f2fe', S: '#38bdf8', B: '#0284c7' }],
    ['item_pet_egg_t6', { K: '#713f12', W: '#fef9c3', S: '#facc15', B: '#ca8a04' }],
    ['item_pet_egg_t7', { K: '#1e3a8a', W: '#dbeafe', S: '#60a5fa', B: '#2563eb' }],
    ['item_pet_egg_t8', { K: '#2e1065', W: '#ede9fe', S: '#8b5cf6', B: '#5b21b6' }],
    ['item_pet_egg_r', { K: '#4c1d95', W: '#f5d0fe', S: '#c084fc', B: '#a855f7' }],
    ['item_pet_egg_ur', { K: '#831843', W: '#fce7f3', S: '#f472b6', B: '#db2777' }],
    ['item_pet_egg_mr', { K: '#450a0a', W: '#fee2e2', S: '#ef4444', B: '#b91c1c' }],
    ['item_pet_egg_g', { K: '#78350f', W: '#ffffff', S: '#fef08a', B: '#f59e0b' }],
  ];
  for (const [id, pal] of eggPalettes) {
    reg(id, eggBase, pal);
  }

  // === 12 PET COMPANION SPRITES ===
  // T1 Copper Pup
  reg(
    'pet_copper_pup',
    [
      '................',
      '..KK........KK..',
      '.KBBK..KK..KBBK.',
      '.KBBBBBBBBBBBBK.',
      '..KBBWWBBWWBBK..',
      '..KBBKKBBKKBBK..',
      '..KBBBBKKBBBBK..',
      '...KYYYYYYYYK...',
      '..KBBBBBBBBBBK..',
      '..KBBBBBBBBBBK..',
      '..KBKKBBBBKKBK..',
      '...KK..KK..KK...',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#1c1917', B: '#d97706', W: '#fef3c7', Y: '#facc15' }
  );

  // T2 Moss Slime
  reg(
    'pet_moss_slime',
    [
      '................',
      '......YYYY......',
      '.....GGGGGG.....',
      '...GGggWWggGG...',
      '..GGgGGGGGGgGG..',
      '..GGgGKGGKGgGG..',
      '.GGGGGGGGGGGGGG.',
      '.GGgGGGGGGGGgGG.',
      '.GGggGGGGGGggGG.',
      '..GGggggggggGG..',
      '...KKKKKKKKKK...',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#14532d', G: '#22c55e', g: '#86efac', W: '#ffffff', Y: '#bef264' }
  );

  // T3 Coral Pinchy
  reg(
    'pet_beach_crab',
    [
      '................',
      '.KK..........KK.',
      'KRRK..KKKK..KRRK',
      'KRRRKRRRRRRKRRRK',
      '.KKKRRWKKWRRKKK.',
      '...KRRRRRRRRK...',
      '..KRRrrrrrrRRK..',
      '..KRRRRRRRRRRK..',
      '.KR.KRRRRRRK.RK.',
      '.K..K..KK..K..K.',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#4c0519', R: '#fb7185', r: '#fecdd3', W: '#ffffff' }
  );

  // T4 Ember Beetle
  reg(
    'pet_ember_beetle',
    [
      '................',
      '....KK....KK....',
      '...KYYK..KYYK...',
      '....KBBBBBBK....',
      '...KBOOOOOOBK...',
      '..KBOOYOOYOOBK..',
      '..KBOOOOOOOOBK..',
      '..KBBOYYYYOBBK..',
      '...KBBOOOOBBK...',
      '..K.KBBBBBKK.K..',
      '.....K....K.....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#1c1917', B: '#9a3412', O: '#f97316', Y: '#fde047' }
  );

  // T5 Frost Owl
  reg(
    'pet_frost_owl',
    [
      '................',
      '...KK......KK...',
      '..KCCKCCCCKCCK..',
      '..KCCCCCCCCCCK..',
      '..KCWWKCCKWWCK..',
      '..KCWWYCCYWWCK..',
      '..KCCCCYYCCCCK..',
      '.KCCWWWWWWWWCCK.',
      '.KCCWWCCWWCCKCK.',
      '..KCCWWWWWWCCK..',
      '...KKYKKKKYKK...',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#0c4a6e', C: '#38bdf8', W: '#e0f2fe', Y: '#facc15' }
  );

  // T6 Dune Fox
  reg(
    'pet_sand_fox',
    [
      '................',
      '..KK........KK..',
      '.KYYK......KYYK.',
      '.KYWYKKKKKKYWYK.',
      '..KYYYYYYYYYYK..',
      '..KYYKKYYKKYYK..',
      '...KWWYKKYWWK...',
      '..KYYYYYYYYYYK..',
      '.KKYYWWWWWWYYK..',
      'KWWKYYYYYYYYK...',
      '.KK.KK.KK.KK....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#451a03', Y: '#f59e0b', W: '#fef9c3' }
  );

  // T7 Storm Hawk
  reg(
    'pet_storm_hawk',
    [
      '................',
      '......KKKK......',
      '.....KBBBBK.....',
      '.KK..KBWWBK..KK.',
      'KBBKKBBBBBBKKBBK',
      'KCCBBBYBBYBBBCCK',
      '.KCCBBYYYYBBCCK.',
      '..KCCBBBBBBCCK..',
      '...K.KBBBBK.K...',
      '.....KYYYYK.....',
      '......K..K......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#172554', B: '#3b82f6', C: '#93c5fd', W: '#ffffff', Y: '#fde047' }
  );

  // T8 Shadow Panther
  reg(
    'pet_shadow_panther',
    [
      '................',
      '..KK........KK..',
      '.KPPK.KKKK.KPPK.',
      '.KPPPPPPPPPPPPK.',
      '..KPPCCPPCCPPK..',
      '..KPPCGPPGCPPK..',
      '..KPPPPKKPPPPK..',
      '.KKPPPPPPPPPPK..',
      'KPKKPPPPPPPPPK..',
      '.KKKPP.KK.PPPK..',
      '...KK......KK...',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#09090b', P: '#4c1d95', C: '#a78bfa', G: '#fef08a' }
  );

  // R Arcane Griffin
  reg(
    'pet_arcane_griffin',
    [
      '................',
      '.KK...KKKK...KK.',
      'KPPK.KWWWWK.KPPK',
      'KPPPKWCCCCWKPPPK',
      '.KPPKWCYYCWKPPK.',
      '..KKKWYYYYWKKK..',
      '..KPPPPPPPPPPK..',
      '..KPPWWWWWWPPK..',
      '...KP.KPPK.PK...',
      '...K..K..K..K...',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#3b0764', P: '#9333ea', C: '#e879f9', W: '#ffffff', Y: '#facc15' }
  );

  // UR Astral Phoenix
  reg(
    'pet_astral_phoenix',
    [
      '......YYYY......',
      '.....KPPWPK.....',
      'KK...KPWWPK...KK',
      'KPPKKKYYYYKKKPPK',
      'KWWPPPYPPYPPPWWK',
      '.KWWPPYYYYPPWWK.',
      '..KPPPPPPPPPPK..',
      '...KPPYYYYPPK...',
      '...KYYK..KYYK...',
      '....K.KYYK.K....',
      '.......KK.......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#500724', P: '#ec4899', W: '#fbcfe8', Y: '#fde047' }
  );

  // MR Abyssal Dragon
  reg(
    'pet_abyssal_dragon',
    [
      '..K..K....K..K..',
      '.KRKKRKKKKRKKRK.',
      'KRRRRRRRRRRRRRRK',
      'KRRKRRYRRYRRKRRK',
      '.KKKRRYYYYRRKKK.',
      '..KRRRRRRRRRRK..',
      '..KRRYYYYYYRRK..',
      '.KKRRrrrrrrRRKK.',
      'KRR.KRRRRRRK.RRK',
      '.KK.KK.KK.KK.KK.',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#1c0a0a', R: '#dc2626', r: '#7f1d1d', Y: '#facc15' }
  );

  // G Celestial Seraph (God Pet!)
  reg(
    'pet_celestial_seraph',
    [
      '....YYYYYYYY....',
      '...YWWWWWWWWY...',
      'KK..KYYYYYYK..KK',
      'KWWKKWCCCCWKKWWK',
      'KWWYWCCWWCCWYWK.',
      '.KWWYWCCCCWYWK..',
      '..KYYWWWWWWYYK..',
      '..KWWYYYYYYWWK..',
      '...KWWCCCCWWK...',
      '....KYYYYYYK....',
      '.....KWWWWK.....',
      '......KKKK......',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: '#92400e', Y: '#facc15', W: '#ffffff', C: '#fef08a' }
  );

  cachedBank = { canvases, dataUrls };
  return cachedBank;
}
