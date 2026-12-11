// Deterministic letterpress dot-matrix decode math for interactive controls
// and tabular metric readouts. Uses only glyphs verified in the bundled Inter
// Latin subset so proportional slots never jump fonts or shift layout.
// Never calls Math.random().

export type DecodeMode = 'control' | 'metric';

export type DecodedCell = {
  char: string;
  target: string;
  state: 'pending' | 'head' | 'settled';
};

// Geometric registration marks verified in Inter Latin subset.
export const PRINT_GLYPHS = ['·', ':', '+', '/', '×', '-'] as const;
const DIGIT_CYCLE = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export const decodeTiming: Record<DecodeMode, { stagger: number; duration: number; frameMs: number }> = {
  control: { stagger: 12, duration: 96, frameMs: 32 },
  metric: { stagger: 14, duration: 112, frameMs: 28 },
};

function hashIndex(index: number, step: number, salt: number, mod: number): number {
  return Math.abs((index * 31 + step * 17 + salt * 13 + 7) % mod);
}

export function decodeLength(label: string, mode: DecodeMode): number {
  if (label.length === 0) return 0;
  const { stagger, duration } = decodeTiming[mode];
  return (label.length - 1) * stagger + duration;
}

// Computes exact visible glyphs at `elapsed` ms into a deterministic decode pass.
// Numeric characters cycle through tabular digits so tabular-nums readouts stay
// strictly locked to their exact pixel width with zero layout shift.
export function decodeAt(
  label: string,
  elapsed: number,
  mode: DecodeMode,
  salt = 0,
): DecodedCell[] {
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
    const isDigit = target >= '0' && target <= '9';

    let char: string;
    if (isDigit && mode === 'metric') {
      // Tabular digits keep identical advance width across 0-9.
      char = DIGIT_CYCLE[hashIndex(i, step, salt, DIGIT_CYCLE.length)];
    } else if (progress < 0.28) {
      char = '·';
    } else if (progress < 0.68) {
      char = PRINT_GLYPHS[hashIndex(i, step, salt, PRINT_GLYPHS.length)];
    } else {
      const upper = target.toUpperCase();
      char = upper !== target ? upper : PRINT_GLYPHS[hashIndex(i + 2, step, salt, PRINT_GLYPHS.length)];
    }

    cells.push({ char, target, state: 'head' });
  }

  return cells;
}

export function decodeStringAt(
  label: string,
  elapsed: number,
  mode: DecodeMode,
  salt = 0,
): string {
  return decodeAt(label, elapsed, mode, salt)
    .map((cell) => cell.char)
    .join('');
}
