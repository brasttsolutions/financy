import type { Centavos, DataISO } from '../../db/tipos';
import { diaSemanaCurto } from '../../lib/datas';
import { formatarBRL } from '../../lib/dinheiro';
import type { GastoDoDia } from '../../lib/inicio';

interface Props {
  gastos: GastoDoDia[];
  /** Limite diário ideal (disponível do ciclo ÷ dias do ciclo); ≤ 0 = sem linha. */
  idealCentavos: Centavos;
  hoje: DataISO;
}

/** Barras dos gastos variáveis de cada dia, com a linha tracejada do limite ideal. Feito com divs (sem biblioteca de gráficos). */
export function UltimosDias({ gastos, idealCentavos, hoje }: Props) {
  const temLinha = idealCentavos > 0;
  const maior = Math.max(...gastos.map((g) => g.gastoCentavos), temLinha ? idealCentavos : 0);
  // Folga de 15% no topo para a linha ideal não encostar na borda.
  const topo = maior * 1.15;
  const altura = (centavos: Centavos) => (topo > 0 ? (centavos / topo) * 100 : 0);
  const rotuloDia = (data: DataISO) => (data === hoje ? 'hoje' : diaSemanaCurto(data));
  const descricao =
    `Gastos dos últimos 7 dias: ${gastos.map((g) => `${rotuloDia(g.data)} ${formatarBRL(g.gastoCentavos)}`).join(', ')}.` +
    (temLinha ? ` Limite ideal: ${formatarBRL(idealCentavos)} por dia.` : '');

  return (
    <section aria-labelledby="titulo-7dias" className="flex flex-col gap-2">
      <h2 id="titulo-7dias" className="ml-1 text-titulo font-semibold">
        Últimos 7 dias
      </h2>
      <div className="rounded-2xl bg-superficie px-4 pt-4 pb-3">
        {maior === 0 ? (
          <p className="py-2 text-subtitulo text-texto-suave">Sem gastos nos últimos 7 dias.</p>
        ) : (
          <>
            <div role="img" aria-label={descricao} className="relative h-24">
              {temLinha && (
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 border-t border-dashed border-texto-suave/60"
                  style={{ bottom: `${altura(idealCentavos)}%` }}
                />
              )}
              <div className="absolute inset-0 grid grid-cols-7 grid-rows-1 gap-2">
                {gastos.map((g) => (
                  <div key={g.data} className="flex h-full items-end justify-center">
                    <div
                      className={`w-full max-w-7 rounded-t-[4px] ${
                        temLinha && g.gastoCentavos > idealCentavos ? 'bg-aviso' : 'bg-marca'
                      }`}
                      style={{ height: g.gastoCentavos > 0 ? `max(2px, ${altura(g.gastoCentavos)}%)` : 0 }}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div aria-hidden="true" className="mt-1.5 grid grid-cols-7 gap-2 text-center text-mini">
              {gastos.map((g) => (
                <span key={g.data} className={g.data === hoje ? 'font-semibold text-texto' : 'text-texto-suave'}>
                  {rotuloDia(g.data)}
                </span>
              ))}
            </div>
          </>
        )}
        {temLinha && (
          <p className="mt-2.5 text-nota text-texto-suave">Linha tracejada: ideal de {formatarBRL(idealCentavos)} por dia</p>
        )}
      </div>
    </section>
  );
}
