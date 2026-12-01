import { getBit } from '../core/bits';

/**
 * <led-row>: fileira de LEDs para mostrar uma palavra binária ou flags nomeadas.
 * Atributos: bits (largura), value (número), labels (lista separada por vírgula, opcional), color.
 */
export class LedRow extends HTMLElement {
  static observedAttributes = ['value', 'bits', 'labels', 'color'];
  private readonly root = this.attachShadow({ mode: 'open' });

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    this.render();
  }

  set value(v: number) {
    this.setAttribute('value', String(v));
  }

  private render(): void {
    const bits = Number(this.getAttribute('bits') ?? 16);
    const value = Number(this.getAttribute('value') ?? 0);
    const labels = this.getAttribute('labels')?.split(',');
    const color = this.getAttribute('color') ?? '#ff3b30';
    const leds = Array.from({ length: bits }, (_, k) => {
      const i = bits - 1 - k; // MSB à esquerda
      const on = getBit(value, i) === 1;
      const name = labels ? labels[k] ?? '' : String(i);
      const gap = !labels && i % 4 === 3 && i !== bits - 1 ? ' gap' : '';
      return `<div class="cell${gap}" title="${name}: ${on ? 1 : 0}"><span class="led ${on ? 'on' : ''}"></span><small>${name}</small></div>`;
    }).join('');
    this.setAttribute('role', 'img');
    this.setAttribute('aria-label', labels
      ? labels.map((l, k) => `${l} ${getBit(value, bits - 1 - k) ? 'aceso' : 'apagado'}`).join(', ')
      : `bits ${value.toString(2).padStart(bits, '0')}`);
    this.root.innerHTML = `
      <style>
        :host { display: block; --c: ${color}; }
        .row { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
        .cell { display: flex; flex-direction: column; align-items: center; gap: 4px; }
        .cell.gap { margin-left: 8px; }
        .led { width: 16px; height: 16px; border-radius: 50%;
          background: radial-gradient(circle at 35% 30%, #4a4a4a, #1a1a1a 70%);
          box-shadow: inset 0 -1px 2px rgba(0,0,0,.8), 0 0 0 1px #000; transition: all .12s; }
        .led.on { background: radial-gradient(circle at 35% 30%, #fff, var(--c) 45%, color-mix(in srgb, var(--c) 60%, #000));
          box-shadow: 0 0 6px var(--c), 0 0 14px var(--c), 0 0 0 1px #000; }
        small { font: 10px ui-monospace, monospace; color: var(--muted, #8a8f98); }
        @media (max-width: 560px) {
          .row { gap: 3px; flex-wrap: nowrap; }
          .cell.gap { margin-left: 4px; }
          .led { width: 13px; height: 13px; }
          small { font-size: 8px; }
        }
      </style>
      <div class="row">${leds}</div>`;
  }
}
customElements.define('led-row', LedRow);
