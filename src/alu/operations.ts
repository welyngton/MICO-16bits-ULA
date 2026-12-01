import { mask, WORD_MASK } from '../core/bits';
import { claAdd16 } from './cla';

export interface OperationOutput {
  result: number;
  overflow?: boolean;
  carryOut?: boolean;
  /** vetor de carries (opcional, para operações aritméticas) */
  carries?: (0 | 1)[];
}

/**
 * Descrição de uma operação da ULA. Novas operações (XOR, shifts, MUL...)
 * podem ser adicionadas implementando esta interface e chamando `alu.register(op)`.
 */
export interface AluOperation {
  /** código de controle (sinal ctrlULA) */
  readonly opcode: number;
  readonly mnemonic: string;
  readonly label: string;
  readonly description: string;
  /** símbolo usado na interface, ex.: "+", "&" */
  readonly symbol: string;
  /** false para operações unárias (usam só A) */
  readonly usesB: boolean;
  execute(a: number, b: number): OperationOutput;
}

const arithmetic = (r: ReturnType<typeof claAdd16>): OperationOutput => ({
  result: r.sum,
  overflow: r.overflow === 1,
  carryOut: r.carryOut === 1,
  carries: r.carries,
});

export const ADD: AluOperation = {
  opcode: 0b000,
  mnemonic: 'ADD',
  label: 'Soma',
  symbol: '+',
  description: 'R = A + B (somador CLA de 16 bits, 2 níveis de carry antecipado)',
  usesB: true,
  execute: (a, b) => arithmetic(claAdd16(a, b, 0)),
};

export const SUB: AluOperation = {
  opcode: 0b001,
  mnemonic: 'SUB',
  label: 'Subtração',
  symbol: '−',
  description: 'R = A − B (A + ¬B + 1, complemento de dois)',
  usesB: true,
  execute: (a, b) => arithmetic(claAdd16(a, mask(~b), 1)),
};

export const OR: AluOperation = {
  opcode: 0b100,
  mnemonic: 'OR',
  label: 'OU lógico',
  symbol: '|',
  description: 'R = A OR B, bit a bit',
  usesB: true,
  execute: (a, b) => ({ result: (a | b) & WORD_MASK }),
};

export const AND: AluOperation = {
  opcode: 0b101,
  mnemonic: 'AND',
  label: 'E lógico',
  symbol: '&',
  description: 'R = A AND B, bit a bit',
  usesB: true,
  execute: (a, b) => ({ result: a & b & WORD_MASK }),
};

export const NOT: AluOperation = {
  opcode: 0b110,
  mnemonic: 'NOT',
  label: 'Negação',
  symbol: '¬',
  description: 'R = NOT A, inverte os 16 bits de A',
  usesB: false,
  execute: (a) => ({ result: mask(~a) }),
};

export const ID: AluOperation = {
  opcode: 0b111,
  mnemonic: 'ID',
  label: 'Identidade',
  symbol: '=',
  description: 'R = A (passa A direto para a saída)',
  usesB: false,
  execute: (a) => ({ result: mask(a) }),
};

/** Conjunto padrão do MICO16. Os códigos 010 e 011 ficam livres (saída 0), como no original. */
export const DEFAULT_OPERATIONS: readonly AluOperation[] = [ADD, SUB, OR, AND, NOT, ID];
