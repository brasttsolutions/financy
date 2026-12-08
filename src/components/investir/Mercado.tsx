import { RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DataISO, IdIndicador, Indicador } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';
import { textoMesReferencia, textoQuando, textoTaxa, textoVariacao } from '../../lib/investir';

/** `semConexao`: o aparelho está sem internet; `falhou`: tentou e alguma fonte não respondeu. */
export type EstadoBusca = 'ocioso' | 'buscando' | 'falhou' | 'semConexao';

interface Props {
  indicadores: Indicador[];
  estado: EstadoBusca;
  agoraMs: number;
  hoje: DataISO;
  onAtualizar: () => void;
}

interface LinhaProps {
  nome: string;
  detalhe: string;
  valor: string;
  extra?: ReactNode;
}

function Linha({ nome, detalhe, valor, extra }: LinhaProps) {
  return (
    <li className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block text-corpo">{nome}</span>
        <span className="block text-nota text-texto-suave">{detalhe}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-corpo tabular-nums">{valor}</span>
        {extra}
      </span>
    </li>
  );
}

function Variacao({ centesimos }: { centesimos: number | undefined }) {
  if (centesimos === undefined) return null;
  const Icone = centesimos < 0 ? TrendingDown : TrendingUp;
  return (
    <span className="flex items-center justify-end gap-1 text-nota text-texto-suave tabular-nums">
      <Icone size={14} strokeWidth={2} aria-hidden="true" />
      {textoVariacao(centesimos)} em 24 h
    </span>
  );
}

function textoEstado(estado: EstadoBusca, maisAntigo: number | undefined, agoraMs: number): string {
  if (estado === 'buscando') return 'Atualizando…';
  const quando = maisAntigo === undefined ? undefined : textoQuando(maisAntigo, agoraMs);
  if (estado === 'semConexao') return quando ? `Sem conexão · valores de ${quando}` : 'Sem conexão. Os valores aparecem quando o celular estiver on-line.';
  if (estado === 'falhou') return quando ? `Não foi possível atualizar · valores de ${quando}` : 'Não foi possível buscar os valores agora.';
  return quando ? `Atualizado ${quando}` : '';
}

/** Taxas do dia (Banco Central) e cotações (dólar e bitcoin), com o último valor guardado. */
export function Mercado({ indicadores, estado, agoraMs, hoje, onAtualizar }: Props) {
  const de = (id: IdIndicador) => indicadores.find((i) => i.id === id);
  const taxa = (id: IdIndicador, sufixo: string) => {
    const i = de(id);
    return i ? `${textoTaxa(i.valor)}${sufixo}` : '—';
  };
  const preco = (id: IdIndicador) => {
    const i = de(id);
    return i ? formatarBRL(i.valor) : '—';
  };
  const ipca = de('ipca');
  const maisAntigo = indicadores.length > 0 ? Math.min(...indicadores.map((i) => i.buscadoEm)) : undefined;

  return (
    <>
      <section aria-labelledby="titulo-taxas" className="flex flex-col gap-2">
        <h2 id="titulo-taxas" className="ml-1 text-titulo font-semibold">
          Taxas do dia
        </h2>
        <ul className="grupo">
          <Linha nome="Selic" detalhe="Taxa básica de juros (meta do Copom)" valor={taxa('selic', ' ao ano')} />
          <Linha nome="CDI" detalhe="Referência da renda fixa" valor={taxa('cdi', ' ao ano')} />
          <Linha
            nome="IPCA"
            detalhe={ipca ? `Inflação em 12 meses, até ${textoMesReferencia(ipca.referencia, hoje)}` : 'Inflação em 12 meses'}
            valor={taxa('ipca', '')}
          />
        </ul>
      </section>

      <section aria-labelledby="titulo-cotacoes" className="flex flex-col gap-2">
        <h2 id="titulo-cotacoes" className="ml-1 text-titulo font-semibold">
          Cotações
        </h2>
        <ul className="grupo">
          <Linha nome="Dólar" detalhe="Compra, em reais" valor={preco('dolar')} extra={<Variacao centesimos={de('dolar')?.variacao24h} />} />
          <Linha nome="Bitcoin" detalhe="Em reais" valor={preco('bitcoin')} extra={<Variacao centesimos={de('bitcoin')?.variacao24h} />} />
        </ul>
        <p className="px-1 text-nota text-texto-suave">
          Dólar e bitcoin mudam de preço o tempo todo. O bitcoin já perdeu mais da metade do valor em poucos meses. Não use o dinheiro da
          reserva nem o das contas a pagar.
        </p>

        <div className="mt-2 flex flex-col gap-1 px-1">
          <div className="flex min-h-11 items-center justify-between gap-3">
            <p aria-live="polite" className="text-nota text-texto-suave tabular-nums">
              {textoEstado(estado, maisAntigo, agoraMs)}
            </p>
            <button
              type="button"
              onClick={onAtualizar}
              disabled={estado === 'buscando'}
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2 text-subtitulo font-medium text-marca active:opacity-60 disabled:opacity-40"
            >
              <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />
              Atualizar
            </button>
          </div>
          <p className="text-nota text-texto-suave">
            Para isso, o app só consulta Banco Central, AwesomeAPI e CoinGecko. Nenhum dado seu sai do celular.
          </p>
        </div>
      </section>
    </>
  );
}
