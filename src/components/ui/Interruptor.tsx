import { useId } from 'react';

interface Props {
  rotulo: string;
  marcado: boolean;
  onChange: (marcado: boolean) => void;
  /** Explicação curta embaixo do rótulo, em `nota`. */
  detalhe?: string;
  className?: string;
}

/**
 * Linha "rótulo + chave liga/desliga" no estilo iOS. Por baixo é um checkbox de verdade
 * (`role="switch"`), então o rótulo inteiro é clicável e o VoiceOver lê "ligado/desligado".
 */
export function Interruptor({ rotulo, marcado, onChange, detalhe, className = '' }: Props) {
  const id = useId();
  return (
    <label htmlFor={id} className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 ${className}`}>
      <span className="py-2">
        <span className="block text-corpo">{rotulo}</span>
        {detalhe && <span className="block text-nota text-texto-suave">{detalhe}</span>}
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="interruptor"
        checked={marcado}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
