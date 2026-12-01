import './ui/styles.css';
import './ui/seven-segment';
import './ui/led-row';
import './ui/word-input';
import type { WordInput } from './ui/word-input';
import { Datapath } from './datapath/datapath';
import { formatBin, formatHex, toSigned } from './core/bits';
import type { AluResult } from './alu/alu';
import { click } from './ui/sound';
import { load, save, toHash, type SavedState } from './ui/storage';

const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const opBin = (op: number) => op.toString(2).padStart(3, '0');

// ---------------------------------------------------------------------------
// Estado e núcleo
// ---------------------------------------------------------------------------
const state: SavedState = load();
const datapath = new Datapath();
const alu = datapath.alu; // a mesma ULA alimenta as duas telas
const persist = () => save(state);

const toast = (msg: string) => {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1800);
};

const beep = (f?: number) => state.sound && click(f);

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------
const tabs = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
function selectTab(tab: HTMLButtonElement) {
  tabs.forEach((t) => {
    const sel = t === tab;
    t.setAttribute('aria-selected', String(sel));
    t.tabIndex = sel ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')!)!.hidden = !sel;
  });
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]!;
      selectTab(next);
      next.focus();
    }
  });
});
const activePanel = () => (document.getElementById('panel-alu')!.hidden ? 'dp' : 'alu');

// ---------------------------------------------------------------------------
// Tela ULA
// ---------------------------------------------------------------------------
const inA = $<WordInput>('#in-a');
const inB = $<WordInput>('#in-b');
const opBox = $('#op-buttons');
const live = $<HTMLInputElement>('#live');

const operations = alu.operations();
opBox.innerHTML = operations
  .map(
    (op) => `<button role="radio" data-op="${op.opcode}" aria-checked="false" title="${op.description}">
      <b>${op.mnemonic}</b><span>${op.symbol}</span><code>${opBin(op.opcode)}</code></button>`,
  )
  .join('');

function selectOp(opcode: number) {
  state.op = opcode;
  const op = alu.operation(opcode);
  opBox.querySelectorAll<HTMLElement>('[data-op]').forEach((b) => {
    const on = Number(b.dataset.op) === opcode;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  $('#ctrl-bits').textContent = opBin(opcode);
  $('#op-desc').textContent = op ? `${op.label}: ${op.description}` : 'Sem operação';
  inB.toggleAttribute('disabled', op ? !op.usesB : false);
  persist();
  if (state.live) execute(false);
}

function renderResult(r: AluResult) {
  const op = alu.operation(r.op);
  const signed = toSigned(r.result);
  $<HTMLElement & { value: string }>('#seg-hex').value = formatHex(r.result);
  $<HTMLElement & { value: string }>('#seg-sdec').value = String(signed);
  $<HTMLElement & { value: string }>('#seg-dec').value = String(r.result);
  $('#leds-r').setAttribute('value', String(r.result));
  $('#leds-flags').setAttribute('value', String(r.status));
  $('#leds-cout').setAttribute('value', r.carryOut ? '1' : '0');
  const carries = r.carries ? r.carries.slice(0, 16).reduce<number>((acc, c, i) => acc | (c << i), 0) : 0;
  $('#leds-carry').setAttribute('value', String(carries));
  $('.carries').classList.toggle('dim', !r.carries);
  $('#expr').textContent = describe(r, op?.usesB ?? true, op?.symbol ?? '?');
  document.querySelector('.display')!.classList.toggle('ovf', r.flags.o);
}

function describe(r: AluResult, usesB: boolean, symbol: string): string {
  const h = (v: number) => `0x${formatHex(v)}`;
  const lhs = usesB ? `${h(r.a)} ${symbol} ${h(r.b)}` : `${symbol}${h(r.a)}`;
  return `${r.mnemonic}  ${lhs} = ${h(r.result)}  (${toSigned(r.result)})${r.flags.o ? '  ⚠ overflow' : ''}`;
}

function execute(record: boolean) {
  const r = alu.set({ a: inA.value, b: inB.value, op: state.op });
  renderResult(r);
  history.replaceState(null, '', toHash(r.a, r.b, r.op));
  if (record) {
    const line = `${describe(r, alu.operation(r.op)?.usesB ?? true, alu.operation(r.op)?.symbol ?? '?')}  [NZPO=${formatBin(r.status, 4, 0)}]`;
    state.history = [line, ...state.history].slice(0, 30);
    renderHistory();
    beep();
    const disp = document.querySelector('.display')!;
    disp.classList.remove('flash');
    void (disp as HTMLElement).offsetWidth;
    disp.classList.add('flash');
  }
  persist();
}

function renderHistory() {
  const list = $('#hist');
  list.innerHTML = state.history.length
    ? state.history.map(() => `<li><code></code></li>`).join('')
    : '<li class="empty">Nenhuma operação executada ainda.</li>';
  list.querySelectorAll('code').forEach((c, i) => (c.textContent = state.history[i]!));
}

inA.addEventListener('change', () => {
  state.a = inA.value;
  if (state.live) execute(false);
  persist();
});
inB.addEventListener('change', () => {
  state.b = inB.value;
  if (state.live) execute(false);
  persist();
});
opBox.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-op]');
  if (b) {
    selectOp(Number(b.dataset.op));
    beep(1200);
  }
});
opBox.addEventListener('keydown', (e) => {
  if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
  e.preventDefault();
  const idx = operations.findIndex((o) => o.opcode === state.op);
  const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : operations.length - 1;
  const next = operations[(idx + step) % operations.length]!;
  selectOp(next.opcode);
  opBox.querySelector<HTMLElement>(`[data-op="${next.opcode}"]`)!.focus();
});
live.addEventListener('change', () => {
  state.live = live.checked;
  persist();
});
$('#btn-exec').addEventListener('click', () => execute(true));
$('#btn-clear-hist').addEventListener('click', () => {
  state.history = [];
  renderHistory();
  persist();
});
$('#btn-copy-hist').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(state.history.join('\n'));
    toast('Histórico copiado');
  } catch {
    toast('Não foi possível copiar');
  }
});

