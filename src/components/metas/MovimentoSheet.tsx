import { useState, type SubmitEvent } from 'react';
import { validarMovimento } from '../../db/metas';
import type { Meta } from '../../db/tipos';
import type { Periodo } from '../../lib/ciclo';
import { formatarBRL } from '../../lib/dinheiro';
import { planoDoCiclo } from '../../lib/metas';
import { BottomSheet } from '../ui/BottomSheet';
import { CampoValor } from '../ui/CampoValor';

export type TipoMovimento = 'guardar' | 'retirar';

interface Props {
  /** `null` = fechado. */
  pedido: { meta: Meta; tipo: TipoMovimento } | null;
  ciclo: Periodo;
  onFechar: () => void;
  /** Valor positivo guarda, negativo retira. */
  onConfirmar: (meta: Meta, valorCentavos: number) => void;
}

/** "Guardar" ou "Retirar" dinheiro de uma meta, com a data de hoje. */
export function MovimentoSheet({ pedido, ciclo, onFechar, onConfirmar }: Props) {
  const titulo = pedido ? (pedido.tipo === 'guardar' ? `Guardar em ${pedido.meta.nome}` : `Retirar de ${pedido.meta.nome}`) : 'Meta';
  return (
    <BottomSheet aberto={pedido !== null} onFechar={onFechar} titulo={titulo}>
      {pedido && <FormularioMovimento key={`${pedido.meta.id}-${pedido.tipo}`} {...pedido} ciclo={ciclo} onConfirmar={onConfirmar} />}
    </BottomSheet>
  );
}

function explicacao(meta: Meta, tipo: TipoMovimento, ciclo: Periodo): string {
  if (!meta.protegida) return 'Esta meta só acompanha: não muda o que você pode gastar.';
  if (tipo === 'retirar') return 'Esse valor volta para o que você pode gastar neste ciclo.';
  const plano = planoDoCiclo(meta, ciclo);
  return plano > 0
    ? `O plano deste ciclo é ${formatarBRL(plano)}. Guardar mais que isso também sai do que você pode gastar.`
    : 'Sai do que você pode gastar neste ciclo.';
}

function FormularioMovimento({
  meta,
  tipo,
  ciclo,
  onConfirmar,
}: {
  meta: Meta;
  tipo: TipoMovimento;
  ciclo: Periodo;
  onConfirmar: (meta: Meta, valorCentavos: number) => void;
}) {
  const [valorCentavos, setValorCentavos] = useState(0);
  const [erro, setErro] = useState('');
  const sinal = tipo === 'guardar' ? 1 : -1;

  function confirmar(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const problema = validarMovimento(meta, sinal * valorCentavos);
    if (problema) return setErro(problema);
    onConfirmar(meta, sinal * valorCentavos);
  }

  return (
    <form onSubmit={confirmar} noValidate>
      <p className="-mt-4 text-subtitulo text-texto-suave tabular-nums">
        Guardado: {formatarBRL(meta.valorGuardadoCentavos)} de {formatarBRL(meta.valorAlvoCentavos)}
      </p>

      <CampoValor
        id="valor-movimento"
        rotulo={tipo === 'guardar' ? 'Valor a guardar' : 'Valor a retirar'}
        valorCentavos={valorCentavos}
        onChange={(v) => {
          setErro('');
          setValorCentavos(v);
        }}
        className="mt-6"
      />
      <div className="mt-1 min-h-5 text-center">
        {erro && (
          <p role="alert" className="text-subtitulo font-medium text-perigo-texto">
            {erro}
          </p>
        )}
      </div>

      <p className="mt-3 text-nota text-texto-suave">{explicacao(meta, tipo, ciclo)}</p>

      <button
        type="submit"
        className="mt-6 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca transition-opacity active:opacity-80"
      >
        {tipo === 'guardar' ? 'Guardar' : 'Retirar'}
      </button>
    </form>
  );
}
