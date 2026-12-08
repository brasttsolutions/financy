import { useLayoutEffect, useRef, type Ref } from 'react';
import type { Centavos } from '../../db/tipos';
import { centavosDoTexto, formatarValor } from '../../lib/dinheiro';

interface Props {
  id: string;
  rotulo: string;
  valorCentavos: Centavos;
  onChange: (centavos: Centavos) => void;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
}

/** Campo de moeda que digita da direita para a esquerda: 1, 2, 5, 0 → R$ 12,50. O "R$" fica fora do campo. */
export function CampoValor({ id, rotulo, valorCentavos, onChange, inputRef, className = '' }: Props) {
  const local = useRef<HTMLInputElement | null>(null);
  const texto = formatarValor(valorCentavos);

  // O cursor fica sempre no fim, onde os dígitos entram. Uma seleção feita de propósito
  // ("Selecionar tudo") é preservada, para que digitar substitua o valor.
  const cursorNoFim = () => {
    const campo = local.current;
    if (!campo || document.activeElement !== campo || campo.selectionStart !== campo.selectionEnd) return;
    campo.setSelectionRange(campo.value.length, campo.value.length);
  };
  useLayoutEffect(cursorNoFim, [texto]);

  return (
    <div className={`flex items-baseline justify-center gap-1.5 ${className}`}>
      <label htmlFor={id} className="sr-only">
        {rotulo}
      </label>
      <span aria-hidden="true" className="text-[30px] font-semibold tracking-tight text-texto-suave">
        R$
      </span>
      <input
        id={id}
        ref={(campo) => {
          local.current = campo;
          if (typeof inputRef === 'function') inputRef(campo);
          else if (inputRef) inputRef.current = campo;
        }}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="done"
        value={texto}
        onChange={(e) => onChange(centavosDoTexto(e.target.value))}
        onFocus={() => requestAnimationFrame(cursorNoFim)}
        onClick={cursorNoFim}
        // A largura acompanha os dígitos, para o "R$" ficar colado no número.
        style={{ width: `${texto.length + 0.3}ch` }}
        className="min-w-0 bg-transparent text-destaque font-semibold tabular-nums caret-marca focus-visible:outline-none"
      />
    </div>
  );
}
