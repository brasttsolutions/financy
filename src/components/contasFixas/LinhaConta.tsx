import type { Categoria, Transacao } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';
import type { ContaAVencer } from '../../lib/inicio';
import { tituloTransacao } from '../extrato/ItemTransacao';
import { IconeCategoria } from '../IconeCategoria';

interface Props {
  item: ContaAVencer;
  categoria?: Categoria;
  /** "Vence em 6 dias · 10/12", "Pago em 05/12"… */
  texto: string;
  onAbrir: (t: Transacao) => void;
}

/** Uma conta a pagar ou receber. Atrasada em vermelho; vence hoje ou no prazo sem multa em laranja. Toque abre as ações. */
export function LinhaConta({ item, categoria, texto, onAbrir }: Props) {
  const t = item.transacao;
  const titulo = tituloTransacao(t, categoria);
  const parcela = t.parcelaAtual && t.totalParcelas ? `${t.parcelaAtual}/${t.totalParcelas}` : undefined;
  const receita = t.tipo === 'receita';
  const corTexto = t.pago
    ? 'text-texto-suave'
    : item.atrasada
      ? 'font-medium text-perigo-texto'
      : !receita && item.dias <= 0
        ? 'font-medium text-aviso-texto'
        : 'text-texto-suave';
  const rotulo = [titulo, parcela ? `parcela ${parcela}` : undefined, formatarBRL(t.valorCentavos), texto].filter(Boolean).join(', ');

  return (
    <button
      type="button"
      onClick={() => onAbrir(t)}
      aria-label={rotulo}
      className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2 text-left active:bg-preenchimento"
    >
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-preenchimento">
        <IconeCategoria icone={categoria?.icone} tamanho={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-corpo">
          {titulo}
          {parcela && <span className="text-texto-suave"> · {parcela}</span>}
        </span>
        <span className={`block truncate text-nota ${corTexto}`}>{texto}</span>
      </span>
      <span
        className={`shrink-0 text-corpo whitespace-nowrap tabular-nums ${receita ? 'text-sucesso-texto' : ''} ${t.pago ? 'opacity-60' : ''}`}
      >
        {receita ? `+${formatarBRL(t.valorCentavos)}` : formatarBRL(t.valorCentavos)}
      </span>
    </button>
  );
}
