import { describe, expect, test } from 'vitest';
import {
  calcularOrcamento,
  centavosDoCiclo,
  classificarSemaforo,
  estouroParaProximoCiclo,
  metaEconomiaDoCiclo,
  resolverMetaEconomia,
  type EntradaOrcamento,
  type LancamentoOrcamento,
} from './orcamento';

// Cenário base: ciclo de 07/11 a 04/12/2026 (28 dias), salário R$ 3.000, aluguel fixo R$ 1.200.
// Disponível para gastar no ciclo: R$ 1.800,00 = 180000 centavos.
const CICLO = { inicio: '2026-11-07', fim: '2026-12-04' };

function receita(valorCentavos: number, data: string, extra: Partial<LancamentoOrcamento> = {}): LancamentoOrcamento {
  return { tipo: 'receita', valorCentavos, data, fixa: false, ...extra };
}

function despesa(valorCentavos: number, data: string, extra: Partial<LancamentoOrcamento> = {}): LancamentoOrcamento {
  return { tipo: 'despesa', valorCentavos, data, fixa: false, ...extra };
}

const BASE: LancamentoOrcamento[] = [receita(300000, '2026-11-07'), despesa(120000, '2026-11-10', { fixa: true })];

function entrada(parcial: Partial<EntradaOrcamento> = {}): EntradaOrcamento {
  return {
    hoje: '2026-11-07',
    ciclo: CICLO,
    inicioSemana: 1,
    lancamentos: BASE,
    receitaPrevistaExtraCentavos: 0,
    metaEconomia: { tipo: 'valor', centavos: 0 },
    aportesMetasProtegidasCentavos: 0,
    retiradasMetasProtegidasCentavos: 0,
    reservaSegurancaCentavos: 0,
    estouroCicloAnteriorCentavos: 0,
    ...parcial,
  };
}

describe('limite do dia', () => {
  test('primeiro dia do ciclo sem gastos: disponível dividido pelos 28 dias, arredondado para baixo', () => {
    const r = calcularOrcamento(entrada());
    expect(r.disponivelCentavos).toBe(180000);
    expect(r.ciclo.diasRestantes).toBe(28);
    expect(r.hoje.limiteCentavos).toBe(6428);
    expect(r.hoje.podeGastarCentavos).toBe(6428);
    expect(r.hoje.limiteIdealCentavos).toBe(6428);
    expect(r.hoje.semaforo).toBe('verde');
  });

  test('último dia do ciclo: o limite é todo o restante e não há "amanhã"', () => {
    const r = calcularOrcamento(entrada({ hoje: '2026-12-04', lancamentos: [...BASE, despesa(150000, '2026-11-20')] }));
    expect(r.ciclo.diasRestantes).toBe(1);
    expect(r.hoje.limiteCentavos).toBe(30000);
    expect(r.hoje.limiteAmanhaCentavos).toBeNull();
  });

  test('gastar menos hoje aumenta o limite de amanhã', () => {
    const lancamentos = [...BASE, despesa(2000, '2026-11-07')];
    const hoje = calcularOrcamento(entrada({ lancamentos }));
    const amanha = calcularOrcamento(entrada({ hoje: '2026-11-08', lancamentos }));
    expect(amanha.hoje.limiteCentavos).toBe(6592);
    expect(amanha.hoje.limiteCentavos).toBeGreaterThan(hoje.hoje.limiteCentavos);
    expect(hoje.hoje.limiteAmanhaCentavos).toBe(amanha.hoje.limiteCentavos);
  });

  test('gastar mais hoje diminui o limite de amanhã', () => {
    const lancamentos = [...BASE, despesa(10000, '2026-11-07')];
    const amanha = calcularOrcamento(entrada({ hoje: '2026-11-08', lancamentos }));
    expect(amanha.hoje.limiteCentavos).toBe(6296);
    expect(amanha.hoje.limiteCentavos).toBeLessThan(6428);
  });

  test('o limite de hoje não muda quando gasto hoje (calculado no início do dia)', () => {
    const r = calcularOrcamento(entrada({ lancamentos: [...BASE, despesa(3000, '2026-11-07')] }));
    expect(r.hoje.limiteCentavos).toBe(6428);
    expect(r.hoje.gastoCentavos).toBe(3000);
    expect(r.hoje.podeGastarCentavos).toBe(3428);
  });
});

