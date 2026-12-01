import { getBit, mask, WORD_BITS } from '../core/bits';

/** Bits de status da ULA (mesma ordem do registrador REGSTAT original). */
export interface StatusFlags {
  /** negativo: bit de sinal do resultado */
  n: boolean;
  /** zero */
  z: boolean;
  /** positivo: nem negativo nem zero (NOR de n e z) */
  p: boolean;
  /** overflow aritmético (somente ADD/SUB) */
  o: boolean;
}

export const NO_FLAGS: StatusFlags = Object.freeze({ n: false, z: false, p: false, o: false });

export function computeFlags(result: number, overflow = false, bits = WORD_BITS): StatusFlags {
  const r = mask(result, bits);
  const n = getBit(r, bits - 1) === 1;
  const z = r === 0;
  return { n, z, p: !n && !z, o: overflow };
}

/** Empacota as flags no barramento S de 4 bits: S[3]=n, S[2]=z, S[1]=p, S[0]=o. */
export const packFlags = (f: StatusFlags): number =>
  (Number(f.n) << 3) | (Number(f.z) << 2) | (Number(f.p) << 1) | Number(f.o);

export const unpackFlags = (s: number): StatusFlags => ({
  n: !!(s & 8),
  z: !!(s & 4),
  p: !!(s & 2),
  o: !!(s & 1),
});
