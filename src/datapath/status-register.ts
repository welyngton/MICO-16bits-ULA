import type { ClockedComponent } from '../core/component';
import { NO_FLAGS, unpackFlags, type StatusFlags } from '../alu/flags';

/** REGSTAT: guarda as flags (n z p o) da última operação quando habilitado. */
export class StatusRegister implements ClockedComponent<StatusFlags> {
  readonly id = 'regstat';
  readonly label = 'Registrador de status';
  private value: StatusFlags = { ...NO_FLAGS };
  private input = 0;
  enable = true;

  /** Barramento S de 4 bits vindo da ULA. */
  setInput(s: number): void {
    this.input = s & 0xf;
  }

  get flags(): StatusFlags {
    return { ...this.value };
  }

  tick(): void {
    if (this.enable) this.value = unpackFlags(this.input);
  }

  reset(): void {
    this.value = { ...NO_FLAGS };
    this.input = 0;
  }

  snapshot(): StatusFlags {
    return this.flags;
  }
}
