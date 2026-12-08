import { describe, expect, it } from 'vitest';

// Regra de privacidade (docs/decisoes.md, Fase 8): todo o acesso à rede fica em src/lib/mercado.ts.
const arquivos = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true });

const ACESSO_A_REDE = [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /\bWebSocket\b/, /\bEventSource\b/, /https?:\/\//];

describe('rede isolada', () => {
  it('encontra os arquivos do app', () => {
    expect(Object.keys(arquivos).length).toBeGreaterThan(30);
    expect(Object.keys(arquivos)).toContain('./mercado.ts');
  });

  it('só src/lib/mercado.ts acessa a rede ou cita endereços da internet', () => {
    const fora = Object.entries(arquivos)
      .filter(([caminho]) => caminho !== './mercado.ts')
      .flatMap(([caminho, codigo]) => ACESSO_A_REDE.filter((padrao) => padrao.test(codigo)).map((padrao) => `${caminho}: ${padrao}`));
    expect(fora).toEqual([]);
  });
});
