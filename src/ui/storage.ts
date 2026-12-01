/** Persistência local (localStorage) e estado compartilhável via URL (#hash). */
const KEY = 'mico16-ula:v2';

export interface SavedState {
  a: number;
  b: number;
  op: number;
  live: boolean;
  sound: boolean;
  history: string[];
}

export const DEFAULT_STATE: SavedState = { a: 4, b: 3, op: 0, live: true, sound: false, history: [] };

export function load(): SavedState {
  let s: SavedState = { ...DEFAULT_STATE };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) s = { ...s, ...JSON.parse(raw) };
  } catch {
    /* armazenamento bloqueado */
  }
  return { ...s, ...fromHash(location.hash) };
}

export function save(s: SavedState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignora */
  }
}

export function toHash(a: number, b: number, op: number): string {
  return `#a=${a.toString(16)}&b=${b.toString(16)}&op=${op}`;
}

function fromHash(hash: string): Partial<SavedState> {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const out: Partial<SavedState> = {};
  const hex = (k: string) => {
    const v = p.get(k);
    if (v && /^[0-9a-f]{1,4}$/i.test(v)) return parseInt(v, 16);
    return undefined;
  };
  const a = hex('a');
  const b = hex('b');
  const op = p.get('op');
  if (a !== undefined) out.a = a;
  if (b !== undefined) out.b = b;
  if (op && /^[0-7]$/.test(op)) out.op = Number(op);
  return out;
}
