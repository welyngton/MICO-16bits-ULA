import type { CpuComponent } from '../core/component';
import { Emitter } from '../core/events';
import { mask } from '../core/bits';
import { computeFlags, packFlags, type StatusFlags } from './flags';
import { DEFAULT_OPERATIONS, type AluOperation } from './operations';

export interface AluInputs {
  a: number;
  b: number;
  /** sinal ctrlULA (3 bits no MICO16) */
  op: number;
}

export interface AluResult {
  a: number;
  b: number;
  op: number;
  mnemonic: string;
  result: number;
  flags: StatusFlags;
  /** barramento S de 4 bits (n z p o) */
  status: number;
  carryOut: boolean;
  carries?: (0 | 1)[];
}

export interface AluState extends AluInputs {
  output: AluResult;
}

type AluEvents = { change: AluResult };

/**
 * ULA combinacional de 16 bits. As saídas são recalculadas sempre que uma entrada muda,
 * exatamente como um circuito combinacional. O conjunto de operações é extensível.
 */
export class Alu implements CpuComponent<AluState> {
  readonly id: string;
  readonly label = 'ULA 16 bits';
  readonly events = new Emitter<AluEvents>();
  readonly opBits: number;

  private readonly ops = new Map<number, AluOperation>();
  private inputs: AluInputs = { a: 0, b: 0, op: 0 };
  private output: AluResult;

  constructor(options: { id?: string; opBits?: number; operations?: readonly AluOperation[] } = {}) {
    this.id = options.id ?? 'alu';
    this.opBits = options.opBits ?? 3;
    (options.operations ?? DEFAULT_OPERATIONS).forEach((op) => this.register(op));
    this.output = this.evaluate();
  }

  /** Pluga uma nova operação (ou substitui uma existente com o mesmo opcode). */
  register(op: AluOperation): this {
    if (op.opcode < 0 || op.opcode >= 1 << this.opBits) {
      throw new RangeError(`opcode ${op.opcode} não cabe em ${this.opBits} bits`);
    }
    this.ops.set(op.opcode, op);
    return this;
  }

  operations(): AluOperation[] {
    return [...this.ops.values()].sort((x, y) => x.opcode - y.opcode);
  }

  operation(opcode: number): AluOperation | undefined {
    return this.ops.get(opcode);
  }

  /** Define uma ou mais entradas e reavalia o circuito. */
  set(inputs: Partial<AluInputs>): AluResult {
    this.inputs = {
      a: mask(inputs.a ?? this.inputs.a),
      b: mask(inputs.b ?? this.inputs.b),
      op: mask(inputs.op ?? this.inputs.op, this.opBits),
    };
    this.output = this.evaluate();
    this.events.emit('change', this.output);
    return this.output;
  }

  /** Atalho funcional: calcula sem alterar o estado. */
  compute(a: number, b: number, op: number): AluResult {
    return this.evaluate({ a: mask(a), b: mask(b), op });
  }

  get result(): AluResult {
    return this.output;
  }

  reset(): void {
    this.set({ a: 0, b: 0, op: 0 });
  }

  snapshot(): AluState {
    return { ...this.inputs, output: { ...this.output } };
  }

  private evaluate(inputs: AluInputs = this.inputs): AluResult {
    const op = this.ops.get(inputs.op);
    // Códigos sem operação ligada ao multiplexador produzem 0 (como o supply0 do original).
    const out = op ? op.execute(inputs.a, inputs.b) : { result: 0 };
    const result = mask(out.result);
    const flags = op ? computeFlags(result, !!out.overflow) : { n: false, z: false, p: false, o: false };
    return {
      ...inputs,
      mnemonic: op?.mnemonic ?? '---',
      result,
      flags,
      status: packFlags(flags),
      carryOut: !!out.carryOut,
      carries: out.carries,
    };
  }
}
