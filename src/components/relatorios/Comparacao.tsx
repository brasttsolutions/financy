import { formatarBRL } from '../../lib/dinheiro';
import type { Comparacao as DadosComparacao } from '../../lib/relatorios';

interface Props {
  comparacao: DadosComparacao | undefined;
}

function fraseTotal(c: DadosComparacao): string {
  const inicio = c.parcial ? 'Até agora, você gastou' : 'No total, você gastou';
  if (c.variacaoTotal === undefined) return `${inicio} ${formatarBRL(c.totalAtualCentavos)}`;
  if (c.variacaoTotal === 0) return `${inicio} o mesmo que no ciclo anterior`;
  return `${inicio} ${Math.abs(c.variacaoTotal)}% ${c.variacaoTotal > 0 ? 'a mais' : 'a menos'}`;
}

function Linha({ texto, antes, agora, nota }: { texto: string; antes: number; agora: number; nota?: string }) {
  return (
    <div className="px-4 py-3">
      <p className="text-corpo">{texto}</p>
      <p className="text-nota text-texto-suave">
        <span aria-label={`${formatarBRL(antes)} no ciclo anterior, ${formatarBRL(agora)} neste`} className="tabular-nums">
          {formatarBRL(antes)} → {formatarBRL(agora)}
        </span>
        {nota && ` · ${nota}`}
      </p>
    </div>
  );
}

/** Despesas contra o ciclo anterior: o total e até três categorias que mudaram de forma visível. */
export function Comparacao({ comparacao: c }: Props) {
  const nota = c?.parcial ? (c.dias === 1 ? 'no primeiro dia de cada ciclo' : `nos primeiros ${c.dias} dias de cada ciclo`) : undefined;
  return (
    <section aria-labelledby="titulo-comparacao" className="flex flex-col gap-2">
      <h2 id="titulo-comparacao" className="ml-1 text-titulo font-semibold">
        Comparado ao ciclo anterior
      </h2>
      {!c ? (
        <p className="rounded-2xl bg-superficie px-4 py-3.5 text-subtitulo text-texto-suave">
          Ainda não há um ciclo anterior completo para comparar.
        </p>
      ) : (
        <div className="grupo">
          <Linha texto={fraseTotal(c)} antes={c.totalAnteriorCentavos} agora={c.totalAtualCentavos} nota={nota} />
          {c.destaques.map((d) => (
            <Linha key={d.nome} texto={d.texto} antes={d.anteriorCentavos} agora={d.atualCentavos} />
          ))}
        </div>
      )}
    </section>
  );
}
