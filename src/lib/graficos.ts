// Escalas e rótulos de eixo para os gráficos (valores em centavos). Funções puras.

export interface Escala {
  min: number;
  max: number;
  ticks: number[];
}

/** Faixa mínima quando tudo é zero: R$ 10. */
const FAIXA_VAZIA = 1000;

/**
 * Escala com passos redondos (1, 2, 2,5 ou 5 × 10ⁿ, sempre em reais inteiros) que cobre de `min` a `max`
 * com cerca de `alvo` intervalos. Tudo zero vira 0..R$ 10; um valor constante ganha uma faixa em volta.
 */
export function escalaBonita(min: number, max: number, alvo = 4): Escala {
  let baixo = Math.min(min, max);
  let alto = Math.max(min, max);
  if (baixo === alto) {
    if (baixo === 0) alto = FAIXA_VAZIA;
    else {
      const folga = Math.max(Math.abs(baixo) * 0.1, 100);
      baixo -= folga;
      alto += folga;
    }
  }
  const bruto = (alto - baixo) / alvo;
  const magnitude = 10 ** Math.floor(Math.log10(bruto));
  const normal = bruto / magnitude;
  // 2,5 só quando o passo continua em reais inteiros (R$ 25 ou mais).
  const fator = normal <= 1 ? 1 : normal <= 2 ? 2 : normal <= 2.5 && magnitude >= 1000 ? 2.5 : normal <= 5 ? 5 : 10;
  const passo = Math.max(fator * magnitude, 100);
  const inicio = Math.floor(baixo / passo) * passo;
  const fim = Math.ceil(alto / passo) * passo;
  const ticks: number[] = [];
  for (let v = inicio; v <= fim + passo / 2; v += passo) ticks.push(Math.round(v) || 0);
  return { min: ticks[0] ?? inicio, max: ticks[ticks.length - 1] ?? fim, ticks };
}

const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** "R$ 0", "R$ 1.500", "−R$ 500"; com o eixo chegando a R$ 10 mil, tudo em "mil" ("R$ 2,5 mil"). */
export function rotulosDoEixo(ticks: number[]): string[] {
  const emMil = ticks.some((t) => Math.abs(t) >= 1_000_000);
  return ticks.map((t) => {
    const reais = Math.abs(t) / 100;
    const sinal = t < 0 ? '−' : '';
    if (t === 0) return 'R$ 0';
    return emMil ? `${sinal}R$ ${decimal.format(reais / 1000)} mil` : `${sinal}R$ ${inteiro.format(reais)}`;
  });
}
