import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronDown, ChevronUp, Circle, CircleCheck, Ellipsis } from 'lucide-react';
import { Fragment, useEffect, useId, useMemo, useRef, useState, type SubmitEvent } from 'react';
import { db } from '../../db/db';
import type { Categoria, FormaPagamento, TipoTransacao, Transacao } from '../../db/tipos';
import { normalizarTags, validarLancamento, type DadosLancamento } from '../../db/transacoes';
import { useCategorias, useContas, useDiaAtual } from '../../hooks/useDados';
import { somarDias } from '../../lib/datas';
import { contasPrevistasParecidas } from '../../lib/contasFixas';
import { formatarBRL } from '../../lib/dinheiro';
import { ordenarCategoriasPorUso } from '../../lib/extrato';
import { diaMes } from '../../lib/inicio';
import { dataDeCompetencia } from '../../lib/orcamento';
import { OPCOES_PARCELAS, textoParcelas } from '../../lib/parcelamento';
import { ROTULO_FORMA } from '../../lib/rotulos';
import { tituloTransacao } from '../extrato/ItemTransacao';
import { IconeCategoria } from '../IconeCategoria';
import { CampoValor } from '../ui/CampoValor';
import { Interruptor } from '../ui/Interruptor';
import { classeLinha, classeValorLinha, LinhaSelecao } from '../ui/LinhaSelecao';
import { Segmentado } from '../ui/Segmentado';

interface Props {
  titulo: string;
  inicial: DadosLancamento;
  onSalvar: (dados: DadosLancamento) => Promise<void>;
  onCancelar: () => void;
  onExcluir?: () => void;
  /** Foca o valor ao abrir (o "+" já abriu o teclado num campo auxiliar). */
  focarValor?: boolean;
  /** Lançamento novo: permite parcelar e oferece "é este previsto?". */
  novo?: boolean;
}

const TIPOS: { valor: TipoTransacao; rotulo: string }[] = [
  { valor: 'despesa', rotulo: 'Despesa' },
  { valor: 'receita', rotulo: 'Receita' },
  { valor: 'transferencia', rotulo: 'Transferência' },
];

const FORMAS = Object.entries(ROTULO_FORMA) as [FormaPagamento, string][];

/** Quantas categorias aparecem antes do botão "Mais" (as mais usadas nos últimos 90 dias). */
const CATEGORIAS_VISIVEIS = 7;

/** Campos de texto: o cursor já mostra o foco, sem anel em volta (como no iOS). */
const classeTextoLinha = `${classeValorLinha} placeholder:text-texto-suave/60 focus-visible:outline-none`;

/** Nome com ponto de quebra depois da barra ("Alimentação/" + "Mercado"); `<wbr>` não entra no nome acessível. */
function NomeQuebravel({ nome }: { nome: string }) {
  return nome.split('/').map((parte, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <>
          /<wbr />
        </>
      )}
      {parte}
    </Fragment>
  ));
}

