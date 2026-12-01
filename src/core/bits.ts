/**
 * Utilitários para palavras binárias de largura fixa.
 * Todo o simulador trabalha com inteiros sem sinal mascarados para a largura do barramento.
 */
export const WORD_BITS = 16;
export const WORD_MASK = 0xffff;

export type Word = number;

export const mask = (value: number, bits = WORD_BITS): number =>
  bits >= 32 ? value >>> 0 : (value & ((1 << bits) - 1)) >>> 0;

export const toSigned = (value: number, bits = WORD_BITS): number => {
  const v = mask(value, bits);
  const sign = 1 << (bits - 1);
  return v & sign ? v - (1 << bits) : v;
};

export const fromSigned = (value: number, bits = WORD_BITS): number => mask(value, bits);

export const getBit = (value: number, index: number): 0 | 1 => ((value >>> index) & 1) as 0 | 1;

export const setBit = (value: number, index: number, bit: boolean | 0 | 1, bits = WORD_BITS): number =>
  mask(bit ? value | (1 << index) : value & ~(1 << index), bits);

export const toggleBit = (value: number, index: number, bits = WORD_BITS): number =>
  mask(value ^ (1 << index), bits);

export const toBits = (value: number, bits = WORD_BITS): (0 | 1)[] =>
  Array.from({ length: bits }, (_, i) => getBit(value, i));

export const fromBits = (list: ReadonlyArray<0 | 1 | boolean>): number =>
  list.reduce<number>((acc, b, i) => (b ? acc | (1 << i) : acc), 0) >>> 0;

export const formatBin = (value: number, bits = WORD_BITS, group = 4): string => {
  const s = mask(value, bits).toString(2).padStart(bits, '0');
  if (group <= 0) return s;
  // agrupa a partir do bit menos significativo (direita)
  const out: string[] = [];
  for (let end = s.length; end > 0; end -= group) out.unshift(s.slice(Math.max(0, end - group), end));
  return out.join(' ');
};

export const formatHex = (value: number, bits = WORD_BITS): string =>
  mask(value, bits).toString(16).toUpperCase().padStart(Math.ceil(bits / 4), '0');

/** Extensão de sinal: copia o bit mais significativo de `fromBitsWidth` para os bits superiores. */
export const signExtend = (value: number, fromBitsWidth: number, toBitsWidth = WORD_BITS): number =>
  mask(toSigned(value, fromBitsWidth), toBitsWidth);

export type NumberBase = 'bin' | 'hex' | 'dec' | 'sdec';

/**
 * Converte texto digitado pelo usuário em palavra. Aceita prefixos 0x / 0b e valores negativos.
 * Retorna `null` se o texto não for válido ou não couber na largura.
 */
export const parseWord = (text: string, base: NumberBase, bits = WORD_BITS): number | null => {
  const t = text.trim().replace(/[\s_]/g, '').toLowerCase();
  if (!t) return null;
  let n: number;
  switch (base) {
    case 'bin': {
      const s = t.startsWith('0b') ? t.slice(2) : t;
      if (!/^[01]+$/.test(s) || s.length > bits) return null;
      n = parseInt(s, 2);
      break;
    }
    case 'hex': {
      const s = t.startsWith('0x') ? t.slice(2) : t;
      if (!/^[0-9a-f]+$/.test(s) || s.length > Math.ceil(bits / 4)) return null;
      n = parseInt(s, 16);
      break;
    }
    case 'dec':
    case 'sdec': {
      if (!/^[-+]?\d+$/.test(t)) return null;
      n = parseInt(t, 10);
      const min = -(2 ** (bits - 1));
      const max = 2 ** bits - 1;
      if (n < min || n > max) return null;
      break;
    }
  }
  if (n > 2 ** bits - 1) return null;
  return mask(n, bits);
};
