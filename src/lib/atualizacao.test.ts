import { describe, expect, it } from 'vitest';
import { deveProcurarAtualizacao, INTERVALO_PROCURA_MS } from './atualizacao';

const AGORA = Date.UTC(2026, 11, 8, 15, 0);
const MIN = 60_000;

describe('deveProcurarAtualizacao', () => {
  it('procura de hora em hora, ao voltar para o app', () => {
    expect(INTERVALO_PROCURA_MS).toBe(60 * MIN);
    expect(deveProcurarAtualizacao(AGORA - 59 * MIN, AGORA, true)).toBe(false);
    expect(deveProcurarAtualizacao(AGORA - 60 * MIN, AGORA, true)).toBe(true);
  });

  it('sem nenhuma procura ainda, procura', () => {
    expect(deveProcurarAtualizacao(undefined, AGORA, true)).toBe(true);
  });

  it('sem internet, não procura', () => {
    expect(deveProcurarAtualizacao(undefined, AGORA, false)).toBe(false);
    expect(deveProcurarAtualizacao(AGORA - 5 * 60 * MIN, AGORA, false)).toBe(false);
  });

  it('relógio do aparelho voltou para trás: procura em vez de esperar o relógio alcançar', () => {
    expect(deveProcurarAtualizacao(AGORA + 3 * 60 * MIN, AGORA, true)).toBe(true);
  });
});
