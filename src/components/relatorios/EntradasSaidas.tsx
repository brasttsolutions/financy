import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatarBRL } from '../../lib/dinheiro';
import { escalaBonita, rotulosDoEixo } from '../../lib/graficos';
import { mesDoCiclo, rotuloCiclo, type ResumoCiclo } from '../../lib/relatorios';
import { LeituraGrafico } from './LeituraGrafico';

interface Props {
  /** Do mais antigo ao ciclo escolhido no filtro (o último). */
  ciclos: ResumoCiclo[];
}

const COR_ENTRADAS = 'var(--color-serie-entradas)';
const COR_SAIDAS = 'var(--color-serie-saidas)';

function textoSaldo(c: ResumoCiclo): string {
  const saldo = c.receitasCentavos - c.despesasCentavos;
  return saldo >= 0 ? `Sobrou ${formatarBRL(saldo)}` : `Faltou ${formatarBRL(-saldo)}`;
}

function rotuloTabela(c: ResumoCiclo): string {
  return `${c.rotulo}/${String(mesDoCiclo(c.periodo).ano).slice(2)}`;
}

/** Barra de uma série: ponta de 4 px arredondada, base reta; zero não desenha nada. */
function Barra({ fracao, cor }: { fracao: number; cor: string }) {
  return (
    <span
      className="block w-full max-w-3.5 rounded-t-[4px]"
      style={{ height: fracao > 0 ? `max(2px, ${fracao * 100}%)` : 0, background: cor }}
    />
  );
}

/** Entradas × saídas dos últimos ciclos: colunas agrupadas, leitura no topo e tabela equivalente. */
export function EntradasSaidas({ ciclos }: Props) {
  const ultimo = ciclos.length - 1;
  const [indice, setIndice] = useState(ultimo);
  const [tabela, setTabela] = useState(false);
  const escolhido = ciclos[Math.min(indice, ultimo)];
  if (!escolhido) return null;

  const maior = Math.max(0, ...ciclos.flatMap((c) => [c.receitasCentavos, c.despesasCentavos]));
  const escala = escalaBonita(0, maior);
  const rotulos = rotulosDoEixo(escala.ticks);
  const fracao = (v: number) => (escala.max > 0 ? v / escala.max : 0);
  const colunas = { gridTemplateColumns: `repeat(${ciclos.length}, minmax(0, 1fr))` };

  const escolher = (i: number) => setIndice(Math.max(0, Math.min(ultimo, i)));
  function peloPonteiro(e: PointerEvent<HTMLDivElement>) {
    const caixa = e.currentTarget.getBoundingClientRect();
    escolher(Math.floor(((e.clientX - caixa.left) / caixa.width) * ciclos.length));
  }
  function pelasSetas(e: KeyboardEvent<HTMLDivElement>) {
    const destino = { ArrowLeft: indice - 1, ArrowRight: indice + 1, Home: 0, End: ultimo }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    escolher(destino);
  }
  const valores = `entradas ${formatarBRL(escolhido.receitasCentavos)}, saídas ${formatarBRL(escolhido.despesasCentavos)}`;

  return (
    <section aria-labelledby="titulo-entradas-saidas" className="flex flex-col gap-2">
      <div className="ml-1 flex items-baseline justify-between gap-3">
        <h2 id="titulo-entradas-saidas" className="text-titulo font-semibold">
          Entradas e saídas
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
            <caption className="sr-only">Entradas e saídas por ciclo</caption>
            <thead>
              <tr className="text-texto-suave">
                <th scope="col" className="pb-1.5 text-left font-medium">
                  Ciclo
                </th>
                <th scope="col" className="pb-1.5 text-right font-medium">
                  Entradas
                </th>
                <th scope="col" className="pb-1.5 text-right font-medium">
                  Saídas
                </th>
                <th scope="col" className="pb-1.5 text-right font-medium">
                  Saldo
                </th>
              </tr>
            </thead>
            <tbody>
              {[...ciclos].reverse().map((c) => {
                const saldo = c.receitasCentavos - c.despesasCentavos;
                return (
                  <tr key={c.periodo.inicio} className="border-t border-separador">
                    <th scope="row" className="py-2 text-left font-normal">
                      {rotuloTabela(c)}
                    </th>
                    <td className="py-2 text-right">{formatarBRL(c.receitasCentavos)}</td>
                    <td className="py-2 text-right">{formatarBRL(c.despesasCentavos)}</td>
                    <td className={`py-2 text-right ${saldo < 0 ? 'text-perigo-texto' : ''}`}>{formatarBRL(saldo)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <>
            <LeituraGrafico
              titulo={rotuloCiclo(escolhido.periodo)}
              itens={[
                { nome: 'Entradas', valor: formatarBRL(escolhido.receitasCentavos), cor: COR_ENTRADAS },
                { nome: 'Saídas', valor: formatarBRL(escolhido.despesasCentavos), cor: COR_SAIDAS },
              ]}
              nota={textoSaldo(escolhido)}
            />
            <div className="mt-3 flex gap-2">
              <div className="relative h-36 flex-1">
                {escala.ticks.map((t) => (
                  <span
                    key={t}
                    aria-hidden="true"
                    className="absolute inset-x-0 border-t border-separador"
                    style={{ bottom: `${fracao(t) * 100}%` }}
                  />
                ))}
                <div aria-hidden="true" className="absolute inset-0 grid" style={colunas}>
                  {ciclos.map((c, i) => (
                    <div key={c.periodo.inicio} className="relative flex h-full items-end justify-center gap-0.5 px-[3px]">
                      {i === indice && <span className="absolute -inset-y-1 inset-x-px rounded-md bg-preenchimento" />}
                      <span className="relative flex h-full w-full items-end justify-end">
                        <Barra fracao={fracao(c.receitasCentavos)} cor={COR_ENTRADAS} />
                      </span>
                      <span className="relative flex h-full w-full items-end justify-start">
                        <Barra fracao={fracao(c.despesasCentavos)} cor={COR_SAIDAS} />
                      </span>
                    </div>
                  ))}
                </div>
                {/* Toque, arrasto ou setas escolhem o ciclo lido no topo. */}
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Ciclo no gráfico de entradas e saídas"
                  aria-valuemin={1}
                  aria-valuemax={ciclos.length}
                  aria-valuenow={indice + 1}
                  aria-valuetext={`${rotuloCiclo(escolhido.periodo)}: ${valores}`}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    peloPonteiro(e);
                  }}
                  onPointerMove={peloPonteiro}
                  onKeyDown={pelasSetas}
                  className="absolute -inset-y-1 inset-x-0 touch-pan-y rounded-md outline-offset-2 focus-visible:outline-2 focus-visible:outline-marca"
                />
              </div>
              <div aria-hidden="true" className="relative h-36 w-12 shrink-0">
                {escala.ticks.map((t, i) => (
                  <span
                    key={t}
                    className="absolute left-0 translate-y-1/2 text-mini leading-none whitespace-nowrap text-texto-suave tabular-nums"
                    style={{ bottom: `${fracao(t) * 100}%` }}
                  >
                    {rotulos[i]}
                  </span>
                ))}
              </div>
            </div>
            <div aria-hidden="true" className="mt-1.5 mr-14 grid text-center text-mini leading-none" style={colunas}>
              {ciclos.map((c, i) => (
                <span key={c.periodo.inicio} className={i === ultimo ? 'font-semibold text-texto' : 'text-texto-suave'}>
                  {c.rotulo}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
