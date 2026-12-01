# MICO16 · ULA de 16 bits

Simulador da ULA de 16 bits do processador **MICO16**, reescrito em **TypeScript** e executado
**inteiramente no navegador** (sem backend).

**Acesse:** https://welyngton.github.io/MICO-16bits-ULA/

## Criado por
Rafael Rotelok
Welyngton Jose Vinicius Dal Pra

O projeto original em Verilog/TkGate está preservado em [`legacy/`](legacy/).

## Funcionalidades

- **Entrada visual dos operandos**: 16 chaves (bits) clicáveis e campos sincronizados em binário,
  hexadecimal, decimal sem sinal e decimal com sinal (complemento de dois), além de atalhos
  (zerar, inverter, ±1, aleatório).
- **Display LED**: resultado em displays de 7 segmentos (hex, decimal com sinal e sem sinal),
  fileira de 16 LEDs com os bits de R, LEDs de status **N Z P O**, carry out e a cadeia de carries do somador.
- **Operações** (sinal `ctrlULA`, mesmos códigos do circuito original):

  | ctrlULA | Operação | Descrição |
  |:------:|:--------:|-----------|
  | `000` | ADD | Somador CLA de 16 bits (4 blocos CLA de 4 bits + carry antecipado de 2º nível), simulado porta a porta |
  | `001` | SUB | A + ¬B + 1 (complemento de dois) |
  | `010` / `011` | — | livres (saída 0), prontos para novas operações |
  | `100` | OR | bit a bit |
  | `101` | AND | bit a bit |
  | `110` | NOT | inverte A |
  | `111` | ID | identidade (R = A) |

- **Caminho de dados**: banco de 12 registradores, mux SelB (registrador ou imediato de 5 bits com
  extensão de sinal), ULA e registrador de status (REGSTAT), com clock passo a passo.
- **Recursos do navegador**: Custom Elements + Shadow DOM, SVG, Web Audio (som de clique opcional),
  `localStorage` (guarda estado e histórico), link compartilhável via `#hash`, Clipboard / Web Share API,
  Service Worker + Web App Manifest (funciona offline e pode ser instalado como app), atalhos de teclado
  e suporte a leitores de tela.

### Atalhos
- `Enter`: executa a operação (aba ULA)
- `1`–`6`: seleciona a operação
- `Espaço`: pulso de clock (aba Caminho de dados)

## Arquitetura

```
src/
  core/        bits.ts (palavras de N bits), component.ts (contratos da CPU), events.ts
  alu/         cla.ts (somador CLA), operations.ts, flags.ts, alu.ts
  datapath/    register-file.ts, status-register.ts, sign-extend.ts, datapath.ts
  ui/          componentes visuais (<word-input>, <seven-seg>, <led-row>), estilos, persistência
  index.ts     API pública do núcleo (sem dependência de DOM)
```

O núcleo é independente da interface. Todas as partes implementam `CpuComponent`
(ou `ClockedComponent`, se forem síncronas) e são registradas num `ComponentRegistry`, que
distribui `reset()` e `tick()`. Para evoluir para um processador completo basta criar novos
componentes (contador de programa, memória, unidade de controle...) e registrá-los:

```ts
import { Datapath, type ClockedComponent } from './src';

class ProgramCounter implements ClockedComponent<number> {
  readonly id = 'pc';
  readonly label = 'Contador de programa';
  private pc = 0;
  tick() { this.pc = (this.pc + 1) & 0xffff; }
  reset() { this.pc = 0; }
  snapshot() { return this.pc; }
}

const dp = new Datapath();
dp.components.register(new ProgramCounter());
dp.clock(); // a ULA, os registradores e o PC recebem o mesmo clock
```

Novas operações da ULA também são plugáveis:

```ts
dp.alu.register({
  opcode: 0b010, mnemonic: 'XOR', label: 'OU exclusivo', symbol: '^',
  description: 'R = A XOR B', usesB: true,
  execute: (a, b) => ({ result: a ^ b }),
});
```

No console do navegador, o simulador fica disponível em `window.mico16`.

## Desenvolvimento

```bash
npm install
npm run dev      # servidor local
npm test         # testes (inclui a reprodução dos scripts .gss originais)
npm run build    # gera dist/
```

O deploy no GitHub Pages é automático a cada push no `master`
(`.github/workflows/deploy.yml`).
