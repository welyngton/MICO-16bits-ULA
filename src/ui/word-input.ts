import { formatBin, formatHex, mask, parseWord, toggleBit, toSigned, type NumberBase } from '../core/bits';

/**
 * <word-input>: entrada visual de uma palavra.
 * - chaves (bits) clicáveis, do MSB ao LSB
 * - campos sincronizados em binário, hexadecimal, decimal sem sinal e com sinal
 * - botões rápidos (zerar, inverter, ±1, aleatório)
 * Atributos: bits, label, value, disabled. Dispara o evento `change` com `detail.value`.
 */
export class WordInput extends HTMLElement {
  static observedAttributes = ['disabled', 'label'];
  private readonly root = this.attachShadow({ mode: 'open', delegatesFocus: true });
  private _value = 0;
  private built = false;

  get bits(): number {
    return Number(this.getAttribute('bits') ?? 16);
  }

  get value(): number {
    return this._value;
  }

  set value(v: number) {
    this._value = mask(v, this.bits);
    this.sync();
  }

  connectedCallback(): void {
    if (!this.built) this.build();
    this._value = mask(Number(this.getAttribute('value') ?? this._value), this.bits);
    this.sync();
  }

  attributeChangedCallback(name: string): void {
    if (!this.built) return;
    if (name === 'disabled') this.root.querySelector('fieldset')!.disabled = this.hasAttribute('disabled');
    if (name === 'label') this.root.querySelector('legend')!.textContent = this.getAttribute('label');
  }

  private commit(v: number): void {
    this.value = v;
    this.dispatchEvent(new CustomEvent('change', { detail: { value: this._value }, bubbles: true, composed: true }));
  }

  private build(): void {
    this.built = true;
    const bits = this.bits;
    const switches = Array.from({ length: bits }, (_, k) => {
      const i = bits - 1 - k;
      return `<button type="button" class="bit${i % 4 === 3 && i !== bits - 1 ? ' gap' : ''}" data-bit="${i}" role="switch" aria-checked="false" aria-label="bit ${i}"><span class="knob"></span><small>${i}</small></button>`;
    }).join('');
    const field = (base: NumberBase, label: string, ph: string) =>
      `<label><span>${label}</span><input data-base="${base}" spellcheck="false" autocomplete="off" placeholder="${ph}" inputmode="${base === 'hex' || base === 'bin' ? 'text' : 'numeric'}"></label>`;
    this.root.innerHTML = `
      <style>
        :host { display: block; }
        fieldset { border: 1px solid var(--line, #2a2e36); border-radius: 14px; padding: 14px 16px 16px; margin: 0;
          background: var(--card, #15181d); min-width: 0; }
        fieldset:disabled { opacity: .4; }
        legend { padding: 0 8px; font: 700 13px/1 system-ui, sans-serif; letter-spacing: .08em; color: var(--accent, #ffb000); text-transform: uppercase; }
        .bits { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; margin-bottom: 12px; }
        .bit { all: unset; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 3px; }
        .bit.gap { margin-left: 6px; }
        .knob { width: 18px; height: 30px; border-radius: 4px; background: #23262d; border: 1px solid #000;
          box-shadow: inset 0 -14px 0 #3a3f48, inset 0 1px 0 rgba(255,255,255,.08); transition: box-shadow .1s, background .1s; }
        .bit[aria-checked="true"] .knob { background: #3a2a00;
          box-shadow: inset 0 14px 0 var(--accent, #ffb000), 0 0 8px color-mix(in srgb, var(--accent, #ffb000) 50%, transparent); }
        .bit:focus-visible .knob { outline: 2px solid var(--accent, #ffb000); outline-offset: 2px; }
        small { font: 10px ui-monospace, monospace; color: var(--muted, #8a8f98); }
        .fields { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 8px; }
        label { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
        label span { font: 600 10px system-ui, sans-serif; color: var(--muted, #8a8f98); text-transform: uppercase; letter-spacing: .08em; }
        input { font: 14px ui-monospace, monospace; padding: 7px 8px; border-radius: 8px; min-width: 0;
          border: 1px solid var(--line, #2a2e36); background: var(--bg, #0d0f12); color: var(--fg, #e7e9ee); }
        input:focus { outline: 2px solid var(--accent, #ffb000); outline-offset: -1px; }
        input.bad { border-color: #ff3b30; }
        .actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
        .actions button { font: 600 12px system-ui, sans-serif; padding: 5px 10px; border-radius: 999px; cursor: pointer;
          border: 1px solid var(--line, #2a2e36); background: transparent; color: var(--fg, #e7e9ee); }
        .actions button:hover { border-color: var(--accent, #ffb000); }
        @media (max-width: 560px) {
          .fields { grid-template-columns: 1fr 1fr 1fr; }
          .fields label:first-child { grid-column: 1 / -1; }
          .knob { width: 14px; height: 26px; }
          .bits { gap: 3px; }
        }
      </style>
      <fieldset>
        <legend>${this.getAttribute('label') ?? 'Entrada'}</legend>
        <div class="bits">${switches}</div>
        <div class="fields">
          ${field('bin', 'Binário', '0000 0000 0000 0000')}
          ${field('hex', 'Hex', '0000')}
          ${field('dec', 'Decimal', '0')}
          ${field('sdec', 'Com sinal', '0')}
        </div>
        <div class="actions">
          <button type="button" data-act="zero">Zerar</button>
          <button type="button" data-act="not">Inverter</button>
          <button type="button" data-act="inc">+1</button>
          <button type="button" data-act="dec">−1</button>
          <button type="button" data-act="rand">Aleatório</button>
        </div>
      </fieldset>`;

    this.root.querySelector('.bits')!.addEventListener('click', (e) => {
      const btn = (e.target as Element).closest<HTMLElement>('[data-bit]');
      if (btn) this.commit(toggleBit(this._value, Number(btn.dataset.bit), bits));
    });
    this.root.querySelectorAll<HTMLInputElement>('input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const v = parseWord(inp.value, inp.dataset.base as NumberBase, bits);
        inp.classList.toggle('bad', v === null && inp.value.trim() !== '');
        if (v !== null) this.commit(v);
      });
      inp.addEventListener('blur', () => this.sync());
    });
    this.root.querySelector('.actions')!.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).dataset.act;
      const v = this._value;
      const next: Record<string, () => number> = {
        zero: () => 0,
        not: () => ~v,
        inc: () => v + 1,
        dec: () => v - 1,
        rand: () => crypto.getRandomValues(new Uint16Array(1))[0]!,
      };
      if (act && next[act]) this.commit(next[act]());
    });
  }

  private sync(): void {
    if (!this.built) return;
    const v = this._value;
    const bits = this.bits;
    this.root.querySelectorAll<HTMLElement>('[data-bit]').forEach((b) => {
      b.setAttribute('aria-checked', String(((v >>> Number(b.dataset.bit)) & 1) === 1));
    });
    const text: Record<NumberBase, string> = {
      bin: formatBin(v, bits),
      hex: formatHex(v, bits),
      dec: String(v),
      sdec: String(toSigned(v, bits)),
    };
    const active = this.root.activeElement;
    this.root.querySelectorAll<HTMLInputElement>('input').forEach((inp) => {
      if (inp !== active) {
        inp.value = text[inp.dataset.base as NumberBase];
        inp.classList.remove('bad');
      }
    });
  }
}
customElements.define('word-input', WordInput);
