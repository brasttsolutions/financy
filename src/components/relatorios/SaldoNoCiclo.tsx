import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { DataISO } from '../../db/tipos';
import type { Periodo } from '../../lib/ciclo';
import { diaSemanaCurto, formatarDataBR } from '../../lib/datas';
import { formatarBRL } from '../../lib/dinheiro';
import { escalaBonita, rotulosDoEixo } from '../../lib/graficos';
import type { PontoSaldo } from '../../lib/relatorios';
import { LeituraGrafico } from './LeituraGrafico';

interface Props {
  /** Um ponto por dia, do início do ciclo até hoje (ou o fim do ciclo). */
  pontos: PontoSaldo[];
  ciclo: Periodo & { dias: number };
  hoje: DataISO;
}

const diaMes = (data: DataISO) => formatarDataBR(data).slice(0, 5);

function rotuloDoPonto(data: DataISO, hoje: DataISO): string {
  if (data === hoje) return 'Hoje';
  const semana = diaSemanaCurto(data);
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${diaMes(data)}`;
}

/** Dinheiro nas contas dia a dia no ciclo: linha de 2 px, área clara, ponto no dia lido. */
export function SaldoNoCiclo({ pontos, ciclo, hoje }: Props) {
  const ultimo = pontos.length - 1;
  const [indice, setIndice] = useState<number | null>(null);
  const [tabela, setTabela] = useState(false);
  const i = indice === null ? ultimo : Math.min(indice, ultimo);
  const lido = pontos[i];
  if (!lido) return null;

  const valores = pontos.map((p) => p.saldoCentavos);
  const escala = escalaBonita(Math.min(...valores), Math.max(...valores));
  const rotulos = rotulosDoEixo(escala.ticks);
  const faixa = escala.max - escala.min;
  // Posições em % do gráfico: x pelo dia dentro do ciclo inteiro (o ciclo em andamento ocupa só a parte já vivida).
  const x = (k: number) => (ciclo.dias > 1 ? (k / (ciclo.dias - 1)) * 100 : 0);
  const y = (v: number) => (faixa > 0 ? ((v - escala.min) / faixa) * 100 : 0);
  const linha = pontos.map((p, k) => `${k === 0 ? 'M' : 'L'}${x(k)},${100 - y(p.saldoCentavos)}`).join(' ');
  const area = `${linha} L${x(ultimo)},100 L${x(0)},100 Z`;

  const escolher = (k: number) => setIndice(Math.max(0, Math.min(ultimo, k)));
  function peloPonteiro(e: PointerEvent<HTMLDivElement>) {
    const caixa = e.currentTarget.getBoundingClientRect();
    escolher(Math.round(((e.clientX - caixa.left) / caixa.width) * (ciclo.dias - 1)));
  }
  function pelasSetas(e: KeyboardEvent<HTMLDivElement>) {
    const destino = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: ultimo }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    escolher(destino);
  }
  // Tabela: só os dias em que o saldo mudou, além do primeiro e do último.
  const linhasTabela = pontos.filter((p, k) => k === 0 || k === ultimo || p.saldoCentavos !== pontos[k - 1]?.saldoCentavos);

  return (
    <section aria-labelledby="titulo-saldo-ciclo" className="flex flex-col gap-2">
      <div className="ml-1 flex items-baseline justify-between gap-3">
        <h2 id="titulo-saldo-ciclo" className="text-titulo font-semibold">
          Saldo no ciclo
        </h2>
        <button
          type="button"
          onClick={() => setTabela(!tabela)}
          className="-my-2 flex min-h-11 items-center px-1 text-subtitulo text-marca active:opacity-60"
        >
          {tabela ? 'Ver gráfico' : 'Ver tabela'}
        </button>
      </div>
      <div className="rounded-2xl bg-superficie px-4 pt-3.5 pb-3">
        {tabela ? (
          <table className="w-full text-nota tabular-nums">
            <caption className="sr-only">Saldo nas contas por dia</caption>
            <thead>
              <tr className="text-texto-suave">
                <th scope="col" className="pb-1.5 text-left font-medium">
                  Dia
                </th>
                <th scope="col" className="pb-1.5 text-right font-medium">
                  Saldo
                </th>
              </tr>
            </thead>
            <tbody>
              {linhasTabela.map((p) => (
                <tr key={p.data} className="border-t border-separador">
                  <th scope="row" className="py-2 text-left font-normal">
                    {rotuloDoPonto(p.data, hoje)}
                  </th>
                  <td className={`py-2 text-right ${p.saldoCentavos < 0 ? 'text-perigo-texto' : ''}`}>{formatarBRL(p.saldoCentavos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <>
            <LeituraGrafico
              titulo={rotuloDoPonto(lido.data, hoje)}
              itens={[{ nome: 'nas contas', valor: formatarBRL(lido.saldoCentavos), negativo: lido.saldoCentavos < 0 }]}
            />
            <div className="mt-3 flex gap-2">
              <div className="relative h-32 flex-1">
                {escala.ticks.map((t) => (
                  <span
                    key={t}
                    aria-hidden="true"
                    className="absolute inset-x-0 border-t border-separador"
                    style={{ bottom: `${y(t)}%` }}
                  />
                ))}
                <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
                  <path d={area} fill="var(--color-marca)" fillOpacity={0.1} />
                  <path
                    d={linha}
                    fill="none"
                    stroke="var(--color-marca)"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                {indice !== null && (
                  <span aria-hidden="true" className="absolute inset-y-0 w-px bg-texto-suave/50" style={{ left: `${x(i)}%` }} />
                )}
                <span
                  aria-hidden="true"
                  className="absolute size-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-marca ring-2 ring-superficie"
                  style={{ left: `${x(i)}%`, bottom: `${y(lido.saldoCentavos)}%` }}
                />
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Dia no gráfico do saldo"
                  aria-valuemin={1}
                  aria-valuemax={pontos.length}
                  aria-valuenow={i + 1}
                  aria-valuetext={`${rotuloDoPonto(lido.data, hoje)}: ${formatarBRL(lido.saldoCentavos)} nas contas`}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    peloPonteiro(e);
                  }}
                  onPointerMove={peloPonteiro}
                  onKeyDown={pelasSetas}
                  className="absolute -inset-y-1 inset-x-0 touch-pan-y rounded-md outline-offset-2 focus-visible:outline-2 focus-visible:outline-marca"
                />
              </div>
              <div aria-hidden="true" className="relative h-32 w-12 shrink-0">
                {escala.ticks.map((t, k) => (
                  <span
                    key={t}
                    className="absolute left-0 translate-y-1/2 text-mini leading-none whitespace-nowrap text-texto-suave tabular-nums"
                    style={{ bottom: `${y(t)}%` }}
                  >
                    {rotulos[k]}
                  </span>
                ))}
              </div>
            </div>
            <div aria-hidden="true" className="mt-1.5 mr-14 flex justify-between text-mini leading-none text-texto-suave tabular-nums">
              <span>{diaMes(ciclo.inicio)}</span>
              <span>{diaMes(ciclo.fim)}</span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
