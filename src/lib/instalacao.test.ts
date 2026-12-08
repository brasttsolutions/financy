import { describe, expect, test } from 'vitest';
import { ehIOS, estaInstalado, telaInicial } from './instalacao';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD_COMO_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

describe('ehIOS', () => {
  test('iPhone e iPad (inclusive o iPad que se diz Mac, por ter toque)', () => {
    expect(ehIOS(IPHONE, 5)).toBe(true);
    expect(ehIOS(IPAD_COMO_MAC, 5)).toBe(true);
  });

  test('Mac de verdade (sem toque) e Android não', () => {
    expect(ehIOS(IPAD_COMO_MAC, 0)).toBe(false);
    expect(ehIOS(ANDROID, 5)).toBe(false);
  });
});

describe('estaInstalado', () => {
  test('aberto pelo ícone: navigator.standalone (iOS) ou display-mode standalone', () => {
    expect(estaInstalado(true, false)).toBe(true);
    expect(estaInstalado(undefined, true)).toBe(true);
    expect(estaInstalado(false, false)).toBe(false);
    expect(estaInstalado(undefined, false)).toBe(false);
  });
});

describe('telaInicial', () => {
  const base = { ios: true, instalado: false, dispensouInstalar: false, onboardingConcluido: false };

  test('no iPhone, fora do app instalado, primeiro ensina a instalar; depois, as boas-vindas', () => {
    expect(telaInicial(base)).toBe('instalar');
    expect(telaInicial({ ...base, dispensouInstalar: true })).toBe('boasVindas');
    expect(telaInicial({ ...base, instalado: true })).toBe('boasVindas');
  });

  test('em outros aparelhos vai direto às boas-vindas; com o primeiro uso feito, nada', () => {
    expect(telaInicial({ ...base, ios: false })).toBe('boasVindas');
    expect(telaInicial({ ...base, onboardingConcluido: true })).toBeUndefined();
  });
});
