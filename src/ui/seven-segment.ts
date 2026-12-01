/**
 * <seven-seg>: display LED de 7 segmentos (Custom Element + Shadow DOM + SVG).
 * Atributos: digits (quantidade), value (texto), color (vermelho|verde|ambar|azul), label.
 */
const SEGMENTS: Record<string, string> = {
  // ordem: a b c d e f g
  '0': '1111110', '1': '0110000', '2': '1101101', '3': '1111001', '4': '0110011',
  '5': '1011011', '6': '1011111', '7': '1110000', '8': '1111111', '9': '1111011',
  A: '1110111', B: '0011111', C: '1001110', D: '0111101', E: '1001111', F: '1000111',
  '-': '0000001', ' ': '0000000', '_': '0001000', R: '0000101', O: '0011101', H: '0110111',
  L: '0001110', P: '1100111', U: '0111110', N: '0010101',
};

const POLYS = [
  '12,6 48,6 54,12 48,18 12,18 6,12', // a
  '54,14 60,20 60,46 54,52 48,46 48,20', // b
  '54,56 60,62 60,88 54,94 48,88 48,62', // c
  '12,90 48,90 54,96 48,102 12,102 6,96', // d
  '6,56 12,62 12,88 6,94 0,88 0,62', // e
  '6,14 12,20 12,46 6,52 0,46 0,20', // f
  '12,48 48,48 54,54 48,60 12,60 6,54', // g
];

const COLORS: Record<string, [string, string]> = {
  vermelho: ['#ff3b30', '#3a0d0b'],
  verde: ['#39ff6a', '#0b2a12'],
  ambar: ['#ffb000', '#332300'],
  azul: ['#3ad7ff', '#08262e'],
};

const digitSvg = (ch: string): string => {
  const code = SEGMENTS[ch.toUpperCase()] ?? SEGMENTS[' ']!;
  const segs = POLYS.map(
    (p, i) => `<polygon class="seg ${code[i] === '1' ? 'on' : ''}" points="${p}" transform="skewX(-6) translate(8 0)"/>`,
  ).join('');
  return `<svg viewBox="-2 0 72 108" aria-hidden="true">${segs}</svg>`;
};

export class SevenSegment extends HTMLElement {
  static observedAttributes = ['value', 'digits', 'color', 'label'];
  private readonly root = this.attachShadow({ mode: 'open' });

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    this.render();
  }

  get value(): string {
    return this.getAttribute('value') ?? '';
  }

  set value(v: string) {
    this.setAttribute('value', v);
  }

  private render(): void {
    const n = Number(this.getAttribute('digits') ?? 4);
    const text = this.value.slice(-n).padStart(n, ' ');
    const [on, off] = COLORS[this.getAttribute('color') ?? 'vermelho'] ?? COLORS.vermelho!;
    const label = this.getAttribute('label');
    this.setAttribute('role', 'img');
    this.setAttribute('aria-label', `${label ?? 'display'}: ${this.value.trim() || 'vazio'}`);
    this.root.innerHTML = `
      <style>
        :host { display: inline-flex; flex-direction: column; gap: 6px; --on: ${on}; --off: ${off}; }
        .panel { display: flex; gap: 4px; padding: 12px 14px; border-radius: 10px;
          background: linear-gradient(#0b0b0d, #050506); border: 1px solid #000;
          box-shadow: inset 0 2px 10px rgba(0,0,0,.9), 0 1px 0 rgba(255,255,255,.06); }
        svg { width: var(--digit-w, 34px); height: auto; overflow: visible; }
        .seg { fill: var(--off); transition: fill .12s, filter .12s; }
        .seg.on { fill: var(--on); filter: drop-shadow(0 0 4px var(--on)) drop-shadow(0 0 10px var(--on)); }
        .label { font: 600 11px/1 ui-monospace, monospace; letter-spacing: .12em; text-transform: uppercase; color: var(--muted, #8a8f98); }
        @media (prefers-reduced-motion: reduce) { .seg { transition: none; } }
      </style>
      ${label ? `<span class="label">${label}</span>` : ''}
      <div class="panel">${[...text].map(digitSvg).join('')}</div>`;
  }
}
customElements.define('seven-seg', SevenSegment);