// ---------------------------------------------------------------------------
// Ferramentas globais
// ---------------------------------------------------------------------------
const soundBtn = $('#btn-sound');
const renderSound = () => {
  soundBtn.setAttribute('aria-pressed', String(state.sound));
  soundBtn.textContent = state.sound ? '🔊 Som' : '🔇 Som';
};
soundBtn.addEventListener('click', () => {
  state.sound = !state.sound;
  renderSound();
  persist();
  beep();
});
$('#btn-share').addEventListener('click', async () => {
  const url = location.href.split('#')[0] + toHash(inA.value, inB.value, state.op);
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'MICO16 ULA', url });
    else {
      await navigator.clipboard.writeText(url);
      toast('Link copiado');
    }
  } catch {
    /* cancelado */
  }
});

document.addEventListener('keydown', (e) => {
  const target = e.composedPath()[0] as HTMLElement;
  const typing = target instanceof HTMLInputElement || target instanceof HTMLSelectElement;
  if (activePanel() === 'alu') {
    if (e.key === 'Enter' && !(target instanceof HTMLButtonElement)) {
      e.preventDefault();
      execute(true);
    } else if (!typing && /^[1-6]$/.test(e.key)) {
      selectOp(operations[Number(e.key) - 1]!.opcode);
    }
  } else if (e.key === ' ' && !typing && !(target instanceof HTMLButtonElement)) {
    e.preventDefault();
    clockDp();
  }
});

// ---------------------------------------------------------------------------
// Tela caminho de dados
// ---------------------------------------------------------------------------
const regOptions = Array.from({ length: datapath.regs.size }, (_, i) => `<option value="${i}">R${i}</option>`).join('');
(['#sig-rega', '#sig-regb', '#sig-regdst'] as const).forEach((s) => ($(s).innerHTML = regOptions));
$('#sig-ctrl').innerHTML = Array.from({ length: 8 }, (_, i) => {
  const op = alu.operation(i);
  return `<option value="${i}">${opBin(i)} · ${op ? op.mnemonic : '—'}</option>`;
}).join('');

const sigImm = $<WordInput>('#sig-imm');
const sel = (s: string) => $<HTMLSelectElement>(s);
const chk = (s: string) => $<HTMLInputElement>(s);

