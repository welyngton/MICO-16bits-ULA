import { mask, signExtend } from '../core/bits';

/** Extensão de sinal Imm5 → Imm16 (copia o bit 4 para os bits 5..15). */
export const extendImm5 = (imm5: number): number => signExtend(mask(imm5, 5), 5, 16);
