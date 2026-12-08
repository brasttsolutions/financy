import { useState, type SubmitEvent } from 'react';
import type { Centavos } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';
import { sugestaoDeLimite, type LinhaOrcamento } from '../../lib/orcamentoCategorias';
import { BottomSheet } from '../ui/BottomSheet';
import { CampoValor } from '../ui/CampoValor';
import { Interruptor } from '../ui/Interruptor';

interface Props {
  /** `null` = fechado. */
  linha: LinhaOrcamento | null;
  /** Quantos ciclos entraram na média. */
  ciclosDaMedia: number;
  onFechar: () => void;
  onSalvar: (linha: LinhaOrcamento, valores: { limiteCentavos: Centavos; essencial: boolean }) => void;
}

/** Limite do ciclo de uma categoria (0 = sem limite) e se ela é essencial na divisão 50/30/20. */
export function LimiteSheet({ linha, ciclosDaMedia, onFechar, onSalvar }: Props) {
  return (
    <BottomSheet aberto={linha !== null} onFechar={onFechar} titulo={linha?.categoria.nome ?? 'Categoria'}>
      {linha && <FormularioLimite key={linha.categoria.id} linha={linha} ciclosDaMedia={ciclosDaMedia} onSalvar={onSalvar} />}
    </BottomSheet>
  );
}

function FormularioLimite({ linha, ciclosDaMedia, onSalvar }: Omit<Props, 'linha' | 'onFechar'> & { linha: LinhaOrcamento }) {
  const [limiteCentavos, setLimiteCentavos] = useState(linha.limiteCentavos ?? 0);
  const [essencial, setEssencial] = useState(linha.categoria.essencial);
  const media = linha.mediaCentavos ?? 0;
  const sugestao = sugestaoDeLimite(media);

  function salvar(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    onSalvar(linha, { limiteCentavos, essencial });
  }

  return (
    <form onSubmit={salvar} noValidate>
      <p className="-mt-4 text-subtitulo text-texto-suave tabular-nums">
        Neste ciclo: {formatarBRL(linha.gastoCentavos)}
        {linha.pendenteCentavos > 0 && ` · ${formatarBRL(linha.pendenteCentavos)} a pagar`}
      </p>

      <CampoValor id="valor-limite" rotulo="Limite do ciclo" valorCentavos={limiteCentavos} onChange={setLimiteCentavos} className="mt-6" />
      <p className="mt-1 text-center text-nota text-texto-suave">
        {limiteCentavos > 0 ? 'O app avisa ao chegar a 80% e ao passar do limite.' : 'R$ 0,00 = sem limite.'}
      </p>

      {sugestao > 0 && sugestao !== limiteCentavos && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setLimiteCentavos(sugestao)}
            className="min-h-11 rounded-full bg-preenchimento px-4 text-subtitulo font-medium active:opacity-60"
          >
            Usar {formatarBRL(sugestao)} · média de {ciclosDaMedia} {ciclosDaMedia === 1 ? 'ciclo' : 'ciclos'}
            {media !== sugestao && `: ${formatarBRL(media)}`}
          </button>
        </div>
      )}

      <div className="grupo mt-6">
        <Interruptor
          rotulo="Essencial"
          detalhe="Necessidade (moradia, mercado…) na divisão 50/30/20"
          marcado={essencial}
          onChange={setEssencial}
          className="px-4"
        />
      </div>

      <button
        type="submit"
        className="mt-6 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca transition-opacity active:opacity-80"
      >
        Salvar
      </button>
      {linha.limiteCentavos !== undefined && (
        <button
          type="button"
          onClick={() => onSalvar(linha, { limiteCentavos: 0, essencial })}
          className="mt-2 min-h-[54px] w-full rounded-full text-corpo font-semibold text-marca active:bg-preenchimento"
        >
          Remover limite
        </button>
      )}
    </form>
  );
}
