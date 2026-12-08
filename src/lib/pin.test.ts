import { describe, expect, test } from 'vitest';
import {
  conferirPin,
  esperaMs,
  gerarSalt,
  hashDoPin,
  lerTentativas,
  pinValido,
  precisaBloquear,
  registrarErro,
  textoEspera,
  zerarTentativas,
  type Armazenamento,
} from './pin';

function memoria(inicial: Record<string, string> = {}): Armazenamento & { dados: Record<string, string> } {
  const dados = { ...inicial };
  return {
    dados,
    getItem: (k) => dados[k] ?? null,
    setItem: (k, v) => {
      dados[k] = v;
    },
    removeItem: (k) => {
      delete dados[k];
    },
  };
}

describe('pinValido', () => {
  test('aceita de 4 a 6 dígitos', () => {
    expect(pinValido('1234')).toBe(true);
    expect(pinValido('123456')).toBe(true);
  });

  test('recusa menos de 4, mais de 6 ou algo que não seja dígito', () => {
    for (const pin of ['', '123', '1234567', '12a4', '12 34', '١٢٣٤']) expect(pinValido(pin)).toBe(false);
  });
});

describe('hash do PIN', () => {
  test('o salt tem 16 bytes em hexadecimal e muda a cada vez', () => {
    const a = gerarSalt();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(gerarSalt()).not.toBe(a);
  });

  test('mesmo PIN e mesmo salt dão o mesmo hash; outro salt ou outro PIN, outro hash', async () => {
    const h = await hashDoPin('1234', 'aa');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashDoPin('1234', 'aa')).toBe(h);
    expect(await hashDoPin('1234', 'bb')).not.toBe(h);
    expect(await hashDoPin('1235', 'aa')).not.toBe(h);
  });

  test('é o SHA-256 de "salt:pin"', async () => {
    // printf 'aa:1234' | sha256sum
    expect(await hashDoPin('1234', 'aa')).toBe('0bf44aa61f8c04c08d2068bff1fcd4f6441ec64043e4fae69eca72d184aa51df');
  });

  test('conferir: acerta só com o PIN certo; sem PIN guardado, nunca acerta', async () => {
    const salt = gerarSalt();
    const config = { pinSalt: salt, pinHash: await hashDoPin('4321', salt) };
    expect(await conferirPin('4321', config)).toBe(true);
    expect(await conferirPin('1234', config)).toBe(false);
    expect(await conferirPin('4321', {})).toBe(false);
  });
});

describe('tentativas erradas', () => {
  test('sem espera até o 4º erro; depois 30 s, dobrando, até 15 min', () => {
    expect([0, 1, 4].map(esperaMs)).toEqual([0, 0, 0]);
    expect(esperaMs(5)).toBe(30_000);
    expect(esperaMs(6)).toBe(60_000);
    expect(esperaMs(7)).toBe(120_000);
    expect(esperaMs(9)).toBe(480_000);
    expect(esperaMs(10)).toBe(900_000);
    expect(esperaMs(40)).toBe(900_000);
  });

  test('cada erro fica guardado e marca até quando esperar; acertar zera', () => {
    const armazenamento = memoria();
    expect(lerTentativas(armazenamento)).toEqual({ erros: 0, bloqueadoAte: 0 });
    for (let i = 0; i < 4; i++) registrarErro(1000, armazenamento);
    expect(lerTentativas(armazenamento)).toEqual({ erros: 4, bloqueadoAte: 0 });
    expect(registrarErro(1000, armazenamento)).toEqual({ erros: 5, bloqueadoAte: 31_000 });
    expect(lerTentativas(armazenamento)).toEqual({ erros: 5, bloqueadoAte: 31_000 });
    zerarTentativas(armazenamento);
    expect(lerTentativas(armazenamento)).toEqual({ erros: 0, bloqueadoAte: 0 });
  });

  test('registro estragado conta como nenhum erro', () => {
    expect(lerTentativas(memoria({ 'financy-pin-tentativas': '{oops' }))).toEqual({ erros: 0, bloqueadoAte: 0 });
    expect(lerTentativas(memoria({ 'financy-pin-tentativas': '{"erros":"x"}' }))).toEqual({ erros: 0, bloqueadoAte: 0 });
  });
});

describe('precisaBloquear', () => {
  test('volta a pedir o PIN depois de 1 minuto em segundo plano', () => {
    expect(precisaBloquear(undefined, 100_000)).toBe(false);
    expect(precisaBloquear(100_000, 159_999)).toBe(false);
    expect(precisaBloquear(100_000, 160_000)).toBe(true);
  });
});

describe('textoEspera', () => {
  test('arredonda para cima, em segundos e minutos', () => {
    expect(textoEspera(30_000)).toBe('30 s');
    expect(textoEspera(29_001)).toBe('30 s');
    expect(textoEspera(400)).toBe('1 s');
    expect(textoEspera(90_000)).toBe('1 min 30 s');
    expect(textoEspera(120_000)).toBe('2 min');
    expect(textoEspera(900_000)).toBe('15 min');
  });
});
