import { ComponentRegistry } from '../core/component';
import { Emitter } from '../core/events';
import { mask } from '../core/bits';
import { Alu, type AluResult } from '../alu/alu';
import type { StatusFlags } from '../alu/flags';
import { RegisterFile } from './register-file';
import { StatusRegister } from './status-register';
import { extendImm5 } from './sign-extend';

/** Sinais de controle do caminho de dados (os mesmos switches/dips do circuito original). */
export interface ControlSignals {
  regA: number;
  regB: number;
  regDst: number;
  imm5: number;
  /** true: operando B vem do imediato estendido; false: vem do registrador RegB */
  selImm: boolean;
  ctrlULA: number;
  loadReg: boolean;
}

export const DEFAULT_SIGNALS: ControlSignals = {
  regA: 0,
  regB: 0,
  regDst: 0,
  imm5: 0,
  selImm: true,
  ctrlULA: 0,
  loadReg: false,
};

export interface DatapathView {
  signals: ControlSignals;
  busA: number;
  busB: number;
  imm16: number;
  alu: AluResult;
  status: StatusFlags;
  registers: number[];
  cycle: number;
}

/**
 * Caminho de dados MICO16: Banco de registradores → (mux SelB) → ULA → REGSTAT.
 * Todos os blocos ficam num `ComponentRegistry`, de modo que futuras partes
 * (unidade de controle, PC, memória de instruções/dados) possam ser registradas
 * e receber o mesmo clock.
 */
export class Datapath {
  readonly components = new ComponentRegistry();
  readonly alu: Alu;
  readonly regs: RegisterFile;
  readonly status: StatusRegister;
  readonly events = new Emitter<{ update: DatapathView }>();

  private signals: ControlSignals = { ...DEFAULT_SIGNALS };
  private cycle = 0;

  constructor(options: { alu?: Alu; registers?: RegisterFile } = {}) {
    this.alu = this.components.register(options.alu ?? new Alu());
    this.regs = this.components.register(options.registers ?? new RegisterFile());
    this.status = this.components.register(new StatusRegister());
    this.propagate();
  }

  setSignals(s: Partial<ControlSignals>): DatapathView {
    this.signals = {
      ...this.signals,
      ...s,
      imm5: mask(s.imm5 ?? this.signals.imm5, 5),
    };
    return this.propagate();
  }

  /** Borda de subida do clock: grava R em RegDst (se LoadReg) e as flags no REGSTAT. */
  clock(): DatapathView {
    this.propagate();
    if (this.signals.loadReg) this.regs.scheduleWrite(this.signals.regDst, this.alu.result.result);
    this.components.tickAll();
    this.cycle++;
    return this.propagate();
  }

  reset(): DatapathView {
    this.components.resetAll();
    this.signals = { ...DEFAULT_SIGNALS };
    this.cycle = 0;
    return this.propagate();
  }

  view(): DatapathView {
    const s = this.signals;
    return {
      signals: { ...s },
      busA: this.regs.read(s.regA),
      busB: this.regs.read(s.regB),
      imm16: extendImm5(s.imm5),
      alu: this.alu.result,
      status: this.status.flags,
      registers: this.regs.snapshot().registers,
      cycle: this.cycle,
    };
  }

  /** Lógica combinacional: lê registradores, seleciona B, avalia a ULA. */
  private propagate(): DatapathView {
    const s = this.signals;
    const a = this.regs.read(s.regA);
    const b = s.selImm ? extendImm5(s.imm5) : this.regs.read(s.regB);
    const r = this.alu.set({ a, b, op: s.ctrlULA });
    this.status.setInput(r.status);
    const v = this.view();
    this.events.emit('update', v);
    return v;
  }
}
