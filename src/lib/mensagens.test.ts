import { describe, expect, test } from 'vitest';
import { mensagemPodeGastarHoje, mensagemPosLancamento } from './mensagens';
import { calcularOrcamento, type LancamentoOrcamento } from './orcamento';

test('com saldo do dia, mostra quanto ainda pode gastar', () => {
  expect(mensagemPodeGastarHoje(7573)).toBe('Ainda pode gastar hoje: R$ 75,73');
});

test('zero ainda é "pode gastar"', () => {
  expect(mensagemPodeGastarHoje(0)).toBe('Ainda pode gastar hoje: R$ 0,00');
});

test('estourado, diz quanto passou do limite (sem sinal negativo)', () => {
  expect(mensagemPodeGastarHoje(-1250)).toBe('Passou do limite de hoje em R$ 12,50');
});

describe('mensagemPosLancamento', () => {
  const lancar = (lancamentos: LancamentoOrcamento[]) =>
    mensagemPosLancamento(
      calcularOrcamento({
        hoje: '2026-12-01',
        ciclo: { inicio: '2026-12-01', fim: '2026-12-30' },
        inicioSemana: 1,
        lancamentos,
        receitaPrevistaExtraCentavos: 0,
        metaEconomia: { tipo: 'valor', centavos: 0 },
        aportesMetasProtegidasCentavos: 0,
        retiradasMetasProtegidasCentavos: 0,
        reservaSegurancaCentavos: 0,
        estouroCicloAnteriorCentavos: 0,
      }),
    );
  const base = { fixa: false } as const;

  test('sem renda no ciclo não há limite: só confirma que salvou', () => {
    expect(lancar([{ ...base, tipo: 'despesa', valorCentavos: 1250, data: '2026-12-01' }])).toBe('Lançamento salvo');
  });

  test('com renda, diz quanto ainda pode gastar hoje', () => {
    // 30.000 em 30 dias = 1.000 por dia; gastou 250.
    expect(
      lancar([
        { ...base, tipo: 'receita', valorCentavos: 30000, data: '2026-12-01' },
        { ...base, tipo: 'despesa', valorCentavos: 250, data: '2026-12-01' },
      ]),
    ).toBe('Ainda pode gastar hoje: R$ 7,50');
  });
});
