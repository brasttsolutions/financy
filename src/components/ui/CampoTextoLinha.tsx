import { classeLinha, classeValorLinha } from './LinhaSelecao';

interface Props {
  rotulo: string;
  valor: string;
  onChange: (valor: string) => void;
  placeholder?: string;
}

/** Texto numa linha de formulário: rótulo à esquerda, campo à direita (a linha inteira foca o campo). */
export function CampoTextoLinha({ rotulo, valor, onChange, placeholder }: Props) {
  return (
    <label className={classeLinha}>
      <span className="shrink-0 text-corpo">{rotulo}</span>
      <input
        type="text"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="done"
        className={`${classeValorLinha} placeholder:text-texto-suave/60 focus-visible:outline-none`}
      />
    </label>
  );
}
