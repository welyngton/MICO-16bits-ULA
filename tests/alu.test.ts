import { describe, expect, it } from 'vitest';
import { Alu, ADD, SUB, OR, AND, NOT, ID, claAdd16, toSigned, type AluOperation } from '../src';

const alu = new Alu();
const run = (op: AluOperation, a: number, b = 0) => alu.compute(a, b, op.opcode);

describe('somador CLA', () => {
  it('confere com a soma aritmética em amostras aleatórias', () => {
    for (let i = 0; i < 5000; i++) {
      const a = (Math.random() * 0x10000) | 0;
      const b = (Math.random() * 0x10000) | 0;
      const cin = (i & 1) as 0 | 1;
      const r = claAdd16(a, b, cin);
      const full = a + b + cin;
      expect(r.sum).toBe(full & 0xffff);
      expect(r.carryOut).toBe(full > 0xffff ? 1 : 0);
      const s = toSigned(a) + toSigned(b) + cin;
      expect(r.overflow === 1).toBe(s > 32767 || s < -32768);
    }
  });
});

describe('ULA', () => {
  it('ADD', () => {
    expect(run(ADD, 4, 3).result).toBe(7);
    const o = run(ADD, 0x7fff, 1);
    expect(o.result).toBe(0x8000);
    expect(o.flags).toEqual({ n: true, z: false, p: false, o: true });
    expect(run(ADD, 0xffff, 1).flags.z).toBe(true);
  });

  it('SUB', () => {
    expect(run(SUB, 4, 3).result).toBe(1);
    const r = run(SUB, 3, 4);
    expect(toSigned(r.result)).toBe(-1);
    expect(r.flags.n).toBe(true);
    expect(run(SUB, 5, 5).flags).toEqual({ n: false, z: true, p: false, o: false });
    expect(run(SUB, 0x8000, 1).flags.o).toBe(true);
  });

  it('lógicas', () => {
    expect(run(OR, 0b1010, 0b0101).result).toBe(0b1111);
    expect(run(AND, 0b1110, 0b0111).result).toBe(0b0110);
    expect(run(NOT, 0x00ff).result).toBe(0xff00);
    expect(run(ID, 0x1234).result).toBe(0x1234);
    expect(run(OR, 1, 2).flags.p).toBe(true);
  });

  it('códigos 010 e 011 não têm operação e produzem 0', () => {
    expect(alu.compute(5, 5, 2).result).toBe(0);
    expect(alu.compute(5, 5, 3).mnemonic).toBe('---');
  });

  it('aceita novas operações plugadas', () => {
    const custom = new Alu().register({
      opcode: 2,
      mnemonic: 'XOR',
      label: 'OU exclusivo',
      symbol: '^',
      description: 'R = A XOR B',
      usesB: true,
      execute: (a, b) => ({ result: a ^ b }),
    });
    expect(custom.compute(0b1100, 0b1010, 2).result).toBe(0b0110);
    expect(() => custom.register({ ...ADD, opcode: 8 })).toThrow();
  });

  it('emite evento ao mudar entradas', () => {
    const a = new Alu();
    let seen = -1;
    a.events.on('change', (r) => (seen = r.result));
    a.set({ a: 2, b: 2, op: ADD.opcode });
    expect(seen).toBe(4);
  });
});
