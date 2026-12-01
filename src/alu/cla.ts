/**
 * Somador de 16 bits com carry antecipado (CLA) em dois níveis,
 * simulado no nível de portas lógicas como no projeto Verilog original:
 * quatro blocos CLA de 4 bits + uma unidade de antecipação que gera os
 * carries entre blocos sem esperar a propagação em cascata.
 */
import { getBit } from '../core/bits';

type B = 0 | 1;
const and = (...xs: B[]): B => (xs.every(Boolean) ? 1 : 0);
const or = (...xs: B[]): B => (xs.some(Boolean) ? 1 : 0);
const xor = (a: B, b: B): B => (a ^ b) as B;

export interface Cla4Result {
  sum: B[];
  /** carries internos c0..c4 (c0 = carry de entrada do bloco) */
  carries: B[];
  /** generate do grupo */
  G: B;
  /** propagate do grupo */
  P: B;
}

/** Bloco CLA de 4 bits. */
export function cla4(a: B[], b: B[], cin: B): Cla4Result {
  const g = a.map((ai, i) => and(ai, b[i]!));
  const p = a.map((ai, i) => xor(ai, b[i]!));
  const [g0, g1, g2, g3] = g as [B, B, B, B];
  const [p0, p1, p2, p3] = p as [B, B, B, B];
  const c1 = or(g0, and(p0, cin));
  const c2 = or(g1, and(p1, g0), and(p1, p0, cin));
  const c3 = or(g2, and(p2, g1), and(p2, p1, g0), and(p2, p1, p0, cin));
  const G = or(g3, and(p3, g2), and(p3, p2, g1), and(p3, p2, p1, g0));
  const P = and(p0, p1, p2, p3);
  const c4 = or(G, and(P, cin));
  const carries: B[] = [cin, c1, c2, c3, c4];
  const sum = p.map((pi, i) => xor(pi, carries[i]!));
  return { sum, carries, G, P };
}

export interface Adder16Result {
  sum: number;
  /** carry de saída (bit 16) */
  carryOut: B;
  /** overflow em complemento de dois: c15 XOR c16 */
  overflow: B;
  /** vetor de carries c0..c16 (para visualização) */
  carries: B[];
}

/** Somador CLA de 16 bits (4 x CLA4 + antecipação de segundo nível). */
export function claAdd16(a: number, b: number, cin: 0 | 1 = 0): Adder16Result {
  const bitsA = Array.from({ length: 16 }, (_, i) => getBit(a, i));
  const bitsB = Array.from({ length: 16 }, (_, i) => getBit(b, i));

  // Primeiro passo: G/P de cada grupo independem do carry de entrada.
  const probe = [0, 1, 2, 3].map((k) => cla4(bitsA.slice(k * 4, k * 4 + 4), bitsB.slice(k * 4, k * 4 + 4), 0));
  const G = probe.map((r) => r.G);
  const P = probe.map((r) => r.P);

  // Unidade de antecipação de segundo nível: carries entre blocos.
  const C0: B = cin;
  const C4 = or(G[0]!, and(P[0]!, C0));
  const C8 = or(G[1]!, and(P[1]!, G[0]!), and(P[1]!, P[0]!, C0));
  const C12 = or(G[2]!, and(P[2]!, G[1]!), and(P[2]!, P[1]!, G[0]!), and(P[2]!, P[1]!, P[0]!, C0));
  const C16 = or(
    G[3]!,
    and(P[3]!, G[2]!),
    and(P[3]!, P[2]!, G[1]!),
    and(P[3]!, P[2]!, P[1]!, G[0]!),
    and(P[3]!, P[2]!, P[1]!, P[0]!, C0),
  );
  const groupCarry: B[] = [C0, C4, C8, C12];

  const carries: B[] = [];
  let sum = 0;
  for (let k = 0; k < 4; k++) {
    const r = cla4(bitsA.slice(k * 4, k * 4 + 4), bitsB.slice(k * 4, k * 4 + 4), groupCarry[k]!);
    r.sum.forEach((s, i) => (sum |= s << (k * 4 + i)));
    carries.push(...r.carries.slice(0, 4));
  }
  carries.push(C16);

  return { sum: sum >>> 0, carryOut: C16, overflow: xor(carries[15]!, C16), carries };
}
