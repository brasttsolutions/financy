import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { FormularioMeta } from '../components/metas/FormularioMeta';
import { useAvisos } from '../components/ui/Avisos';
import { Confirmacao } from '../components/ui/Confirmacao';
import { db } from '../db/db';
import { dadosDaMeta, excluirMeta, lerPedidoNovaMeta, restaurarMeta, salvarMeta, type DadosMeta } from '../db/metas';
import { atualizarConfig } from '../hooks/useConfig';
import { useContexto } from '../hooks/useDados';
import { useVoltar } from '../hooks/useVoltar';
import { formatarBRL } from '../lib/dinheiro';
import { planoDoCiclo } from '../lib/metas';

const NOVA: DadosMeta = { nome: '', valorAlvoCentavos: 0, valorGuardadoCentavos: 0, protegida: true };

/** `#/mais/metas/nova` cria (preenchida, se outra tela mandou um pedido em `location.state`); `#/mais/metas/3` edita. */
export default function EditarMeta() {
  const { id } = useParams();
  const idNumero = id !== undefined && Number.isInteger(Number(id)) ? Number(id) : undefined;
  const voltar = useVoltar();
  const location = useLocation();
  const pedido = id === undefined ? lerPedidoNovaMeta(location.state) : undefined;
  const { mostrar } = useAvisos();
  const contexto = useContexto();
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  // `null` = criando (ou não encontrada, se havia id).
  const meta = useLiveQuery(async () => (idNumero === undefined ? null : ((await db.metas.get(idNumero)) ?? null)), [idNumero]);

  if (meta === undefined || !contexto) return null; // carregando

  if (id !== undefined && meta === null) {
    return (
      <div className="mx-auto max-w-lg px-5 pt-[calc(3rem+env(safe-area-inset-top))] text-center">
        <p className="text-subtitulo text-texto-suave">Meta não encontrada.</p>
        <button
          type="button"
          onClick={voltar}
          className="mt-6 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca active:opacity-80"
        >
          Voltar
        </button>
      </div>
    );
  }

  async function salvar(d: DadosMeta) {
    const salvaId = await salvarMeta(db, d, meta?.id);
    if (!meta && pedido?.reserva) await atualizarConfig({ metaReservaId: salvaId });
    const salva = await db.metas.get(salvaId);
    const plano = salva && salva.protegida && contexto ? planoDoCiclo(salva, contexto.ciclo) : 0;
    voltar();
    mostrar({
      mensagem: meta ? 'Meta atualizada' : 'Meta criada',
      detalhe: plano > 0 ? `${formatarBRL(plano)} por mês saem do que você pode gastar` : undefined,
      duracaoMs: plano > 0 ? 3500 : 2000,
    });
  }

  async function excluir() {
    setConfirmarExclusao(false);
    if (!meta) return;
    const excluida = await excluirMeta(db, meta.id);
    voltar();
    if (excluida) {
      mostrar({
        mensagem: 'Meta excluída',
        duracaoMs: 4000,
        acao: { rotulo: 'Desfazer', executar: () => restaurarMeta(db, excluida) },
      });
    }
  }

  return (
    <>
      <FormularioMeta
        key={meta?.id ?? 'nova'}
        inicial={meta ? dadosDaMeta(meta) : (pedido?.modelo ?? NOVA)}
        meta={meta ?? undefined}
        ciclo={contexto.ciclo}
        onSalvar={salvar}
        onCancelar={voltar}
        onExcluir={meta ? () => setConfirmarExclusao(true) : undefined}
      />
      <Confirmacao
        aberto={confirmarExclusao}
        titulo="Excluir meta?"
        mensagem="O histórico do que foi guardado sai do app; seu dinheiro não muda. O que ela reservava neste ciclo volta para o que você pode gastar."
        rotuloConfirmar="Excluir"
        destrutivo
        onConfirmar={() => void excluir()}
        onCancelar={() => setConfirmarExclusao(false)}
      />
    </>
  );
}
