import { useId, useState, type SubmitEvent } from 'react';
import type { DadosRecorrencia } from '../../db/recorrencias';
import { MAX_DIA_UTIL, validarRecorrencia } from '../../db/recorrencias';
import type { FormaPagamento, Frequencia } from '../../db/tipos';
import { useCategorias, useContas, useDiaAtual } from '../../hooks/useDados';
import { diaDaSemana, partesData } from '../../lib/datas';
import { descreverRegra } from '../../lib/recorrencias';
import { ROTULO_FORMA } from '../../lib/rotulos';
import { CampoValor } from '../ui/CampoValor';
import { Interruptor } from '../ui/Interruptor';
import { classeLinha, classeValorLinha, LinhaSelecao } from '../ui/LinhaSelecao';
import { Segmentado } from '../ui/Segmentado';

interface Props {
  inicial: DadosRecorrencia;
  editando: boolean;
  /** Padrões ao trocar para Receita: categoria Salário e N-ésimo dia útil do ciclo. */
  padraoReceita: { categoriaId?: number; diaUtil: number };
  onSalvar: (d: DadosRecorrencia) => Promise<void>;
  onCancelar: () => void;
  onExcluir?: () => void;
}

const TIPOS: { valor: DadosRecorrencia['tipo']; rotulo: string }[] = [
  { valor: 'despesa', rotulo: 'Despesa' },
  { valor: 'receita', rotulo: 'Receita' },
];

const FREQUENCIAS: { valor: Frequencia; rotulo: string }[] = [
  { valor: 'mensal', rotulo: 'Todo mês' },
  { valor: 'semanal', rotulo: 'Toda semana' },
  { valor: 'anual', rotulo: 'Todo ano' },
];

const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
const DIAS_DO_MES = Array.from({ length: 31 }, (_, i) => i + 1);
const DIAS_UTEIS = Array.from({ length: MAX_DIA_UTIL }, (_, i) => i + 1);
const FORMAS = Object.entries(ROTULO_FORMA) as [FormaPagamento, string][];

const classeTextoLinha = `${classeValorLinha} placeholder:text-texto-suave/60 focus-visible:outline-none`;

