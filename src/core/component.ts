/**
 * Contratos comuns a todas as partes do processador.
 *
 * A ULA é apenas o primeiro bloco. Registradores, unidade de controle, memória,
 * contador de programa etc. devem implementar `CpuComponent` (e `ClockedComponent`
 * quando forem síncronos) para que possam ser montados num `Datapath`/`Cpu` futuro
 * sem mudar o código existente.
 */
export interface CpuComponent<State = unknown> {
  /** Identificador único dentro da CPU (ex.: "alu", "regfile", "pc"). */
  readonly id: string;
  /** Nome legível para a interface. */
  readonly label: string;
  /** Volta ao estado inicial (equivale ao sinal Reset). */
  reset(): void;
  /** Cópia imutável do estado atual, útil para a UI, testes e depuração. */
  snapshot(): State;
}

/** Componente que muda de estado na borda de subida do clock. */
export interface ClockedComponent<State = unknown> extends CpuComponent<State> {
  /** Aplica as entradas registradas e avança um ciclo de clock. */
  tick(): void;
}

export const isClocked = (c: CpuComponent): c is ClockedComponent =>
  typeof (c as Partial<ClockedComponent>).tick === 'function';

/**
 * Registro de componentes: o ponto onde novas partes da CPU são "plugadas".
 * Um clock global chama `tick()` em todos os componentes síncronos registrados.
 */
export class ComponentRegistry {
  private readonly items = new Map<string, CpuComponent>();

  register<C extends CpuComponent>(component: C): C {
    if (this.items.has(component.id)) throw new Error(`Componente duplicado: ${component.id}`);
    this.items.set(component.id, component);
    return component;
  }

  get<C extends CpuComponent>(id: string): C {
    const c = this.items.get(id);
    if (!c) throw new Error(`Componente não encontrado: ${id}`);
    return c as C;
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  all(): CpuComponent[] {
    return [...this.items.values()];
  }

  resetAll(): void {
    this.items.forEach((c) => c.reset());
  }

  tickAll(): void {
    this.items.forEach((c) => isClocked(c) && c.tick());
  }
}
