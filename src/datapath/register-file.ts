import type { ClockedComponent } from '../core/component';
import { Emitter } from '../core/events';
import { mask } from '../core/bits';

export interface RegisterFileState {
  registers: number[];
}

/**
 * Banco de registradores do MICO16: 12 registradores de 16 bits,
 * duas portas de leitura (barramentos A e B) e uma de escrita síncrona.
 */
export class RegisterFile implements ClockedComponent<RegisterFileState> {
  readonly id = 'regfile';
  readonly label = 'Banco de registradores';
  readonly events = new Emitter<{ write: { index: number; value: number } ; reset: void }>();

  private regs: number[];
  private pending: { index: number; value: number } | null = null;

  constructor(readonly size = 12) {
    this.regs = new Array(size).fill(0);
  }

  read(index: number): number {
    return this.regs[this.check(index)]!;
  }

  /** Prepara a escrita (sinais LoadReg + RegDst + R). Ela acontece no próximo `tick()`. */
  scheduleWrite(index: number, value: number): void {
    this.pending = { index: this.check(index), value: mask(value) };
  }

  /** Escrita imediata (útil para a interface e para testes). */
  write(index: number, value: number): void {
    this.regs[this.check(index)] = mask(value);
    this.events.emit('write', { index, value: mask(value) });
  }

  tick(): void {
    if (this.pending) {
      this.write(this.pending.index, this.pending.value);
      this.pending = null;
    }
  }

  reset(): void {
    this.regs.fill(0);
    this.pending = null;
    this.events.emit('reset', undefined);
  }

  snapshot(): RegisterFileState {
    return { registers: [...this.regs] };
  }

  private check(index: number): number {
    if (!Number.isInteger(index) || index < 0 || index >= this.size) {
      throw new RangeError(`registrador inválido: R${index}`);
    }
    return index;
  }
}
