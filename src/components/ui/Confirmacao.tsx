import { BottomSheet } from './BottomSheet';

interface Props {
  aberto: boolean;
  titulo: string;
  mensagem: string;
  rotuloConfirmar: string;
  destrutivo?: boolean;
  /** Segunda opção, com o mesmo peso da principal (ex.: "Excluir as 10 parcelas"). */
  acaoExtra?: { rotulo: string; onClick: () => void };
  onConfirmar: () => void;
  onCancelar: () => void;
}

/** Confirmação dentro do app (substitui o `confirm()` nativo). */
export function Confirmacao({ aberto, titulo, mensagem, rotuloConfirmar, destrutivo, acaoExtra, onConfirmar, onCancelar }: Props) {
  const classeAcao = `min-h-[54px] rounded-full text-corpo font-semibold transition-opacity active:opacity-60 ${
    destrutivo ? 'bg-perigo/12 text-perigo-texto' : 'bg-marca text-sobre-marca'
  }`;
  return (
    <BottomSheet aberto={aberto} onFechar={onCancelar} titulo={titulo}>
      <p className="mb-6 text-subtitulo text-texto-suave">{mensagem}</p>
      <div className="grid gap-2">
        <button type="button" onClick={onConfirmar} className={classeAcao}>
          {rotuloConfirmar}
        </button>
        {acaoExtra && (
          <button type="button" onClick={acaoExtra.onClick} className={classeAcao}>
            {acaoExtra.rotulo}
          </button>
        )}
        <button
          type="button"
          onClick={onCancelar}
          className="min-h-[54px] rounded-full bg-superficie text-corpo font-semibold transition-opacity active:opacity-60"
        >
          Cancelar
        </button>
      </div>
    </BottomSheet>
  );
}