export function FormularioLancamento({ titulo, inicial, onSalvar, onCancelar, onExcluir, focarValor, novo }: Props) {
  const idForm = useId();
  const hoje = useDiaAtual();
  const [dados, setDados] = useState<DadosLancamento>(inicial);
  const [tagsTexto, setTagsTexto] = useState(inicial.tags.join(', '));
  // Ao editar algo que já tem tags ou observação, as opções extras começam abertas.
  const [maisOpcoes, setMaisOpcoes] = useState(inicial.tags.length > 0 || Boolean(inicial.observacao));
  const [todasCategorias, setTodasCategorias] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const valorRef = useRef<HTMLInputElement>(null);

  const contas = useContas();
  const categorias = useCategorias(dados.tipo === 'receita' ? 'receita' : 'despesa');
  const recentes = useLiveQuery(
    () => db.transacoes.where('data').between(somarDias(hoje, -89), hoje, true, true).toArray(),
    [hoje],
  );
  // Previstos ainda pendentes (gerados pelas contas fixas), para não lançar em dobro.
  const pendentesPrevistos = useLiveQuery(
    () => (novo ? db.transacoes.where('recorrenciaId').above(0).filter((t) => !t.pago).toArray() : []),
    [novo],
  );
  const categoriasOrdenadas = useMemo(
    () => (categorias && recentes ? ordenarCategoriasPorUso(categorias, recentes, hoje) : []),
    [categorias, recentes, hoje],
  );

  useEffect(() => {
    if (focarValor) valorRef.current?.focus();
  }, [focarValor]);

  // Conta padrão: a primeira; destino padrão da transferência: a segunda.
  const contaId = dados.contaId ?? contas?.[0]?.id;
  const contaDestinoId = dados.contaDestinoId ?? contas?.find((c) => c.id !== contaId)?.id;

  const previstas: Transacao[] =
    dados.tipo === 'transferencia'
      ? []
      : contasPrevistasParecidas(pendentesPrevistos ?? [], { tipo: dados.tipo, categoriaId: dados.categoriaId, data: dados.data });
  const previstaEscolhida = previstas.find((t) => t.id === dados.contaPrevistaId);
  const podeParcelar = novo === true && dados.tipo === 'despesa' && !previstaEscolhida;
  const parcelas = podeParcelar ? (dados.parcelas ?? 1) : 1;

  const alterar = (parcial: Partial<DadosLancamento>) => {
    setErros([]);
    setDados((atual) => ({ ...atual, ...parcial }));
  };

  async function salvar(e?: SubmitEvent<HTMLFormElement>) {
    e?.preventDefault();
    if (salvando) return;
    const final: DadosLancamento = {
      ...dados,
      contaId,
      contaDestinoId,
      tags: normalizarTags(tagsTexto),
      parcelas: parcelas > 1 ? parcelas : undefined,
      contaPrevistaId: previstaEscolhida?.id,
    };
    const problemas = validarLancamento(final);
    if (problemas.length > 0) {
      setErros(problemas);
      return;
    }
    setSalvando(true);
    try {
      await onSalvar(final);
    } catch (erro) {
      setErros([erro instanceof Error ? erro.message : 'Não foi possível salvar.']);
      setSalvando(false);
    }
  }

  const ehTransferencia = dados.tipo === 'transferencia';
  const poucasContas = contas !== undefined && contas.length < 2;

  // Mostra as 7 mais usadas + "Mais"; se a escolhida estiver fora delas (ao editar), mostra todas.
  const indiceEscolhida = categoriasOrdenadas.findIndex((c) => c.id === dados.categoriaId);
  const cabemTodas = categoriasOrdenadas.length <= CATEGORIAS_VISIVEIS + 1;
  const mostrarTodas = cabemTodas || todasCategorias || indiceEscolhida >= CATEGORIAS_VISIVEIS;
  const categoriasNaTela: Categoria[] = mostrarTodas ? categoriasOrdenadas : categoriasOrdenadas.slice(0, CATEGORIAS_VISIVEIS);

  const opcoesContas = contas?.map((c) => (
    <option key={c.id} value={c.id}>
      {c.nome}
    </option>
  ));

  return (
    <div className="min-h-dvh pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <header className="sticky top-0 z-10 bg-vidro pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto grid h-11 max-w-lg grid-cols-[1fr_auto_1fr] items-center px-2">
          <button
            type="button"
            onClick={onCancelar}
            className="min-h-11 justify-self-start rounded-full px-3 text-corpo text-marca active:opacity-60"
          >
            Cancelar
          </button>
          <h1 className="text-corpo font-semibold">{titulo}</h1>
          <button
            type="submit"
            form={idForm}
            disabled={salvando}
            className="min-h-11 justify-self-end rounded-full px-3 text-corpo font-semibold text-marca active:opacity-60 disabled:opacity-40"
          >
            Salvar
          </button>
        </div>
      </header>

      <form
        id={idForm}
        onSubmit={(e) => void salvar(e)}
        noValidate
        className="mx-auto max-w-lg px-5 pt-2 pb-[calc(2rem+env(safe-area-inset-bottom))]"
      >
        <Segmentado
          rotulo="Tipo de lançamento"
          ocultarRotulo
          nome="tipo-lancamento"
          opcoes={TIPOS}
          valor={dados.tipo}
          onChange={(tipo) => {
            setTodasCategorias(false);
            alterar({ tipo, categoriaId: undefined });
          }}
        />

        <CampoValor
          id="valor-lancamento"
          rotulo="Valor"
          valorCentavos={dados.valorCentavos}
          onChange={(valorCentavos) => alterar({ valorCentavos })}
          inputRef={valorRef}
          className="mt-8"
        />

        <div className="mt-2 mb-7 min-h-5 text-center">
          {erros.length > 0 && (
            <p role="alert" className="text-subtitulo font-medium text-perigo-texto">
              {erros.join(' ')}
            </p>
          )}
        </div>

        {!ehTransferencia && (
          <section aria-label="Categoria" className="grid grid-cols-4 gap-x-2 gap-y-4">
            {categoriasNaTela.map((c) => {
              const escolhida = dados.categoriaId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={escolhida}
                  onClick={() => alterar({ categoriaId: c.id })}
                  className="group flex min-w-0 flex-col items-center gap-1.5 rounded-xl"
                >
                  <span
                    className={`flex size-14 items-center justify-center rounded-full transition-colors group-active:opacity-60 ${
                      escolhida ? 'bg-marca text-sobre-marca' : 'bg-superficie text-texto'
                    }`}
                  >
                    <IconeCategoria icone={c.icone} tamanho={24} />
                  </span>
                  <span
                    className={`line-clamp-2 w-full text-center text-legenda ${escolhida ? 'font-semibold text-texto' : 'text-texto-suave'}`}
                  >
                    <NomeQuebravel nome={c.nome} />
                  </span>
                </button>
              );
            })}
            {!cabemTodas && indiceEscolhida < CATEGORIAS_VISIVEIS && (
              <button
                type="button"
                aria-expanded={todasCategorias}
                aria-label={todasCategorias ? 'Menos categorias' : 'Mais categorias'}
                onClick={() => setTodasCategorias((v) => !v)}
                className="group flex min-w-0 flex-col items-center gap-1.5 rounded-xl"
              >
                <span className="flex size-14 items-center justify-center rounded-full bg-preenchimento text-texto-suave group-active:opacity-60">
                  {todasCategorias ? (
                    <ChevronUp size={24} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Ellipsis size={24} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </span>
                <span className="text-legenda text-texto-suave">{todasCategorias ? 'Menos' : 'Mais'}</span>
              </button>
            )}
          </section>
        )}

        {previstas.length > 0 && (
          // Divisória depois do ícone: 16 + 24 + 12 px.
          <section aria-label="Contas previstas" className="grupo mt-6 [--grupo-recuo:52px]">
            {previstas.map((p) => {
              const escolhida = p.id === previstaEscolhida?.id;
              const nome = tituloTransacao(p, categorias?.find((c) => c.id === p.categoriaId));
              const receita = p.tipo === 'receita';
              const quando = diaMes(dataDeCompetencia(p));
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={escolhida}
                  aria-label={`${receita ? 'Recebimento' : 'Pagamento'} previsto: ${nome}, ${quando}, ${formatarBRL(p.valorCentavos)}`}
                  onClick={() =>
                    alterar(
                      escolhida
                        ? { contaPrevistaId: undefined }
                        : { contaPrevistaId: p.id, valorCentavos: dados.valorCentavos > 0 ? dados.valorCentavos : p.valorCentavos },
                    )
                  }
                  className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2 text-left active:bg-preenchimento"
                >
                  {escolhida ? (
                    <CircleCheck size={24} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-marca" />
                  ) : (
                    <Circle size={24} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-texto-suave" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-corpo">
                      {nome} de {quando}
                    </span>
                    <span className="block text-nota text-texto-suave">
                      {escolhida ? `Será marcado como ${receita ? 'recebido' : 'pago'}` : 'Previsto · toque se for este'}
                    </span>
                  </span>
                  <span className="shrink-0 text-corpo whitespace-nowrap text-texto-suave tabular-nums">{formatarBRL(p.valorCentavos)}</span>
                </button>
              );
            })}
          </section>
        )}

        {ehTransferencia &&
          (poucasContas ? (
            <p className="px-4 py-6 text-center text-subtitulo text-texto-suave">
              Para transferir, você precisa de pelo menos duas contas. O cadastro de contas chega em Mais › Configurações.
            </p>
          ) : (
            <div className="grupo">
              <LinhaSelecao rotulo="De" value={contaId ?? ''} onChange={(e) => alterar({ contaId: Number(e.target.value) })}>
                {opcoesContas}
              </LinhaSelecao>
              <LinhaSelecao
                rotulo="Para"
                value={contaDestinoId ?? ''}
                onChange={(e) => alterar({ contaDestinoId: Number(e.target.value) })}
              >
                {opcoesContas}
              </LinhaSelecao>
            </div>
          ))}

        <div className="grupo mt-7">
          <label className={classeLinha}>
            <span className="text-corpo">Data</span>
            <input
              type="date"
              value={dados.data}
              onChange={(e) => alterar({ data: e.target.value, pago: e.target.value <= hoje })}
              className={classeValorLinha}
            />
          </label>

          <LinhaSelecao
            rotulo="Forma de pagamento"
            value={dados.formaPagamento}
            onChange={(e) => alterar({ formaPagamento: e.target.value as FormaPagamento })}
          >
            {FORMAS.map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </LinhaSelecao>

          {podeParcelar && (
            <LinhaSelecao rotulo="Parcelas" value={parcelas} onChange={(e) => alterar({ parcelas: Number(e.target.value) })}>
              <option value={1}>À vista</option>
              {OPCOES_PARCELAS.map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </LinhaSelecao>
          )}
          {parcelas > 1 && (
            <p className="px-4 py-3 text-nota text-texto-suave">
              {textoParcelas(dados.valorCentavos, parcelas)}. A 1ª em {diaMes(dados.data)}; as outras ficam pendentes, uma por mês.
            </p>
          )}

          <label className={classeLinha}>
            <span className="text-corpo">Descrição</span>
            <input
              type="text"
              value={dados.descricao}
              onChange={(e) => alterar({ descricao: e.target.value })}
              placeholder="Opcional"
              autoComplete="off"
              enterKeyHint="done"
              className={classeTextoLinha}
            />
          </label>

          {!ehTransferencia && !previstaEscolhida && (
            <Interruptor
              rotulo={dados.tipo === 'receita' ? 'Já foi recebido' : parcelas > 1 ? '1ª parcela já foi paga' : 'Já foi pago'}
              marcado={dados.pago}
              onChange={(pago) => alterar({ pago })}
              className="px-4"
            />
          )}

          {dados.tipo === 'despesa' && !previstaEscolhida && parcelas === 1 && (
            <Interruptor
              rotulo="Conta fixa"
              detalhe="Não conta no limite do dia"
              marcado={dados.fixa}
              onChange={(fixa) => alterar({ fixa })}
              className="px-4"
            />
          )}
        </div>

        <button
          type="button"
          aria-expanded={maisOpcoes}
          aria-controls={`${idForm}-mais`}
          onClick={() => setMaisOpcoes((v) => !v)}
          className="mt-5 flex min-h-11 w-full items-center gap-1 px-4 text-subtitulo font-medium text-marca active:opacity-60"
        >
          Mais opções
          <ChevronDown
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className={`transition-transform ${maisOpcoes ? 'rotate-180' : ''}`}
          />
        </button>

        <div id={`${idForm}-mais`} hidden={!maisOpcoes} className="grupo mt-1">
          {!ehTransferencia && (
            <LinhaSelecao rotulo="Conta" value={contaId ?? ''} onChange={(e) => alterar({ contaId: Number(e.target.value) })}>
              {opcoesContas}
            </LinhaSelecao>
          )}

          <label className={classeLinha}>
            <span className="text-corpo">Tags</span>
            <input
              type="text"
              value={tagsTexto}
              onChange={(e) => setTagsTexto(e.target.value)}
              placeholder="separe por vírgula"
              autoComplete="off"
              autoCapitalize="none"
              className={classeTextoLinha}
            />
          </label>

          <label className="flex flex-col gap-1 px-4 py-3">
            <span className="text-corpo">Observação</span>
            <textarea
              value={dados.observacao ?? ''}
              onChange={(e) => alterar({ observacao: e.target.value })}
              rows={2}
              className="w-full resize-none bg-transparent text-corpo text-texto-suave focus-visible:outline-none"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={salvando}
          className="mt-8 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca transition-opacity active:opacity-80 disabled:opacity-40"
        >
          Salvar
        </button>

        {onExcluir && (
          <button
            type="button"
            onClick={onExcluir}
            className="mt-2 min-h-[54px] w-full rounded-full text-corpo font-semibold text-perigo-texto active:bg-preenchimento"
          >
            Excluir lançamento
          </button>
        )}
      </form>
    </div>
  );
}
