import { useId, useState, type SubmitEvent } from 'react';
import { validarMeta, type DadosMeta } from '../../db/metas';
import type { Meta } from '../../db/tipos';
import { useDiaAtual } from '../../hooks/useDados';
import type { Periodo } from '../../lib/ciclo';
import { formatarBRL } from '../../lib/dinheiro';
import { ciclosAtePrazo, planoDoCiclo } from '../../lib/metas';
import { CampoValor } from '../ui/CampoValor';
import { CampoValorLinha } from '../ui/CampoValorLinha';
import { Interruptor } from '../ui/Interruptor';
import { classeLinha, classeValorLinha } from '../ui/LinhaSelecao';

interface Props {
  inicial: DadosMeta;
  /** Meta gravada (ao editar): o histórico entra na conta do plano. */
  meta?: Meta;
  ciclo: Periodo;
  onSalvar: (d: DadosMeta) => Promise<void>;
  onCancelar: () => void;
  onExcluir?: () => void;
}

const classeTextoLinha = `${classeValorLinha} placeholder:text-texto-suave/60 focus-visible:outline-none`;

/** Quanto a meta vai pedir neste ciclo, com as escolhas atuais do formulário. */
function previaDoPlano(d: DadosMeta, meta: Meta | undefined, ciclo: Periodo, hoje: string): string | undefined {
  if (d.valorAlvoCentavos <= 0 || d.prazo === '') return undefined;
  const simulada: Meta = {
    id: 0,
    cor: '',
    arquivada: false,
    criadaEm: meta?.criadaEm ?? hoje,
    movimentos: meta?.movimentos ?? [],
    ...d,
  };
  if (d.valorGuardadoCentavos >= d.valorAlvoCentavos) return 'Meta já alcançada.';
  if (d.prazo) {
    const ciclos = ciclosAtePrazo(ciclo, d.prazo);
    if (ciclos === 0) return 'O prazo passou. Escolha outra data para o app calcular quanto guardar.';
    const plano = planoDoCiclo(simulada, ciclo);
    return `Guarde ${formatarBRL(plano)} por mês (${ciclos} ${ciclos === 1 ? 'mês' : 'meses'}).`;
  }
  if ((d.aporteMensalCentavos ?? 0) <= 0) return 'Sem prazo: guarde quando puder, ou escolha um valor por mês.';
  return undefined;
}

/** Cadastro de meta (caixinha): valor, nome, quanto já tem, prazo ou valor por mês, e se fica protegida. */
export function FormularioMeta({ inicial, meta, ciclo, onSalvar, onCancelar, onExcluir }: Props) {
  const idForm = useId();
  const hoje = useDiaAtual();
  const [dados, setDados] = useState<DadosMeta>(inicial);
  const [temPrazo, setTemPrazo] = useState(inicial.prazo !== undefined);
  const [erros, setErros] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const editando = meta !== undefined;

  const alterar = (parcial: Partial<DadosMeta>) => {
    setErros([]);
    setDados((atual) => ({ ...atual, ...parcial }));
  };

  const final: DadosMeta = temPrazo
    ? { ...dados, prazo: dados.prazo ?? '', aporteMensalCentavos: undefined }
    : { ...dados, prazo: undefined };
  const previa = previaDoPlano(final, meta, ciclo, hoje);

  async function salvar(e?: SubmitEvent<HTMLFormElement>) {
    e?.preventDefault();
    if (salvando) return;
    const problemas = validarMeta(final, hoje, meta?.prazo);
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
          <h1 className="text-corpo font-semibold">{editando ? 'Editar meta' : 'Nova meta'}</h1>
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
        <CampoValor
          id="valor-meta"
          rotulo="Valor da meta"
          valorCentavos={dados.valorAlvoCentavos}
          onChange={(valorAlvoCentavos) => alterar({ valorAlvoCentavos })}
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
              value={dados.nome}
              onChange={(e) => alterar({ nome: e.target.value })}
              placeholder="Ex.: Reserva de emergência"
              autoComplete="off"
              enterKeyHint="done"
              className={classeTextoLinha}
            />
          </label>
          <CampoValorLinha
            rotulo={editando ? 'Guardado' : 'Já guardado'}
            detalhe={editando ? 'Corrige o total; não conta como guardado no ciclo' : 'O que você já tem para esta meta'}
            valorCentavos={dados.valorGuardadoCentavos}
            onChange={(valorGuardadoCentavos) => alterar({ valorGuardadoCentavos })}
          />
        </div>

        <div className="grupo mt-7">
          <Interruptor
            rotulo="Tem prazo"
            marcado={temPrazo}
            onChange={(marcado) => {
              setErros([]);
              setTemPrazo(marcado);
            }}
            className="px-4"
          />
          {temPrazo ? (
            <label className={classeLinha}>
              <span className="text-corpo">Até</span>
              <input
                type="date"
                value={dados.prazo ?? ''}
                min={hoje}
                onChange={(e) => alterar({ prazo: e.target.value })}
                className={classeValorLinha}
              />
            </label>
          ) : (
            <CampoValorLinha
              rotulo="Guardar por mês"
              detalhe="Opcional"
              valorCentavos={dados.aporteMensalCentavos ?? 0}
              onChange={(aporteMensalCentavos) => alterar({ aporteMensalCentavos })}
            />
          )}
        </div>
        {previa && <p className="mt-2 px-4 text-nota text-texto-suave">{previa}</p>}

        <div className="grupo mt-7">
          <Interruptor
            rotulo="Proteger do “pode gastar”"
            detalhe="O valor do mês sai do que você pode gastar"
            marcado={dados.protegida}
            onChange={(protegida) => alterar({ protegida })}
            className="px-4"
          />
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
            Excluir meta
          </button>
        )}
      </form>
    </div>
  );
}
