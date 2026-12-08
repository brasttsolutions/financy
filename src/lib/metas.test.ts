import { describe, expect, test } from 'vitest';
import type { Meta, MovimentoMeta } from '../db/tipos';
import { formatarBRL } from './dinheiro';
import { ciclosAtePrazo, efeitoDasMetas, guardadoEm, movimentosNoPeriodo, planoDoCiclo, resumoMeta } from './metas';

// Ciclo de 05/12/2026 (5º dia útil, sábado conta) a 06/01/2027.
const CICLO = { inicio: '2026-12-05', fim: '2027-01-06' };
const CICLO_ANTERIOR = { inicio: '2026-11-07', fim: '2026-12-04' };

function meta(parcial: Partial<Meta> = {}): Meta {
  return {
    id: 1,
    nome: 'Viagem',
    valorAlvoCentavos: 600000,
    valorGuardadoCentavos: 0,
    cor: '#4A6B57',
    protegida: true,
    arquivada: false,
    criadaEm: '2026-12-05',
    movimentos: [],
    ...parcial,
  };
}

const mov = (data: string, valorCentavos: number): MovimentoMeta => ({ data, valorCentavos, criadoEm: 0 });

/** Meta com movimentos: o total guardado é a soma deles mais o "já guardado". */
function comMovimentos(movimentos: MovimentoMeta[], parcial: Partial<Meta> = {}): Meta {
  const jaGuardado = parcial.valorGuardadoCentavos ?? 0;
  return meta({ ...parcial, movimentos, valorGuardadoCentavos: jaGuardado + movimentos.reduce((s, m) => s + m.valorCentavos, 0) });
}

describe('guardadoEm', () => {
  test('desconta os movimentos feitos a partir da data', () => {
    const m = comMovimentos([mov('2026-11-20', 60000), mov('2026-12-10', 20000)]);
    expect(guardadoEm(m, '2026-12-05')).toBe(60000);
    expect(guardadoEm(m, '2026-12-10')).toBe(60000);
    expect(guardadoEm(m, '2026-12-11')).toBe(80000);
    expect(guardadoEm(m, '2026-11-01')).toBe(0);
  });

  test('nunca fica negativo (correção do "já guardado" para baixo)', () => {
    const m = meta({ valorGuardadoCentavos: 0, movimentos: [mov('2026-12-10', 50000)] });
    expect(guardadoEm(m, '2026-12-05')).toBe(0);
  });
});

describe('ciclosAtePrazo', () => {
  test('conta o ciclo atual e os meses seguintes até o prazo', () => {
    expect(ciclosAtePrazo(CICLO, '2027-11-30')).toBe(12);
    expect(ciclosAtePrazo(CICLO, '2027-01-07')).toBe(2);
  });

  test('prazo dentro do ciclo atual = só este ciclo', () => {
    expect(ciclosAtePrazo(CICLO, '2026-12-05')).toBe(1);
    expect(ciclosAtePrazo(CICLO, '2027-01-05')).toBe(1);
  });

  test('prazo antes do ciclo = 0', () => {
    expect(ciclosAtePrazo(CICLO, '2026-12-04')).toBe(0);
  });

  test('dia 31 é cortado no fim do mês (fevereiro com e sem 29)', () => {
    expect(ciclosAtePrazo({ inicio: '2027-01-01', fim: '2027-01-30' }, '2027-02-28')).toBe(3);
    expect(ciclosAtePrazo({ inicio: '2028-01-01', fim: '2028-01-30' }, '2028-02-28')).toBe(2);
    expect(ciclosAtePrazo({ inicio: '2028-01-01', fim: '2028-01-30' }, '2028-02-29')).toBe(3);
  });
});

describe('planoDoCiclo', () => {
  test('com prazo: o que falta dividido pelos ciclos, arredondado para cima', () => {
    expect(planoDoCiclo(meta({ prazo: '2027-11-30' }), CICLO)).toBe(50000);
    expect(planoDoCiclo(meta({ valorAlvoCentavos: 100000, prazo: '2027-11-30' }), CICLO)).toBe(8334);
  });

  test('guardar durante o ciclo não muda o plano do próprio ciclo', () => {
    const m = comMovimentos([mov('2026-12-10', 20000)], { prazo: '2027-11-30' });
    expect(planoDoCiclo(m, CICLO)).toBe(50000);
  });

  test('o que já estava guardado no início do ciclo reduz o plano', () => {
    expect(planoDoCiclo(meta({ prazo: '2027-11-30', valorGuardadoCentavos: 60000 }), CICLO)).toBe(45000);
    const m = comMovimentos([mov('2026-11-20', 60000)], { prazo: '2027-11-30', criadaEm: '2026-11-01' });
    expect(planoDoCiclo(m, CICLO)).toBe(45000);
  });

  test('prazo dentro do ciclo atual: tudo o que falta neste ciclo', () => {
    expect(planoDoCiclo(meta({ valorAlvoCentavos: 90000, prazo: '2026-12-31' }), CICLO)).toBe(90000);
  });

  test('sem prazo: o valor por mês escolhido, sem passar do que falta', () => {
    expect(planoDoCiclo(meta({ aporteMensalCentavos: 30000 }), CICLO)).toBe(30000);
    expect(planoDoCiclo(meta({ valorAlvoCentavos: 100000, valorGuardadoCentavos: 90000, aporteMensalCentavos: 30000 }), CICLO)).toBe(10000);
    expect(planoDoCiclo(meta(), CICLO)).toBe(0);
  });

  test('zero quando alcançada, com prazo vencido, arquivada ou antes de existir', () => {
    expect(planoDoCiclo(meta({ valorGuardadoCentavos: 600000, prazo: '2027-11-30' }), CICLO)).toBe(0);
    expect(planoDoCiclo(meta({ prazo: '2026-11-30' }), CICLO)).toBe(0);
    expect(planoDoCiclo(meta({ prazo: '2027-11-30', arquivada: true }), CICLO)).toBe(0);
    expect(planoDoCiclo(meta({ prazo: '2027-11-30' }), CICLO_ANTERIOR)).toBe(0);
  });

  test('criada no meio do ciclo já reserva neste ciclo', () => {
    expect(planoDoCiclo(meta({ prazo: '2027-11-30', criadaEm: '2026-12-20' }), CICLO)).toBe(50000);
  });
});

