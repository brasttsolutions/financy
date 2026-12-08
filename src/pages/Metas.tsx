import { ArrowDownToLine, ArrowUpFromLine, ChevronRight, Pencil, PiggyBank, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Pagina } from '../components/layout/Pagina';
import { MetaEconomiaSheet } from '../components/metas/MetaEconomiaSheet';
import { MovimentoSheet, type TipoMovimento } from '../components/metas/MovimentoSheet';
import { useAvisos } from '../components/ui/Avisos';
import { BottomSheet } from '../components/ui/BottomSheet';
import { LinhaAcao } from '../components/ui/LinhaAcao';
import { Progresso } from '../components/ui/Progresso';
import { db } from '../db/db';
import { definirMetaEconomia, movimentarMeta, restaurarMeta, restaurarMetaEconomia } from '../db/metas';
import type { Meta, MetaEconomia } from '../db/tipos';
import { useConfig } from '../hooks/useConfig';
import { useDiaAtual, useMetas, useOrcamento } from '../hooks/useDados';
import type { Periodo } from '../lib/ciclo';
import { formatarBRL } from '../lib/dinheiro';
import { rotuloFimCiclo } from '../lib/inicio';
import { efeitoDasMetas, resumoMeta, type SituacaoMeta } from '../lib/metas';
import { metaEconomiaDoCiclo, resolverMetaEconomia } from '../lib/orcamento';

const COR_SITUACAO: Partial<Record<SituacaoMeta, string>> = {
  alcancada: 'text-sucesso-texto',
  prazoPassou: 'text-aviso-texto',
};

function textoMetaEconomia(meta: MetaEconomia): string {
  if (meta.tipo === 'percentual') return `${meta.percentual}% da renda`;
  return meta.centavos > 0 ? formatarBRL(meta.centavos) : 'Nenhuma';
}

function LinhaMeta({ meta, ciclo, onAbrir }: { meta: Meta; ciclo: Periodo; onAbrir: (m: Meta) => void }) {
  const resumo = resumoMeta(meta, ciclo);
  const guardado = formatarBRL(meta.valorGuardadoCentavos);
  const alvo = formatarBRL(meta.valorAlvoCentavos);
  const noCiclo =
    resumo.planoCentavos > 0
      ? `Neste ciclo: ${formatarBRL(Math.max(0, resumo.guardadoNoCicloCentavos))} de ${formatarBRL(resumo.planoCentavos)}`
      : undefined;
  const rotulo = [meta.nome, `${guardado} de ${alvo}`, meta.protegida ? 'protegida' : undefined, resumo.texto, noCiclo]
    .filter(Boolean)
    .join(', ');

  return (
    <button
      type="button"
      onClick={() => onAbrir(meta)}
      aria-label={rotulo}
      className="flex w-full items-start gap-3 px-4 py-3 text-left active:bg-preenchimento"
    >
      <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-preenchimento">
        <PiggyBank size={18} strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-corpo">{meta.nome}</span>
          <span className="shrink-0 text-corpo whitespace-nowrap tabular-nums">{guardado}</span>
        </span>
        <span className="block text-nota text-texto-suave tabular-nums">
          de {alvo}
          {meta.protegida && ' · Protegida'}
        </span>
        <Progresso
          variante="meta"
          gastoCentavos={meta.valorGuardadoCentavos}
          limiteCentavos={meta.valorAlvoCentavos}
          rotulo={`${guardado} de ${alvo}`}
          className="mt-2"
        />
        <span className={`mt-2 block text-nota ${COR_SITUACAO[resumo.situacao] ?? 'text-texto-suave'}`}>{resumo.texto}</span>
        {noCiclo && <span className="block text-nota text-texto-suave tabular-nums">{noCiclo}</span>}
      </span>
    </button>
  );
}

