import { formatarBRL } from '../../lib/dinheiro';
import type { TotaisPeriodo } from '../../lib/relatorios';

interface Props {
  totais: TotaisPeriodo;
  /** % inteiro; `undefined` sem receitas. */
  taxa: number | undefined;
}

/** O número da tela: quanto da renda do ciclo não foi gasto. */
export function TaxaEconomia({ totais, taxa }: Props) {
  const valor = taxa === undefined ? '—' : `${taxa < 0 ? '−' : ''}${Math.abs(taxa)}%`;
  return (
    <section aria-labelledby="titulo-taxa" className="px-1">
      <h2 id="titulo-taxa" className="text-subtitulo font-medium text-texto-suave">
        Taxa de economia
      </h2>
      {/* Algarismos proporcionais: número grande e sozinho. */}
      <p className="mt-1 text-destaque font-semibold">{valor}</p>
      <p className="mt-1 text-subtitulo text-texto-suave">
        Entrou <span className="tabular-nums">{formatarBRL(totais.receitasCentavos)}</span> · saiu{' '}
        <span className="tabular-nums">{formatarBRL(totais.despesasCentavos)}</span>
      </p>
      {taxa === undefined && <p className="mt-1 text-subtitulo text-texto-suave">Sem receitas neste ciclo.</p>}
      {taxa !== undefined && taxa < 0 && <p className="mt-1 text-subtitulo font-medium text-perigo-texto">Saiu mais do que entrou.</p>}
    </section>
  );
}
