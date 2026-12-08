import { useState, type SubmitEvent } from 'react';
import type { Centavos, MetaEconomia } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';
import { resolverMetaEconomia } from '../../lib/orcamento';
import { BottomSheet } from '../ui/BottomSheet';
import { CampoValor } from '../ui/CampoValor';
import { Segmentado } from '../ui/Segmentado';

interface Props {
  aberto: boolean;
  atual: MetaEconomia;
  /** Renda do ciclo, para mostrar quanto vale o percentual. */
  rendaCentavos: Centavos;
  onFechar: () => void;
  onSalvar: (meta: MetaEconomia) => void;
}

const TIPOS: { valor: MetaEconomia['tipo']; rotulo: string }[] = [
  { valor: 'valor', rotulo: 'Valor fixo' },
  { valor: 'percentual', rotulo: '% da renda' },
];

/** Meta de economia do ciclo: valor fixo ou % da renda. */
export function MetaEconomiaSheet({ aberto, atual, rendaCentavos, onFechar, onSalvar }: Props) {
  return (
    <BottomSheet aberto={aberto} onFechar={onFechar} titulo="Meta de economia">
      <FormularioMetaEconomia atual={atual} rendaCentavos={rendaCentavos} onSalvar={onSalvar} />
    </BottomSheet>
  );
}

interface PropsFormulario extends Omit<Props, 'aberto' | 'onFechar'> {
  /** Padrão: "Salvar". */
  rotuloSalvar?: string;
  /** Frase de abertura (o painel mostra; o assistente de primeiro uso tem a dele). */
  intro?: boolean;
}

/** O formulário do painel, também usado no assistente de primeiro uso. */
export function FormularioMetaEconomia({ atual, rendaCentavos, onSalvar, rotuloSalvar = 'Salvar', intro = true }: PropsFormulario) {
  const [tipo, setTipo] = useState(atual.tipo);
  const [centavos, setCentavos] = useState(atual.tipo === 'valor' ? atual.centavos : 0);
  const [percentual, setPercentual] = useState(atual.tipo === 'percentual' ? String(atual.percentual) : '');
  const [erro, setErro] = useState('');
  const numero = Number(percentual === '' ? '0' : percentual);

  function salvar(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (tipo === 'valor') return onSalvar({ tipo, centavos });
    if (!Number.isInteger(numero) || numero < 0 || numero > 100) return setErro('Use um número de 0 a 100.');
    onSalvar({ tipo, percentual: numero });
  }

  return (
    <form onSubmit={salvar} noValidate>
      {intro && <p className="-mt-4 mb-5 text-subtitulo text-texto-suave">Quanto guardar todo ciclo, antes de dividir o resto pelos dias.</p>}
      <Segmentado
        rotulo="Tipo de meta"
        ocultarRotulo
        nome="tipo-meta-economia"
        opcoes={TIPOS}
        valor={tipo}
        onChange={(t) => {
          setErro('');
          setTipo(t);
        }}
      />

      {tipo === 'valor' ? (
        <CampoValor id="valor-meta-economia" rotulo="Valor por ciclo" valorCentavos={centavos} onChange={setCentavos} className="mt-6" />
      ) : (
        <div className="mt-6 flex items-baseline justify-center gap-1.5">
          <label htmlFor="percentual-meta-economia" className="sr-only">
            Percentual da renda
          </label>
          <input
            id="percentual-meta-economia"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="done"
            placeholder="0"
            value={percentual}
            onChange={(e) => {
              setErro('');
              setPercentual(e.target.value.replace(/\D/g, '').slice(0, 3));
            }}
            style={{ width: `${Math.max(1, percentual.length) + 0.3}ch` }}
            className="min-w-0 bg-transparent text-destaque font-semibold tabular-nums caret-marca placeholder:text-texto-suave/60 focus-visible:outline-none"
          />
          <span aria-hidden="true" className="text-[30px] font-semibold tracking-tight text-texto-suave">
            %
          </span>
        </div>
      )}

      <div className="mt-1 min-h-5 text-center">
        {erro ? (
          <p role="alert" className="text-subtitulo font-medium text-perigo-texto">
            {erro}
          </p>
        ) : (
          tipo === 'percentual' &&
          rendaCentavos > 0 && (
            <p className="text-subtitulo text-texto-suave">
              {formatarBRL(resolverMetaEconomia({ tipo, percentual: numero }, rendaCentavos))} neste ciclo
            </p>
          )
        )}
      </div>

      <p className="mt-3 text-nota text-texto-suave">
        As metas protegidas contam dentro da meta de economia: o app separa o maior dos dois valores, nunca a soma.
      </p>

      <button
        type="submit"
        className="mt-6 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca transition-opacity active:opacity-80"
      >
        {rotuloSalvar}
      </button>
    </form>
  );
}
