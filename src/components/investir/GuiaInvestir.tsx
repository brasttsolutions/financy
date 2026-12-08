const PASSOS: { titulo: string; texto: string }[] = [
  {
    titulo: 'Controle os gastos',
    texto: 'Saiba para onde vai o dinheiro e gaste menos do que ganha. Sem sobra todo mês, não há o que investir.',
  },
  {
    titulo: 'Monte a reserva de emergência',
    texto:
      'Seis meses de gastos essenciais em algo seguro e que dá para sacar no mesmo dia: Tesouro Selic, ou CDB com liquidez diária de banco coberto pelo FGC (garantia de até R$ 250 mil por CPF em cada instituição).',
  },
  {
    titulo: 'Só então, risco — e pouco',
    texto:
      'Com a reserva pronta, ações, fundos imobiliários, dólar ou bitcoin podem entrar com uma parte pequena do que você guarda, pensando em anos. Nunca com dinheiro que vai fazer falta logo.',
  },
];

/** Ordem sugerida, igual para todo mundo e sem internet. */
export function GuiaInvestir() {
  return (
    <section aria-labelledby="titulo-guia" className="flex flex-col gap-2">
      <h2 id="titulo-guia" className="ml-1 text-titulo font-semibold">
        Por onde começar
      </h2>
      <ol className="grupo [--grupo-recuo:56px]">
        {PASSOS.map((p, i) => (
          <li key={p.titulo} className="flex gap-3 px-4 py-3">
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-preenchimento text-subtitulo font-semibold tabular-nums"
            >
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-corpo font-medium">{p.titulo}</span>
              <span className="mt-0.5 block text-subtitulo text-texto-suave">{p.texto}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
