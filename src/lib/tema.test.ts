import { describe, expect, test } from 'vitest';
import { resolverTema } from './tema';

describe('resolverTema', () => {
  test('auto segue o sistema escuro', () => {
    expect(resolverTema('auto', true)).toBe('escuro');
  });

  test('auto segue o sistema claro', () => {
    expect(resolverTema('auto', false)).toBe('claro');
  });

  test('claro escolhido vence o sistema escuro', () => {
    expect(resolverTema('claro', true)).toBe('claro');
  });

  test('escuro escolhido vence o sistema claro', () => {
    expect(resolverTema('escuro', false)).toBe('escuro');
  });
});
