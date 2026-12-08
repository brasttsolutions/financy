import { useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import { db } from '../../db/db';
import { desfazerGuardarSobra, guardarSobra } from '../../db/metas';
import type { OrcamentoAtual } from '../../db/orcamentoAtual';
import type { Meta } from '../../db/tipos';
import { atualizarConfig, useConfig } from '../../hooks/useConfig';
import { useMetas } from '../../hooks/useDados';
import { somarDias } from '../../lib/datas';
import { formatarBRL } from '../../lib/dinheiro';
import { useAvisos } from '../ui/Avisos';
import { BottomSheet } from '../ui/BottomSheet';
import { CampoValor } from '../ui/CampoValor';
import { LinhaSelecao } from '../ui/LinhaSelecao';

/**
 * Virada do ciclo: o que sobrou do ciclo passado pode ir para uma meta (nunca automático).
 * Some depois de guardar ou de "Agora não", até o próximo ciclo.
 */
export function SobraCiclo({ orcamento }: { orcamento: OrcamentoAtual }) {
  const config = useConfig();
  const metas = useMetas();
  const { mostrar } = useAvisos();
  const [guardando, setGuardando] = useState(false);
  const sobra = orcamento.sobraCicloAnteriorCentavos;
  const inicioCiclo = orcamento.ciclo.inicio;

  if (!config || !metas || sobra <= 0 || config.sobraAvisadaCiclo === inicioCiclo) return null;

  async function confirmar(meta: Meta, valorCentavos: number) {
    setGuardando(false);
    const feito = await guardarSobra(db, meta.id, valorCentavos, somarDias(inicioCiclo, -1), inicioCiclo);
    mostrar({
      mensagem: `${formatarBRL(valorCentavos)} guardados em ${meta.nome}`,
      duracaoMs: 4000,
      acao: { rotulo: 'Desfazer', executar: () => desfazerGuardarSobra(db, feito) },
    });
  }

  const classeBotao = 'flex min-h-11 flex-1 items-center justify-center rounded-full px-4 text-subtitulo font-semibold active:opacity-80';

  return (
    <section aria-labelledby="titulo-sobra" className="rounded-2xl bg-superficie px-4 pt-3.5 pb-4">
      <h2 id="titulo-sobra" className="text-corpo font-semibold">
        Sobraram {formatarBRL(sobra)} no ciclo passado
      </h2>
      <p className="mt-0.5 text-nota text-texto-suave">
        {metas.length > 0
          ? 'Guardar numa meta não tira nada do que você pode gastar agora.'
          : 'Crie uma meta, como a reserva de emergência, para guardar o que sobra.'}
      </p>
      <div className="mt-3 flex gap-2">
        {metas.length > 0 ? (
          <button type="button" onClick={() => setGuardando(true)} className={`${classeBotao} bg-marca text-sobre-marca`}>
            Guardar
          </button>
        ) : (
          <Link to="/mais/metas/nova" className={`${classeBotao} bg-marca text-sobre-marca`}>
            Criar meta
          </Link>
        )}
        <button type="button" onClick={() => void atualizarConfig({ sobraAvisadaCiclo: inicioCiclo })} className={`${classeBotao} bg-preenchimento`}>
          Agora não
        </button>
      </div>

      <BottomSheet aberto={guardando} onFechar={() => setGuardando(false)} titulo="Guardar a sobra">
        <FormularioSobra sobra={sobra} metas={metas} onConfirmar={(m, v) => void confirmar(m, v)} />
      </BottomSheet>
    </section>
  );
}

function FormularioSobra({ sobra, metas, onConfirmar }: { sobra: number; metas: Meta[]; onConfirmar: (m: Meta, valor: number) => void }) {
  const padrao = metas.find((m) => m.protegida) ?? metas[0];
  const [metaId, setMetaId] = useState(padrao?.id);
  const [valorCentavos, setValorCentavos] = useState(sobra);
  const [erro, setErro] = useState('');
  const meta = metas.find((m) => m.id === metaId) ?? padrao;

  function confirmar(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!meta) return;
    if (valorCentavos <= 0) return setErro('Informe um valor maior que zero.');
    if (valorCentavos > sobra) return setErro(`Sobraram ${formatarBRL(sobra)}.`);
    onConfirmar(meta, valorCentavos);
  }

  return (
    <form onSubmit={confirmar} noValidate>
      <p className="-mt-4 text-subtitulo text-texto-suave">Fica registrado no ciclo passado.</p>
      <CampoValor
        id="valor-sobra"
        rotulo="Valor a guardar"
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
      {metas.length > 1 && (
        <div className="grupo mt-4">
          <LinhaSelecao rotulo="Meta" value={meta?.id ?? ''} onChange={(e) => setMetaId(Number(e.target.value))}>
            {metas.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </LinhaSelecao>
        </div>
      )}
      <button
        type="submit"
        className="mt-6 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca transition-opacity active:opacity-80"
      >
        {meta ? `Guardar em ${meta.nome}` : 'Guardar'}
      </button>
    </form>
  );
}