describe('fixas versus variáveis', () => {
  test('conta fixa, recorrência e parcela a partir da 2ª não contam no gasto do dia', () => {
    const r = calcularOrcamento(
      entrada({
        lancamentos: [
          ...BASE,
          despesa(5000, '2026-11-07', { fixa: true }),
          despesa(3000, '2026-11-07', { recorrenciaId: 2 }),
          despesa(4000, '2026-11-07', { parcelaAtual: 2 }),
        ],
      }),
    );
    expect(r.hoje.gastoCentavos).toBe(0);
    expect(r.despesasFixasCentavos).toBe(132000);
  });

  test('a 1ª parcela conta como gasto variável no dia da compra', () => {
    const r = calcularOrcamento(entrada({ lancamentos: [...BASE, despesa(4000, '2026-11-07', { parcelaAtual: 1 })] }));
    expect(r.hoje.gastoCentavos).toBe(4000);
    expect(r.despesasFixasCentavos).toBe(120000);
  });

  test('transferências e lançamentos fora do ciclo são ignorados', () => {
    const r = calcularOrcamento(
      entrada({
        lancamentos: [
          ...BASE,
          { tipo: 'transferencia', valorCentavos: 50000, data: '2026-11-07', fixa: false },
          despesa(9999, '2026-12-05'),
          receita(9999, '2026-11-06'),
        ],
      }),
    );
    expect(r.disponivelCentavos).toBe(180000);
    expect(r.mes.gastoCentavos).toBe(0);
  });

  test('conta fixa paga com atraso continua no ciclo do vencimento', () => {
    const atrasada = despesa(20000, '2026-12-08', { fixa: true, vencimento: '2026-12-03' });
    const cicloDoVencimento = calcularOrcamento(entrada({ lancamentos: [...BASE, atrasada] }));
    expect(cicloDoVencimento.despesasFixasCentavos).toBe(140000);

    const cicloSeguinte = calcularOrcamento(
      entrada({ hoje: '2026-12-08', ciclo: { inicio: '2026-12-05', fim: '2027-01-06' }, lancamentos: [atrasada] }),
    );
    expect(cicloSeguinte.despesasFixasCentavos).toBe(0);
  });
});

describe('reservas', () => {
  test('meta de economia percentual sai das receitas do ciclo', () => {
    const r = calcularOrcamento(entrada({ metaEconomia: { tipo: 'percentual', percentual: 10 } }));
    expect(r.economiaCentavos).toBe(30000);
    expect(r.disponivelCentavos).toBe(150000);
  });

  test('reserva o maior valor entre a meta de economia e os aportes das metas protegidas', () => {
    const aportesMaiores = calcularOrcamento(
      entrada({ metaEconomia: { tipo: 'valor', centavos: 20000 }, aportesMetasProtegidasCentavos: 50000 }),
    );
    expect(aportesMaiores.economiaCentavos).toBe(50000);

    const metaMaior = calcularOrcamento(
      entrada({ metaEconomia: { tipo: 'valor', centavos: 60000 }, aportesMetasProtegidasCentavos: 50000 }),
    );
    expect(metaMaior.economiaCentavos).toBe(60000);
  });

  test('o que foi retirado de metas protegidas volta para o disponível, sem virar receita', () => {
    const r = calcularOrcamento(
      entrada({ metaEconomia: { tipo: 'percentual', percentual: 10 }, retiradasMetasProtegidasCentavos: 10000 }),
    );
    expect(r.receitasCentavos).toBe(300000);
    expect(r.economiaCentavos).toBe(30000);
    expect(r.disponivelCentavos).toBe(160000);
  });

  test('reserva de segurança, receita prevista extra e estouro do ciclo anterior entram no disponível', () => {
    const r = calcularOrcamento(
      entrada({ reservaSegurancaCentavos: 10000, receitaPrevistaExtraCentavos: 50000, estouroCicloAnteriorCentavos: 5000 }),
    );
    expect(r.receitasCentavos).toBe(350000);
    expect(r.disponivelCentavos).toBe(215000);
  });
});