/** Metas (caixinhas) e a meta de economia: quanto sai do "pode gastar" neste ciclo e por quê. */
export default function Metas() {
  const hoje = useDiaAtual();
  const metas = useMetas();
  const orcamento = useOrcamento();
  const config = useConfig();
  const navegar = useNavigate();
  const { mostrar } = useAvisos();
  const [acoes, setAcoes] = useState<Meta | null>(null);
  const [movimento, setMovimento] = useState<{ meta: Meta; tipo: TipoMovimento } | null>(null);
  const [editarEconomia, setEditarEconomia] = useState(false);

  if (!metas || !orcamento || !config) return <Pagina titulo="Metas" voltar />;

  const ciclo = orcamento.ciclo;
  const metaEconomiaCentavos = resolverMetaEconomia(metaEconomiaDoCiclo(config, ciclo), orcamento.receitasCentavos);
  const pedemCentavos = efeitoDasMetas(metas, ciclo).reservaCentavos;

  function pedirMovimento(tipo: TipoMovimento) {
    if (!acoes) return;
    setMovimento({ meta: acoes, tipo });
    setAcoes(null);
  }

  async function confirmarMovimento(meta: Meta, valorCentavos: number) {
    setMovimento(null);
    const anterior = await movimentarMeta(db, meta.id, valorCentavos);
    const valor = formatarBRL(Math.abs(valorCentavos));
    mostrar({
      mensagem: valorCentavos > 0 ? `${valor} guardados em ${meta.nome}` : `${valor} retirados de ${meta.nome}`,
      duracaoMs: 4000,
      acao: { rotulo: 'Desfazer', executar: () => restaurarMeta(db, anterior) },
    });
  }

  async function salvarEconomia(metaEconomia: MetaEconomia) {
    setEditarEconomia(false);
    const anterior = await definirMetaEconomia(db, metaEconomia);
    mostrar({
      mensagem: 'Meta de economia salva',
      duracaoMs: 4000,
      acao: { rotulo: 'Desfazer', executar: () => restaurarMetaEconomia(db, anterior) },
    });
  }

  return (
    <Pagina titulo="Metas" voltar>
      <div className="flex flex-col gap-7">
        <section aria-label="Guardar neste ciclo" className="rounded-2xl bg-superficie px-4 pt-3.5 pb-4">
          <p className="text-nota text-texto-suave">Sai do que você pode gastar · ciclo {rotuloFimCiclo(ciclo.fim, hoje)}</p>
          <p className="mt-0.5 text-titulo font-semibold tabular-nums">{formatarBRL(orcamento.economiaCentavos)}</p>
          <p className="mt-2 text-nota text-texto-suave">
            O maior entre a meta de economia ({formatarBRL(metaEconomiaCentavos)}) e o que as metas protegidas pedem (
            {formatarBRL(pedemCentavos)}).
          </p>
        </section>

        <div className="grupo">
          <button
            type="button"
            onClick={() => setEditarEconomia(true)}
            className="flex min-h-12 w-full items-center gap-3 px-4 text-left active:bg-preenchimento"
          >
            <span className="flex-1 text-corpo">Meta de economia</span>
            <span className="text-corpo text-texto-suave tabular-nums">{textoMetaEconomia(config.metaEconomia)}</span>
            <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="text-texto-suave" />
          </button>
        </div>

        <section aria-labelledby="titulo-suas-metas" className="flex flex-col gap-2">
          <h2 id="titulo-suas-metas" className="ml-1 text-titulo font-semibold">
            Suas metas
          </h2>
          {metas.length === 0 && (
            <p className="px-1 text-subtitulo text-texto-suave">
              Crie metas para a reserva de emergência, uma viagem… Nas protegidas, o valor do mês sai do que você pode gastar.
            </p>
          )}
          <div className="grupo [--grupo-recuo:60px]">
            {metas.map((m) => (
              <LinhaMeta key={m.id} meta={m} ciclo={ciclo} onAbrir={setAcoes} />
            ))}
            <Link to="/mais/metas/nova" className="flex min-h-12 items-center gap-3 px-4 text-corpo text-marca active:bg-preenchimento">
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center">
                <Plus size={22} strokeWidth={2} />
              </span>
              Nova meta
            </Link>
          </div>
        </section>
      </div>

      <BottomSheet aberto={acoes !== null} onFechar={() => setAcoes(null)} titulo={acoes?.nome ?? 'Meta'}>
        {acoes && (
          <>
            <p className="-mt-4 mb-5 text-subtitulo text-texto-suave tabular-nums">
              {formatarBRL(acoes.valorGuardadoCentavos)} de {formatarBRL(acoes.valorAlvoCentavos)}
            </p>
            <div className="grupo [--grupo-recuo:50px]">
              <LinhaAcao Icone={ArrowDownToLine} onClick={() => pedirMovimento('guardar')}>
                Guardar
              </LinhaAcao>
              {acoes.valorGuardadoCentavos > 0 && (
                <LinhaAcao Icone={ArrowUpFromLine} onClick={() => pedirMovimento('retirar')}>
                  Retirar
                </LinhaAcao>
              )}
              <LinhaAcao
                Icone={Pencil}
                onClick={() => {
                  const id = acoes.id;
                  setAcoes(null);
                  void navegar(`/mais/metas/${id}`);
                }}
              >
                Editar meta
              </LinhaAcao>
            </div>
          </>
        )}
      </BottomSheet>

      <MovimentoSheet pedido={movimento} ciclo={ciclo} onFechar={() => setMovimento(null)} onConfirmar={(m, v) => void confirmarMovimento(m, v)} />

      <MetaEconomiaSheet
        aberto={editarEconomia}
        atual={config.metaEconomia}
        rendaCentavos={orcamento.receitasCentavos}
        onFechar={() => setEditarEconomia(false)}
        onSalvar={(m) => void salvarEconomia(m)}
      />
    </Pagina>
  );
}