describe('movimentosNoPeriodo', () => {
  test('separa o que entrou e o que saiu dentro do período', () => {
    const m = comMovimentos([mov('2026-12-04', 99900), mov('2026-12-10', 20000), mov('2026-12-15', -5000), mov('2027-01-07', 10000)]);
    expect(movimentosNoPeriodo(m, CICLO)).toEqual({ aportesCentavos: 20000, retiradasCentavos: 5000 });
  });
});

describe('efeitoDasMetas', () => {
  const prazo = '2027-11-30';

  test('reserva o maior entre o plano e o que foi guardado no ciclo', () => {
    expect(efeitoDasMetas([meta({ prazo })], CICLO)).toEqual({ reservaCentavos: 50000, retiradasCentavos: 0 });
    expect(efeitoDasMetas([comMovimentos([mov('2026-12-10', 20000)], { prazo })], CICLO).reservaCentavos).toBe(50000);
    expect(efeitoDasMetas([comMovimentos([mov('2026-12-10', 70000)], { prazo })], CICLO).reservaCentavos).toBe(70000);
  });

  test('o que foi retirado no ciclo volta para o disponível', () => {
    const m = comMovimentos([mov('2026-12-10', 70000), mov('2026-12-12', -10000)], { prazo });
    expect(efeitoDasMetas([m], CICLO)).toEqual({ reservaCentavos: 70000, retiradasCentavos: 10000 });
  });

  test('soma as protegidas e ignora as não protegidas e as arquivadas', () => {
    const metas = [
      meta({ id: 1, prazo }),
      meta({ id: 2, aporteMensalCentavos: 30000 }),
      meta({ id: 3, aporteMensalCentavos: 99900, protegida: false }),
      comMovimentos([mov('2026-12-10', -5000)], { id: 4, aporteMensalCentavos: 88800, protegida: false, valorGuardadoCentavos: 10000 }),
      meta({ id: 5, aporteMensalCentavos: 77700, arquivada: true }),
    ];
    expect(efeitoDasMetas(metas, CICLO)).toEqual({ reservaCentavos: 80000, retiradasCentavos: 0 });
  });
});

describe('resumoMeta', () => {
  test('com prazo: quanto guardar por mês e quanto já entrou neste ciclo', () => {
    const m = comMovimentos([mov('2026-12-10', 20000)], { prazo: '2027-11-30' });
    expect(resumoMeta(m, CICLO)).toEqual({
      fracao: 20000 / 600000,
      faltaCentavos: 580000,
      planoCentavos: 50000,
      guardadoNoCicloCentavos: 20000,
      situacao: 'comPrazo',
      texto: `Guarde ${formatarBRL(50000)} por mês até 30/11/2027`,
    });
  });

  test('sem prazo, com valor por mês', () => {
    expect(resumoMeta(meta({ aporteMensalCentavos: 30000 }), CICLO)).toMatchObject({
      situacao: 'mensal',
      texto: `Guarde ${formatarBRL(30000)} por mês`,
    });
  });

  test('sem prazo nem valor por mês', () => {
    expect(resumoMeta(meta(), CICLO)).toMatchObject({ situacao: 'livre', texto: 'Sem prazo nem valor por mês', planoCentavos: 0 });
  });

  test('alcançada vem antes de prazo vencido; barra não passa de 100%', () => {
    expect(resumoMeta(meta({ valorGuardadoCentavos: 700000, prazo: '2026-11-30' }), CICLO)).toMatchObject({
      situacao: 'alcancada',
      texto: 'Meta alcançada',
      fracao: 1,
      faltaCentavos: 0,
    });
  });

  test('prazo vencido mostra quanto falta', () => {
    expect(resumoMeta(meta({ valorGuardadoCentavos: 500000, prazo: '2026-11-30' }), CICLO)).toMatchObject({
      situacao: 'prazoPassou',
      texto: `O prazo passou · faltam ${formatarBRL(100000)}`,
    });
  });
});
