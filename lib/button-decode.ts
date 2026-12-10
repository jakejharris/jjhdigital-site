// Pure deterministic math for letterpress dot-matrix button decode passes.
// Every glyph comes from Inter's bundled Latin subset so proportional slots
// never jump fonts or shift layout. No Math.random() calls: the homepage mood
// deck owns Math.random().

export type DecodeMode = 'hover' | 'press' | 'confirm' | 'reveal';

export type DecodedCell = {
  char: string;
  target: string;
  state: 'pending' | 'head' | 'settled';
};

// Geometric registration marks verified present in app/fonts/inter-regular.ttf.
const PRINT_GLYPHS = ['·', ':', '+', '/', '×', '-'] as const;

export const decodeTiming: Record<DecodeMode, { stagger: number; duration: number; frameMs: number }> = {
  hover: { stagger: 24, duration: 152, frameMs: 38 },
  press: { stagger: 14, duration: 96, frameMs: 32 },
  confirm: { stagger: 16, duration: 112, frameMs: 28 },
  reveal: { stagger: 11, duration: 108, frameMs: 30 },
};

function hashStep(index: number, step: number, salt: number) {
  return Math.abs((index * 31 + step * 17 + salt * 13 + 7) % PRINT_GLYPHS.length);
}

export function decodeLength(label: string, mode: DecodeMode): number {
  const { stagger, duration } = decodeTiming[mode];
  if (label.length === 0) return 0;
  return (label.length - 1) * stagger + duration;
}

// Computes the exact visible character and print-head state for each letter
// of `label` at `elapsed` ms into a decode pass.
export function decodeAt(label: string, elapsed: number, mode: DecodeMode, salt = 0): DecodedCell[] {
  const { stagger, duration, frameMs } = decodeTiming[mode];
  const cells: DecodedCell[] = [];

  for (let i = 0; i < label.length; i++) {
    const target = label[i];
    if (!target.trim()) {
      cells.push({ char: target, target, state: 'settled' });
      continue;
    }

    const local = elapsed - i * stagger;
    if (local < 0) {
      cells.push({ char: target, target, state: 'pending' });
      continue;
    }

    if (local >= duration) {
      cells.push({ char: target, target, state: 'settled' });
      continue;
    }

    const progress = local / duration;
    const step = Math.floor(local / frameMs);

    // Three-beat print-head cadence: dot strike -> registration mark -> specimen uppercase -> crisp lock.
    let char: string;
    if (progress < 0.28) {
      char = '·';
    } else if (progress < 0.68) {
      char = PRINT_GLYPHS[hashStep(i, step, salt)];
    } else {
      const upper = target.toUpperCase();
      char = upper !== target ? upper : PRINT_GLYPHS[(hashStep(i, step, salt) + 2) % PRINT_GLYPHS.length];
    }

    cells.push({ char, target, state: 'head' });
  }

  return cells;
}
