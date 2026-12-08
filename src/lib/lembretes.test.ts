import { describe, expect, test } from 'vitest';
import { precisaLembrarBackup, textoLembreteBackup } from './lembretes';

const DIA = 86_400_000;
const AGORA = Date.parse('2026-12-10T15:00:00Z');

describe('precisaLembrarBackup', () => {
  test('sem lançamentos, não lembra', () => {
    expect(precisaLembrarBackup(undefined, undefined, AGORA)).toBe(false);
  });

  test('nunca fez backup: conta a partir do primeiro lançamento', () => {
    expect(precisaLembrarBackup(undefined, AGORA - 6 * DIA, AGORA)).toBe(false);
    expect(precisaLembrarBackup(undefined, AGORA - 8 * DIA, AGORA)).toBe(true);
  });

  test('com backup: lembra depois de 7 dias do último', () => {
    expect(precisaLembrarBackup(AGORA - 6 * DIA, AGORA - 90 * DIA, AGORA)).toBe(false);
    expect(precisaLembrarBackup(AGORA - 8 * DIA, AGORA - 90 * DIA, AGORA)).toBe(true);
  });

  test('"Depois" adia até o horário guardado', () => {
    expect(precisaLembrarBackup(AGORA - 8 * DIA, AGORA - 90 * DIA, AGORA, AGORA + 1)).toBe(false);
    expect(precisaLembrarBackup(AGORA - 8 * DIA, AGORA - 90 * DIA, AGORA, AGORA)).toBe(true);
  });
});

describe('textoLembreteBackup', () => {
  test('diz há quantos dias foi o último backup, ou que nunca houve', () => {
    expect(textoLembreteBackup(AGORA - 9 * DIA, AGORA)).toBe('Seu último backup foi há 9 dias.');
    expect(textoLembreteBackup(undefined, AGORA)).toBe('Você ainda não fez nenhum backup.');
  });
});