function readSignals() {
  datapath.setSignals({
    regA: Number(sel('#sig-rega').value),
    regB: Number(sel('#sig-regb').value),
    regDst: Number(sel('#sig-regdst').value),
    ctrlULA: Number(sel('#sig-ctrl').value),
    selImm: chk('#sig-selimm').checked,
    loadReg: chk('#sig-load').checked,
    imm5: sigImm.value,
  });
}

function renderDp() {
  const v = datapath.view();
  const h = (n: number) => `0x${formatHex(n)} · ${toSigned(n)}`;
  $('#bus-a').textContent = h(v.busA);
  $('#bus-b').textContent = h(v.signals.selImm ? v.imm16 : v.busB);
  $('#bus-imm').textContent = h(v.imm16);
  $('#bus-r').textContent = `${h(v.alu.result)} (${v.alu.mnemonic})`;
  $<HTMLElement & { value: string }>('#dp-seg').value = formatHex(v.alu.result);
  $<HTMLElement & { value: string }>('#dp-cycle').value = String(v.cycle % 10000);
  $('#dp-flags').setAttribute(
    'value',
    String((Number(v.status.n) << 3) | (Number(v.status.z) << 2) | (Number(v.status.p) << 1) | Number(v.status.o)),
  );
  $('#regs').innerHTML = v.registers
    .map((r, i) => {
      const cls = [i === v.signals.regA ? 'ra' : '', !v.signals.selImm && i === v.signals.regB ? 'rb' : '', i === v.signals.regDst ? 'rd' : '']
        .filter(Boolean)
        .join(' ');
      return `<tr class="${cls}"><th>R${i}</th><td><input data-reg="${i}" value="${formatHex(r)}" maxlength="4" aria-label="R${i} em hexadecimal" spellcheck="false"></td><td>${toSigned(r)}</td><td><code>${formatBin(r)}</code></td></tr>`;
    })
    .join('');
}

function clockDp() {
  readSignals();
  datapath.clock();
  renderDp();
  beep(900);
}

document.querySelectorAll('#panel-dp select, #panel-dp input[type="checkbox"]').forEach((el) =>
  el.addEventListener('change', () => {
    readSignals();
    renderDp();
  }),
);
sigImm.addEventListener('change', () => {
  readSignals();
  renderDp();
});
$('#dp-clock').addEventListener('click', clockDp);
$('#dp-reset').addEventListener('click', () => {
  datapath.reset();
  sel('#sig-rega').value = sel('#sig-regb').value = sel('#sig-regdst').value = sel('#sig-ctrl').value = '0';
  chk('#sig-selimm').checked = true;
  chk('#sig-load').checked = true;
  sigImm.value = 0;
  readSignals();
  renderDp();
  syncAluScreen();
});
$('#regs').addEventListener('change', (e) => {
  const inp = e.target as HTMLInputElement;
  const v = /^[0-9a-f]{1,4}$/i.test(inp.value.trim()) ? parseInt(inp.value.trim(), 16) : null;
  if (v === null) {
    toast('Use até 4 dígitos hexadecimais');
  } else {
    datapath.regs.write(Number(inp.dataset.reg), v);
    readSignals();
  }
  renderDp();
});

/** Ao voltar para a tela ULA, ela deve refletir as entradas atuais (a ULA é compartilhada). */
function syncAluScreen() {
  inA.value = state.a;
  inB.value = state.b;
  execute(false);
}
$('#tab-alu').addEventListener('click', syncAluScreen);
$('#tab-dp').addEventListener('click', () => {
  readSignals();
  renderDp();
});

// ---------------------------------------------------------------------------
// Inicialização
// ---------------------------------------------------------------------------
customElements.whenDefined('word-input').then(() => {
  inA.value = state.a;
  inB.value = state.b;
  live.checked = state.live;
  renderSound();
  renderHistory();
  selectOp(state.op);
  execute(false);
  readSignals();
  renderDp();
});

// API exposta no console para experimentos: window.mico16.alu.compute(1, 2, 0)
Object.assign(window, { mico16: { datapath, alu } });

// Service worker: permite usar offline depois da primeira visita (instalável como PWA).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}
