import type { SpeciesId, SpriteDefinition } from '../simulation/types';

export const SPRITES: Record<SpeciesId, SpriteDefinition> = {
  // 0: Clownfish (11x7) - vibrant orange, crisp white bands, dark outlines
  0: {
    palette: {
      O: '#1e1612',
      // dark outline
      C: '#f97316',
      // bright orange
      D: '#c2410c',
      // deep orange shade
      W: '#f8fafc',
      // crisp white band
      E: '#0f172a',
      // eye
    },
    frames: [
      [
        '....OOO....',
        '..OOCCWOO..',
        'O.OCWCWCEOO',
        'OOOCWCWCCCO',
        'O.ODWCWCDDO',
        '..OODDWOO..',
        '....OOO....',
      ],
      [
        '....OOO....',
        '..OOCCWOO..',
        '.OOCWCWCEOO',
        '.OOCWCWCCCO',
        '.OODWCWCDDO',
        '..OODDWOO..',
        '....OOO....',
      ],
    ],
  },
  // 1: Neon Tetra (9x5) - electric cyan stripe, crimson tail, silver belly
  1: {
    palette: {
      O: '#0f172a',
      // dark outline
      B: '#38bdf8',
      // neon cyan stripe
      R: '#f43f5e',
      // crimson rear
      S: '#e2e8f0',
      // silver belly
      E: '#090d16',
      // eye
    },
    frames: [
      ['..OOOOO..', 'O.BBBBEOO', 'OORRSSSSO', 'O.OOOOOO.', '.........'],
      ['..OOOOO..', '.OBBBBEOO', '.ORRSSSSO', '.OOOOOOO.', '.........'],
    ],
  },
  // 2: Royal Blue Tang (12x8) - royal blue body, black palette, bright yellow tail
  2: {
    palette: {
      O: '#0b132b',
      // deep navy outline
      B: '#2563eb',
      // royal blue
      L: '#60a5fa',
      // highlight blue
      K: '#1e293b',
      // dark palette mark
      Y: '#facc15',
      // yellow tail
      E: '#090d16',
      // eye
    },
    frames: [
      [
        '....OOOO....',
        '..OOBLLBOO..',
        'YYOOKKKBBEBO',
        'YYOBBKKBBBBO',
        'YYOOBBBBBBO.',
        '..OOBBBBOO..',
        '....OOOO....',
        '............',
      ],
      [
        '....OOOO....',
        '..OOBLLBOO..',
        '.YOOKKKBBEBO',
        '.YOBBKKBBBBO',
        '.YOOBBBBBBO.',
        '..OOBBBBOO..',
        '....OOOO....',
        '............',
      ],
    ],
  },
  // 3: Reef Barracuda Predator (18x9) - larger sleek silver-steel predator with crimson dorsal fin, dark tiger bars, and amber eye
  3: {
    palette: {
      O: '#090d16',
      // crisp dark outline
      D: '#334155',
      // slate steel dorsal
      S: '#94a3b8',
      // metallic flank
      L: '#e2e8f0',
      // bright silver belly
      B: '#1e293b',
      // vertical predator stripe
      R: '#ef4444',
      // crimson predator fin accent
      E: '#fbbf24',
      // fierce amber eye
      T: '#f8fafc',
      // sharp jaw highlight
    },
    frames: [
      [
        '......OOOOOO......',
        '....OODDRRDDOOO...',
        'OO.OODSBSSBSSDOOO.',
        'OODDDSSBSBSSSSEOOT',
        'OOSSSSSBSBSSSSSSOO',
        'OO.OOLLLLLLLLLLOO.',
        '....OOOOOOOOOOO...',
        '......OORROO......',
        '..................',
      ],
      [
        '......OOOOOO......',
        '....OODDRRDDOOO...',
        '.OOOODSBSSBSSDOOO.',
        '.ODDDSSBSBSSSSEOOT',
        '.OSSSSSBSBSSSSSSOO',
        '.OOOOLLLLLLLLLLOO.',
        '....OOOOOOOOOOO...',
        '......OORROO......',
        '..................',
      ],
    ],
  },
};
