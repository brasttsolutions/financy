import type { Centavos, Conta } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';

interface Props {
  contas: Conta[];
  porConta: Map<number, Centavos>;
  totalCentavos: Centavos;
}

function Linha({ rotulo, centavos, destaque }: { rotulo: string; centavos: Centavos; destaque?: boolean }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3 px-4">
      <span className={`truncate text-corpo ${destaque ? 'font-semibold' : ''}`}>{rotulo}</span>
      <span
        className={`text-corpo whitespace-nowrap tabular-nums ${destaque ? 'font-semibold' : ''} ${centavos < 0 ? 'text-perigo-texto' : ''}`}
      >
        {formatarBRL(centavos)}
      </span>
    </div>
  );
}

/** Dinheiro que existe nas contas agora (o que já foi pago ou recebido). Com várias contas, mostra cada uma e o total. */
export function SaldoContas({ contas, porConta, totalCentavos }: Props) {
  if (contas.length <= 1) {
    return (
      <section aria-label="Saldo nas contas" className="grupo">
        <Linha rotulo="Saldo nas contas" centavos={totalCentavos} />
      </section>
    );
  }
  return (
    <section aria-labelledby="titulo-saldo" className="flex flex-col gap-2">
      <h2 id="titulo-saldo" className="ml-1 text-titulo font-semibold">
        Contas
      </h2>
      <div className="grupo">
        {contas.map((c) => (
          <Linha key={c.id} rotulo={c.nome} centavos={porConta.get(c.id) ?? 0} />
        ))}
        <Linha rotulo="Total" centavos={totalCentavos} destaque />
      </div>
    </section>
  );
}