describe('gasto acima do limite', () => {
  test('passar do limite do dia deixa o "pode gastar" negativo, vermelho, e reduz o limite de amanhã', () => {
    const r = calcularOrcamento(entrada({ lancamentos: [...BASE, despesa(10000, '2026-11-07')] }));
    expect(r.hoje.limiteCentavos).toBe(6428);
    expect(r.hoje.podeGastarCentavos).toBe(-3572);
    expect(r.hoje.semaforo).toBe('vermelho');
    expect(r.hoje.limiteAmanhaCentavos).toBe(6296);
  });

  test('restante do mês negativo: mostra o estouro, limite de amanhã zero e passa o estouro ao próximo ciclo', () => {
    const r = calcularOrcamento(entrada({ hoje: '2026-11-25', lancamentos: [...BASE, despesa(200000, '2026-11-20')] }));
    expect(r.mes.podeGastarCentavos).toBe(-20000);
    expect(r.mes.estouroCentavos).toBe(20000);
    expect(r.hoje.limiteAmanhaCentavos).toBe(0);
    expect(r.hoje.semaforo).toBe('vermelho');
    expect(estouroParaProximoCiclo(r)).toBe(20000);
  });

  test('sem estouro, nada passa para o próximo ciclo', () => {
    expect(estouroParaProximoCiclo(calcularOrcamento(entrada()))).toBe(0);
  });
});

describe('semana', () => {
  test('limite da semana: limite do dia × dias restantes da semana, menos o gasto de hoje', () => {
    const r = calcularOrcamento(
      entrada({ hoje: '2026-11-25', lancamentos: [...BASE, despesa(3000, '2026-11-23'), despesa(1000, '2026-11-25')] }),
    );
    expect(r.hoje.limiteCentavos).toBe(17700);
    expect(r.semana).toEqual({
      inicio: '2026-11-23',
      fim: '2026-11-29',
      diasRestantes: 5,
      gastoCentavos: 4000,
      podeGastarCentavos: 87500,
      limiteCentavos: 91500,
    });
  });

  test('a semana é cortada no fim do ciclo', () => {
    const r = calcularOrcamento(entrada({ hoje: '2026-12-03' }));
    expect(r.semana.fim).toBe('2026-12-04');
    expect(r.semana.diasRestantes).toBe(2);
    expect(r.semana.podeGastarCentavos).toBe(180000);
  });

  test('o gasto da semana não soma dias do ciclo anterior', () => {
    const r = calcularOrcamento(
      entrada({
        hoje: '2026-12-06',
        ciclo: { inicio: '2026-12-05', fim: '2027-01-06' },
        lancamentos: [receita(300000, '2026-12-05'), despesa(5000, '2026-12-01'), despesa(3000, '2026-12-05')],
      }),
    );
    expect(r.semana.inicio).toBe('2026-12-05');
    expect(r.semana.gastoCentavos).toBe(3000);
  });

  test('o início da semana é configurável', () => {
    const domingo = calcularOrcamento(entrada({ hoje: '2026-11-28', inicioSemana: 0 }));
    expect(domingo.semana).toMatchObject({ inicio: '2026-11-22', fim: '2026-11-28', diasRestantes: 1 });
    const segunda = calcularOrcamento(entrada({ hoje: '2026-11-28', inicioSemana: 1 }));
    expect(segunda.semana).toMatchObject({ inicio: '2026-11-23', fim: '2026-11-29', diasRestantes: 2 });
  });
});

