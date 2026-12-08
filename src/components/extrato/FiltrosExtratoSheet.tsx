import type { Categoria, Conta, DataISO, FormaPagamento, TipoTransacao } from '../../db/tipos';
import { somarDias } from '../../lib/datas';
import { FILTROS_PADRAO, type FiltrosExtrato, type PeriodoExtrato } from '../../lib/extrato';
import { ROTULO_FORMA, ROTULO_PERIODO, ROTULO_TIPO } from '../../lib/rotulos';
import { BottomSheet } from '../ui/BottomSheet';
import { classeLinha, classeValorLinha, LinhaSelecao } from '../ui/LinhaSelecao';

interface Props {
  aberto: boolean;
  onFechar: () => void;
  filtros: FiltrosExtrato;
  onChange: (filtros: FiltrosExtrato) => void;
  categorias: Categoria[];
  contas: Conta[];
  tags: string[];
  hoje: DataISO;
}

/** Valor de `<select>` → campo opcional (string vazia = sem filtro). */
function opcional<T extends string>(valor: string): T | undefined {
  return valor === '' ? undefined : (valor as T);
}

export function FiltrosExtratoSheet({ aberto, onFechar, filtros, onChange, categorias, contas, tags, hoje }: Props) {
  const alterar = (parcial: Partial<FiltrosExtrato>) => onChange({ ...filtros, ...parcial });

  function alterarPeriodo(tipo: PeriodoExtrato['tipo']) {
    if (tipo === 'personalizado') {
      alterar({ periodo: { tipo, inicio: somarDias(hoje, -29), fim: hoje } });
    } else {
      alterar({ periodo: { tipo } });
    }
  }

  const periodo = filtros.periodo;

  return (
    <BottomSheet aberto={aberto} onFechar={onFechar} titulo="Filtros">
      <div className="grupo">
        <LinhaSelecao
          rotulo="Período"
          value={periodo.tipo}
          onChange={(e) => alterarPeriodo(e.target.value as PeriodoExtrato['tipo'])}
        >
          {Object.entries(ROTULO_PERIODO).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </LinhaSelecao>

        {periodo.tipo === 'personalizado' && (
          <>
            <label className={classeLinha}>
              <span className="text-corpo">De</span>
              <input
                type="date"
                value={periodo.inicio}
                max={periodo.fim}
                onChange={(e) => e.target.value && alterar({ periodo: { ...periodo, inicio: e.target.value } })}
                className={classeValorLinha}
              />
            </label>
            <label className={classeLinha}>
              <span className="text-corpo">Até</span>
              <input
                type="date"
                value={periodo.fim}
                min={periodo.inicio}
                onChange={(e) => e.target.value && alterar({ periodo: { ...periodo, fim: e.target.value } })}
                className={classeValorLinha}
              />
            </label>
          </>
        )}
      </div>

      <div className="grupo mt-5">
        <LinhaSelecao
          rotulo="Tipo"
          value={filtros.tipo ?? ''}
          onChange={(e) => alterar({ tipo: opcional<TipoTransacao>(e.target.value), categoriaId: undefined })}
        >
          <option value="">Todos</option>
          {Object.entries(ROTULO_TIPO).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </LinhaSelecao>

        {filtros.tipo !== 'transferencia' && (
          <LinhaSelecao
            rotulo="Categoria"
            value={filtros.categoriaId ?? ''}
            onChange={(e) => alterar({ categoriaId: e.target.value === '' ? undefined : Number(e.target.value) })}
          >
            <option value="">Todas</option>
            {categorias
              .filter((c) => !filtros.tipo || c.tipo === filtros.tipo)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
          </LinhaSelecao>
        )}

        {contas.length > 1 && (
          <LinhaSelecao
            rotulo="Conta"
            value={filtros.contaId ?? ''}
            onChange={(e) => alterar({ contaId: e.target.value === '' ? undefined : Number(e.target.value) })}
          >
            <option value="">Todas</option>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </LinhaSelecao>
        )}

        <LinhaSelecao
          rotulo="Forma de pagamento"
          value={filtros.formaPagamento ?? ''}
          onChange={(e) => alterar({ formaPagamento: opcional<FormaPagamento>(e.target.value) })}
        >
          <option value="">Todas</option>
          {Object.entries(ROTULO_FORMA).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </LinhaSelecao>

        {tags.length > 0 && (
          <LinhaSelecao rotulo="Tag" value={filtros.tag ?? ''} onChange={(e) => alterar({ tag: opcional<string>(e.target.value) })}>
            <option value="">Todas</option>
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </LinhaSelecao>
        )}

        <LinhaSelecao
          rotulo="Situação"
          value={filtros.situacao ?? ''}
          onChange={(e) => alterar({ situacao: opcional<'pago' | 'pendente'>(e.target.value) })}
        >
          <option value="">Todas</option>
          <option value="pago">Pago / recebido</option>
          <option value="pendente">Pendente</option>
        </LinhaSelecao>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChange({ ...FILTROS_PADRAO, busca: filtros.busca })}
          className="min-h-[54px] rounded-full bg-superficie text-corpo font-semibold active:opacity-60"
        >
          Limpar filtros
        </button>
        <button
          type="button"
          onClick={onFechar}
          className="min-h-[54px] rounded-full bg-marca text-corpo font-semibold text-sobre-marca active:opacity-80"
        >
          Pronto
        </button>
      </div>
    </BottomSheet>
  );
}
