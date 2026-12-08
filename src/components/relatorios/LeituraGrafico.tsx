export interface ItemLeitura {
  nome: string;
  valor: string;
  /** Cor da série (quadradinho ao lado do valor); sem cor = série única. */
  cor?: string;
  negativo?: boolean;
}

interface Props {
  titulo: string;
  itens: ItemLeitura[];
  nota?: string;
}

/**
 * Leitura fixa no topo do cartão do gráfico (no iPhone o dedo cobriria um balão flutuante): o valor
 * vem primeiro e forte, o nome da série depois. Com duas séries, faz também o papel de legenda.
 */
export function LeituraGrafico({ titulo, itens, nota }: Props) {
  return (
    <div className="min-h-[60px]">
      <p className="text-nota text-texto-suave">{titulo}</p>
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
        {itens.map((i) => (
          <span key={i.nome} className="flex items-baseline gap-1.5">
            {i.cor && <span aria-hidden="true" className="size-2.5 shrink-0 self-center rounded-[3px]" style={{ background: i.cor }} />}
            <span className={`text-corpo font-semibold whitespace-nowrap tabular-nums ${i.negativo ? 'text-perigo-texto' : ''}`}>{i.valor}</span>
            <span className="text-nota text-texto-suave">{i.nome}</span>
          </span>
        ))}
      </div>
      {nota && <p className="text-nota text-texto-suave tabular-nums">{nota}</p>}
    </div>
  );
}