/** Cadastro de conta fixa (aluguel, luz) ou receita que se repete (salário). */
export function FormularioRecorrencia({ inicial, editando, padraoReceita, onSalvar, onCancelar, onExcluir }: Props) {
  const idForm = useId();
  const hoje = useDiaAtual();
  const [dados, setDados] = useState<DadosRecorrencia>(inicial);
  const [temFim, setTemFim] = useState(inicial.fim !== undefined);
  const [erros, setErros] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const categorias = useCategorias(dados.tipo);
  const contas = useContas();

  const receita = dados.tipo === 'receita';
  const contaId = dados.contaId ?? contas?.[0]?.id;
  const categoria = categorias?.find((c) => c.id === dados.categoriaId);
  const ehSalario = receita && categoria?.ehSalario === true && dados.frequencia === 'mensal';
  const nomeTipo = receita ? 'receita fixa' : 'conta fixa';
  const titulo = editando ? `Editar ${nomeTipo}` : `Nova ${nomeTipo}`;

  const alterar = (parcial: Partial<DadosRecorrencia>) => {
    setErros([]);
    setDados((atual) => ({ ...atual, ...parcial }));
  };

  function trocarTipo(tipo: DadosRecorrencia['tipo']) {
    if (tipo === 'receita') {
      alterar({
        tipo,
        categoriaId: padraoReceita.categoriaId,
        formaPagamento: 'pix',
        ...(dados.frequencia === 'mensal' ? { diaUtil: padraoReceita.diaUtil, diaDoMes: undefined } : {}),
      });
    } else {
      alterar({
        tipo,
        categoriaId: undefined,
        formaPagamento: 'boleto',
        ...(dados.frequencia === 'mensal' ? { diaUtil: undefined, diaDoMes: partesData(hoje).dia } : {}),
      });
    }
  }

  function trocarFrequencia(frequencia: Frequencia) {
    const { mes, dia } = partesData(hoje);
    if (frequencia === 'semanal') alterar({ frequencia, diaDaSemana: dados.diaDaSemana ?? diaDaSemana(hoje) });
    else if (frequencia === 'anual') alterar({ frequencia, mes: dados.mes ?? mes, diaDoMes: dados.diaDoMes ?? dia, diaUtil: undefined });
    else alterar({ frequencia, diaDoMes: dados.diaUtil === undefined ? (dados.diaDoMes ?? dia) : undefined });
  }

  async function salvar(e?: SubmitEvent<HTMLFormElement>) {
    e?.preventDefault();
    if (salvando) return;
    const final: DadosRecorrencia = { ...dados, contaId, fim: temFim ? (dados.fim ?? hoje) : undefined };
    const problemas = validarRecorrencia(final);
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

  const valorDia = dados.diaUtil !== undefined ? `u${dados.diaUtil}` : `d${dados.diaDoMes ?? ''}`;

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
        <Segmentado rotulo="Tipo" ocultarRotulo nome="tipo-recorrencia" opcoes={TIPOS} valor={dados.tipo} onChange={trocarTipo} />

        <CampoValor
          id="valor-recorrencia"
          rotulo="Valor"
          valorCentavos={dados.valorCentavos}
          onChange={(valorCentavos) => alterar({ valorCentavos })}
          className="mt-8"
        />

        <div className="mt-2 mb-7 min-h-5 text-center">
          {erros.length > 0 && (
            <p role="alert" className="text-subtitulo font-medium text-perigo-texto">
              {erros.join(' ')}
            </p>
          )}
        </div>

        <div className="grupo">
          <label className={classeLinha}>
            <span className="text-corpo">Nome</span>
            <input
              type="text"
              value={dados.descricao}
              onChange={(e) => alterar({ descricao: e.target.value })}
              placeholder={categoria?.nome ?? (receita ? 'Ex.: Salário' : 'Ex.: Aluguel')}
              autoComplete="off"
              enterKeyHint="done"
              className={classeTextoLinha}
            />
          </label>

          <LinhaSelecao
            rotulo="Categoria"
            value={dados.categoriaId ?? ''}
            onChange={(e) => alterar({ categoriaId: e.target.value === '' ? undefined : Number(e.target.value) })}
          >
            {dados.categoriaId === undefined && <option value="">Escolha</option>}
            {categorias?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </LinhaSelecao>

          <LinhaSelecao rotulo="Repete" value={dados.frequencia} onChange={(e) => trocarFrequencia(e.target.value as Frequencia)}>
            {FREQUENCIAS.map((f) => (
              <option key={f.valor} value={f.valor}>
                {f.rotulo}
              </option>
            ))}
          </LinhaSelecao>

          {dados.frequencia === 'mensal' && (
            <LinhaSelecao
              rotulo={receita ? 'Dia de receber' : 'Vencimento'}
              value={valorDia}
              onChange={(e) => {
                const n = Number(e.target.value.slice(1));
                alterar(e.target.value.startsWith('u') ? { diaUtil: n, diaDoMes: undefined } : { diaDoMes: n, diaUtil: undefined });
              }}
            >
              {DIAS_DO_MES.map((d) => (
                <option key={`d${d}`} value={`d${d}`}>
                  Todo dia {d}
                </option>
              ))}
              {DIAS_UTEIS.map((n) => (
                <option key={`u${n}`} value={`u${n}`}>
                  {n}º dia útil
                </option>
              ))}
            </LinhaSelecao>
          )}

          {dados.frequencia === 'semanal' && (
            <LinhaSelecao
              rotulo="Dia da semana"
              value={dados.diaDaSemana ?? ''}
              onChange={(e) => alterar({ diaDaSemana: Number(e.target.value) })}
            >
              {DIAS_SEMANA.map((nome, i) => (
                <option key={nome} value={i}>
                  {nome}
                </option>
              ))}
            </LinhaSelecao>
          )}

          {dados.frequencia === 'anual' && (
            <>
              <LinhaSelecao rotulo="Mês" value={dados.mes ?? ''} onChange={(e) => alterar({ mes: Number(e.target.value) })}>
                {MESES.map((nome, i) => (
                  <option key={nome} value={i + 1}>
                    {nome}
                  </option>
                ))}
              </LinhaSelecao>
              <LinhaSelecao rotulo="Dia" value={dados.diaDoMes ?? ''} onChange={(e) => alterar({ diaDoMes: Number(e.target.value) })}>
                {DIAS_DO_MES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </LinhaSelecao>
            </>
          )}

          <LinhaSelecao
            rotulo={receita ? 'Recebe por' : 'Forma de pagamento'}
            value={dados.formaPagamento}
            onChange={(e) => alterar({ formaPagamento: e.target.value as FormaPagamento })}
          >
            {FORMAS.map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </LinhaSelecao>

          {contas && contas.length > 1 && (
            <LinhaSelecao rotulo="Conta" value={contaId ?? ''} onChange={(e) => alterar({ contaId: Number(e.target.value) })}>
              {contas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </LinhaSelecao>
          )}
        </div>

        {ehSalario && (
          <p className="mt-2 px-4 text-nota text-texto-suave">
            O ciclo do orçamento começa no dia do salário ({descreverRegra(dados).toLowerCase()}). Se ele cair até 7 dias antes, marque
            como recebido e o ciclo começa nesse dia.
          </p>
        )}

        <div className="grupo mt-7">
          <Interruptor
            rotulo="Valor muda todo mês"
            detalhe={receita ? 'Você confirma o valor ao receber' : 'Luz, água: você confirma o valor ao pagar'}
            marcado={dados.valorVariavel}
            onChange={(valorVariavel) => alterar({ valorVariavel })}
            className="px-4"
          />
          <label className={classeLinha}>
            <span className="text-corpo">Começa em</span>
            <input
              type="date"
              value={dados.inicio}
              onChange={(e) => alterar({ inicio: e.target.value })}
              className={classeValorLinha}
            />
          </label>
          <Interruptor rotulo="Tem data para acabar" marcado={temFim} onChange={setTemFim} className="px-4" />
          {temFim && (
            <label className={classeLinha}>
              <span className="text-corpo">Termina em</span>
              <input
                type="date"
                value={dados.fim ?? hoje}
                onChange={(e) => alterar({ fim: e.target.value })}
                className={classeValorLinha}
              />
            </label>
          )}
          {editando && (
            <Interruptor
              rotulo="Ativa"
              detalhe="Desligada, para de criar lançamentos"
              marcado={dados.ativa}
              onChange={(ativa) => alterar({ ativa })}
              className="px-4"
            />
          )}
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
            Excluir {nomeTipo}
          </button>
        )}
      </form>
    </div>
  );
}
