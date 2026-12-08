import type { Centavos, DataISO } from '../db/tipos';
import { criarData, partesData, somarMeses, ultimoDiaDoMes } from './datas';
import { formatarBRL } from './dinheiro';

// Compra parcelada (carnê, boleto parcelado, Pix parcelado). Funções puras.

/** Opções da linha "Parcelas" no lançamento. */
export const OPCOES_PARCELAS = [...Array.from({ length: 23 }, (_, i) => i + 2), 30, 36, 48];
export const MAX_PARCELAS = 48;

/** Valor de cada parcela: divisão para baixo; os centavos que sobram vão na 1ª. A soma é sempre o total. */
export function dividirEmParcelas(totalCentavos: Centavos, n: number): Centavos[] {
  const base = Math.floor(totalCentavos / n);
  const resto = totalCentavos - base * n;
  return Array.from({ length: n }, (_, i) => (i === 0 ? base + resto : base));
}

/** Uma data por mês, no mesmo dia da 1ª (cortado no último dia dos meses mais curtos). */
export function datasDasParcelas(primeira: DataISO, n: number): DataISO[] {
  const { ano, mes, dia } = partesData(primeira);
  return Array.from({ length: n }, (_, i) => {
    const m = somarMeses(ano, mes, i);
    return criarData(m.ano, m.mes, Math.min(dia, ultimoDiaDoMes(m.ano, m.mes)));
  });
}

/** "10× de R$ 100,00" ou "1ª de R$ 333,34 + 2× de R$ 333,33". */
export function textoParcelas(totalCentavos: Centavos, n: number): string {
  const [primeira = 0, demais = 0] = dividirEmParcelas(totalCentavos, n);
  if (primeira === demais) return `${n}× de ${formatarBRL(demais)}`;
  return `1ª de ${formatarBRL(primeira)} + ${n - 1}× de ${formatarBRL(demais)}`;
}
