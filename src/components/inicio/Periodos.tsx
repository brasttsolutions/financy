import type { Centavos, DataISO } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';
import { rotuloFimCiclo, rotuloFimSemana } from '../../lib/inicio';
import type { ResultadoOrcamento } from '../../lib/orcamento';
import { Progresso } from '../ui/Progresso';

interface Coluna {
  titulo: string;
  podeGastarCentavos: Centavos;
  gastoCentavos: Centavos;
  limiteCentavos: Centavos;
  /** "nesta semana" / "no ciclo", para o texto do VoiceOver. */
  quando: string;
}

function Periodo({ titulo, podeGastarCentavos, gastoCentavos, limiteCentavos, quando }: Coluna) {
  return (
    <div className="min-w-0 px-4 pt-3.5 pb-4">
      <p className="truncate text-nota text-texto-suave">{titulo}</p>
      <p
        className={`mt-0.5 text-titulo font-semibold whitespace-nowrap tabular-nums ${podeGastarCentavos < 0 ? 'text-perigo-texto' : ''}`}
      >
        {formatarBRL(podeGastarCentavos)}
      </p>
      <Progresso
        className="mt-2.5"
        gastoCentavos={gastoCentavos}
        limiteCentavos={limiteCentavos}
        rotulo={`Gastou ${formatarBRL(gastoCentavos)} de ${formatarBRL(limiteCentavos)} ${quando}`}
      />
    </div>
  );
}

/** Quanto ainda dá para gastar na semana e no ciclo, cada um com a barra gasto/limite. */
export function Periodos({ orcamento: r, hoje }: { orcamento: ResultadoOrcamento; hoje: DataISO }) {
  return (
    <section aria-label="Semana e ciclo" className="grid grid-cols-2 rounded-2xl bg-superficie">
      <div className="border-r border-separador">
        <Periodo
          titulo={`Semana · ${rotuloFimSemana(r.semana.fim, hoje)}`}
          podeGastarCentavos={r.semana.podeGastarCentavos}
          gastoCentavos={r.semana.gastoCentavos}
          limiteCentavos={r.semana.limiteCentavos}
          quando="nesta semana"
        />
      </div>
      <Periodo
        titulo={`Ciclo · ${rotuloFimCiclo(r.ciclo.fim, hoje)}`}
        podeGastarCentavos={r.mes.podeGastarCentavos}
        gastoCentavos={r.mes.gastoCentavos}
        limiteCentavos={r.mes.limiteCentavos}
        quando="no ciclo"
      />
    </section>
  );
}
