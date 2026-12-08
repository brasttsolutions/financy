import type { Centavos } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';
import type { Divisao503020 as Divisao } from '../../lib/orcamentoCategorias';
import { Progresso } from '../ui/Progresso';

interface Props {
  divisao: Divisao;
  fimCiclo: string;
}

interface Parte {
  rotulo: string;
  valorCentavos: Centavos;
  percentual: number;
  /** Parte da renda que a regra pede (teto para gastos, piso para guardar). */
  alvoPercentual: number;
  guardar?: boolean;
}

function LinhaParte({ parte, rendaCentavos }: { parte: Parte; rendaCentavos: Centavos }) {
  const alvoCentavos = Math.floor((rendaCentavos * parte.alvoPercentual) / 100);
  const foraDaRegra = parte.guardar ? parte.percentual < parte.alvoPercentual : parte.valorCentavos > alvoCentavos;
  const regra = parte.guardar ? `pelo menos ${parte.alvoPercentual}%` : `até ${parte.alvoPercentual}%`;
  const situacao = foraDaRegra ? (parte.guardar ? `abaixo de ${parte.alvoPercentual}%` : `acima de ${parte.alvoPercentual}%`) : regra;
  const valor = formatarBRL(parte.valorCentavos);
  return (
    <div className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-corpo">{parte.rotulo}</span>
        <span className="text-corpo whitespace-nowrap tabular-nums">
          {valor} · {parte.percentual}%
        </span>
      </div>
      <Progresso
        variante={parte.guardar ? 'meta' : 'gasto'}
        gastoCentavos={parte.valorCentavos}
        limiteCentavos={alvoCentavos}
        rotulo={`${parte.rotulo}: ${valor}, ${parte.percentual}% da renda, ${situacao}`}
        className="mt-2"
      />
      <p className={`mt-1.5 text-nota ${foraDaRegra ? 'text-aviso-texto' : 'text-texto-suave'}`}>{situacao}</p>
    </div>
  );
}

/** Visão 50/30/20 do ciclo: essenciais, desejos e o que fica guardado, em % da renda. */
export function Divisao503020({ divisao: d, fimCiclo }: Props) {
  const intro = (
    <p className="px-1 text-subtitulo text-texto-suave">
      Uma regra simples para dividir a renda: até 50% no essencial, até 30% em desejos e pelo menos 20% guardado.
    </p>
  );
  if (d.rendaCentavos <= 0) {
    return (
      <div className="flex flex-col gap-4">
        {intro}
        <p className="rounded-2xl bg-superficie px-4 py-3.5 text-subtitulo text-texto-suave">Lance a renda do ciclo para ver a divisão.</p>
      </div>
    );
  }

  const partes: Parte[] = [
    { rotulo: 'Essenciais', valorCentavos: d.essenciaisCentavos, percentual: d.percentuais.essenciais, alvoPercentual: 50 },
    { rotulo: 'Desejos', valorCentavos: d.desejosCentavos, percentual: d.percentuais.desejos, alvoPercentual: 30 },
    { rotulo: 'Guardar', valorCentavos: d.guardarCentavos, percentual: d.percentuais.guardar, alvoPercentual: 20, guardar: true },
  ];

  return (
    <div className="flex flex-col gap-4">
      {intro}
      <section aria-label="Renda do ciclo" className="rounded-2xl bg-superficie px-4 pt-3.5 pb-4">
        <p className="text-nota text-texto-suave">Renda do ciclo · {fimCiclo}</p>
        <p className="mt-0.5 text-titulo font-semibold tabular-nums">{formatarBRL(d.rendaCentavos)}</p>
      </section>
      <div className="grupo">
        {partes.map((p) => (
          <LinhaParte key={p.rotulo} parte={p} rendaCentavos={d.rendaCentavos} />
        ))}
        <div className="flex min-h-12 items-baseline justify-between gap-3 px-4 py-3">
          <span className="text-corpo">Ainda livre</span>
          <span className={`text-corpo whitespace-nowrap tabular-nums ${d.livreCentavos < 0 ? 'text-perigo-texto' : ''}`}>
            {formatarBRL(d.livreCentavos)} · {d.percentuais.livre}%
          </span>
        </div>
      </div>
      <p className="px-1 text-nota text-texto-suave">
        Conta o que já foi lançado no ciclo, pago ou a pagar. Para mudar o que é essencial, toque na categoria na aba Categorias.
        Guardar é a meta de economia ou o que as metas protegidas pedem.
      </p>
    </div>
  );
}