describe('ciclos de tamanhos diferentes', () => {
  test.each([
    [{ inicio: '2026-02-01', fim: '2026-02-28' }, 28, 6428],
    [{ inicio: '2028-02-01', fim: '2028-02-29' }, 29, 6206],
    [{ inicio: '2026-04-01', fim: '2026-04-30' }, 30, 6000],
    [{ inicio: '2026-01-01', fim: '2026-01-31' }, 31, 5806],
  ])('ciclo %o tem %i dias e limite ideal %i', (ciclo, dias, ideal) => {
    const r = calcularOrcamento(
      entrada({
        hoje: ciclo.inicio,
        ciclo,
        lancamentos: [receita(300000, ciclo.inicio), despesa(120000, ciclo.inicio, { fixa: true })],
      }),
    );
    expect(r.ciclo.dias).toBe(dias);
    expect(r.hoje.limiteIdealCentavos).toBe(ideal);
  });
});

describe('classificarSemaforo', () => {
  test.each([
    [5100, 10000, 'verde'],
    [5000, 10000, 'amarelo'],
    [2000, 10000, 'amarelo'],
    [1900, 10000, 'laranja'],
    [0, 10000, 'laranja'],
    [-1, 10000, 'vermelho'],
    [0, 0, 'vermelho'],
    [100, -500, 'vermelho'],
  ])('pode gastar %i de um limite de %i → %s', (podeGastar, limite, cor) => {
    expect(classificarSemaforo(podeGastar, limite)).toBe(cor);
  });
});

describe('resolverMetaEconomia', () => {
  test('percentual arredonda para baixo', () => {
    expect(resolverMetaEconomia({ tipo: 'percentual', percentual: 10 }, 333333)).toBe(33333);
  });

  test('valor fixo é usado como está', () => {
    expect(resolverMetaEconomia({ tipo: 'valor', centavos: 50000 }, 300000)).toBe(50000);
  });
});

describe('metaEconomiaDoCiclo', () => {
  const valor = (centavos: number) => ({ tipo: 'valor' as const, centavos });
  const nov = { inicio: '2026-11-07', fim: '2026-12-04' };
  const dez = { inicio: '2026-12-05', fim: '2027-01-06' };
  const jan = { inicio: '2027-01-07', fim: '2027-02-04' };

  test('sem histórico, a meta atual vale para qualquer ciclo', () => {
    expect(metaEconomiaDoCiclo({ metaEconomia: valor(30000) }, nov)).toEqual(valor(30000));
  });

  test('cada valor vale a partir do ciclo em que foi definido; antes do primeiro, nenhuma meta', () => {
    const config = {
      metaEconomia: valor(50000),
      metaEconomiaHistorico: [
        { desde: '2026-12-10', meta: valor(30000) },
        { desde: '2027-01-10', meta: valor(50000) },
      ],
    };
    expect(metaEconomiaDoCiclo(config, nov)).toEqual(valor(0));
    expect(metaEconomiaDoCiclo(config, dez)).toEqual(valor(30000));
    expect(metaEconomiaDoCiclo(config, jan)).toEqual(valor(50000));
  });
});

describe('centavosDoCiclo', () => {
  const nov = { inicio: '2026-11-07', fim: '2026-12-04' };
  const dez = { inicio: '2026-12-05', fim: '2027-01-06' };
  const jan = { inicio: '2027-01-07', fim: '2027-02-04' };

  test('sem histórico, o valor atual vale para qualquer ciclo', () => {
    expect(centavosDoCiclo(undefined, 300000, nov)).toBe(300000);
    expect(centavosDoCiclo([], 300000, nov)).toBe(300000);
  });

  test('cada valor vale a partir do ciclo em que foi definido; antes do primeiro, zero', () => {
    const historico = [
      { desde: '2026-12-10', centavos: 300000 },
      { desde: '2027-01-10', centavos: 350000 },
    ];
    expect(centavosDoCiclo(historico, 350000, nov)).toBe(0);
    expect(centavosDoCiclo(historico, 350000, dez)).toBe(300000);
    expect(centavosDoCiclo(historico, 350000, jan)).toBe(350000);
  });
});

describe('validação', () => {
  test('hoje fora do ciclo gera erro', () => {
    expect(() => calcularOrcamento(entrada({ hoje: '2026-12-05' }))).toThrow('fora do ciclo');
  });
});
