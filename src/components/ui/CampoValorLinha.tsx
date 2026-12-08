import { useId } from 'react';
import type { Centavos } from '../../db/tipos';
import { centavosDoTexto, formatarBRL } from '../../lib/dinheiro';
import { classeLinha, classeValorLinha } from './LinhaSelecao';

interface Props {
  rotulo: string;
  valorCentavos: Centavos;
  onChange: (centavos: Centavos) => void;
  /** Explicação curta embaixo do rótulo, em `nota`. */
  detalhe?: string;
}

/** Valor em reais numa linha de formulário (rótulo à esquerda, valor à direita). Digita da direita para a esquerda. */
export function CampoValorLinha({ rotulo, valorCentavos, onChange, detalhe }: Props) {
  const id = useId();
  return (
    <div className={classeLinha}>
      <label htmlFor={id} className="shrink-0 py-2">
        <span className="block text-corpo">{rotulo}</span>
        {detalhe && <span className="block text-nota text-texto-suave">{detalhe}</span>}
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="done"
        value={formatarBRL(valorCentavos)}
        onChange={(e) => onChange(centavosDoTexto(e.target.value))}
        onFocus={(e) => {
          const campo = e.currentTarget;
          requestAnimationFrame(() => campo.setSelectionRange(campo.value.length, campo.value.length));
        }}
        className={`${classeValorLinha} tabular-nums focus-visible:outline-none`}
      />
    </div>
  );
}
