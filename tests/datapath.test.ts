import { describe, expect, it } from 'vitest';
import { Datapath, extendImm5, formatHex, toSigned, ADD, SUB, OR, AND, NOT, ID } from '../src';

/** Reproduz os scripts .gss originais (legacy/Scripts): carrega 4 em R0 e 3 em R1, opera e grava em R2. */
function script(op: number) {
  const dp = new Datapath();
  dp.reset();
  // R0 = 0 + imm(4)
  dp.setSignals({ regA: 0, regDst: 0, imm5: 4, selImm: true, ctrlULA: ADD.opcode, loadReg: true });
  dp.clock();
  // R1 = R? (zerado) + imm(3): usa R11 (sempre 0 aqui) como base
  dp.setSignals({ regA: 11, regDst: 1, imm5: 3 });
  dp.clock();
  dp.setSignals({ selImm: false, regA: 0, regB: 1, regDst: 2, ctrlULA: op, loadReg: true });
  return dp.clock();
}

describe('caminho de dados MICO16', () => {
  it('extensão de sinal', () => {
    expect(extendImm5(0b01111)).toBe(15);
    expect(formatHex(extendImm5(0b10000))).toBe('FFF0');
    expect(toSigned(extendImm5(0b11111))).toBe(-1);
  });

  it.each([
    [ADD.opcode, 7],
    [SUB.opcode, 1],
    [OR.opcode, 7],
    [AND.opcode, 0],
    [NOT.opcode, 0xfffb],
    [ID.opcode, 4],
  ])('script opcode %i grava %i em R2', (op, expected) => {
    const v = script(op);
    expect(v.registers.slice(0, 3)).toEqual([4, 3, expected]);
  });

  it('REGSTAT guarda flags no clock', () => {
    const dp = new Datapath();
    dp.setSignals({ imm5: 0, ctrlULA: ADD.opcode });
    dp.clock();
    expect(dp.view().status.z).toBe(true);
    dp.setSignals({ imm5: 0b11111 });
    expect(dp.view().status.z).toBe(true); // ainda não houve clock
    dp.clock();
    expect(dp.view().status).toEqual({ n: true, z: false, p: false, o: false });
  });

  it('sem LoadReg não grava', () => {
    const dp = new Datapath();
    dp.setSignals({ imm5: 5, loadReg: false });
    dp.clock();
    expect(dp.view().registers.every((r) => r === 0)).toBe(true);
  });
});
