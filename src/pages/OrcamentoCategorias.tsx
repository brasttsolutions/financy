import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { IconeCategoria } from '../components/IconeCategoria';
import { Pagina } from '../components/layout/Pagina';
import { Divisao503020 } from '../components/orcamento/Divisao503020';
import { LimiteSheet } from '../components/orcamento/LimiteSheet';
import { useAvisos } from '../components/ui/Avisos';
import { Progresso } from '../components/ui/Progresso';
import { Segmentado } from '../components/ui/Segmentado';
import { aplicarLimites, definirOrcamentoCategoria, restaurarCategorias } from '../db/categorias';
import { db } from '../db/db';
import type { Centavos, DataISO } from '../db/tipos';
import { useCategorias, useContexto, useDiaAtual, useOrcamento } from '../hooks/useDados';
import { cicloDe } from '../lib/ciclo';
import { formatarBRL } from '../lib/dinheiro';
import { rotuloFimCiclo } from '../lib/inicio';
import {
  ciclosParaMedia,
  divisao503020,
  mediasPorCategoria,
  montarOrcamento,
  sugestaoDeLimite,
  textoSituacaoLimite,
  type EstadoLimite,
  type LinhaOrcamento,
} from '../lib/orcamentoCategorias';

type Aba = 'categorias' | '503020';

const ABAS: { valor: Aba; rotulo: string }[] = [
  { valor: 'categorias', rotulo: 'Categorias' },
  { valor: '503020', rotulo: '50/30/20' },
];

const COR_ESTADO: Record<EstadoLimite, string> = {
  semLimite: 'text-texto-suave',
  ok: 'text-texto-suave',
  atencao: 'text-atencao-texto',
  estourado: 'text-perigo-texto',
};

function LinhaCategoria({ linha: l, onAbrir }: { linha: LinhaOrcamento; onAbrir: (l: LinhaOrcamento) => void }) {
  const gasto = formatarBRL(l.gastoCentavos);
  const comLimite = l.limiteCentavos !== undefined;
  const pendente = l.pendenteCentavos > 0 ? `${formatarBRL(l.pendenteCentavos)} a pagar` : undefined;
  const detalhe = comLimite
    ? [`de ${formatarBRL(l.limiteCentavos ?? 0)}`, pendente].filter(Boolean).join(' · ')
    : ['Sem limite', l.mediaCentavos ? `média ${formatarBRL(l.mediaCentavos)}` : undefined].filter(Boolean).join(' · ');
  const situacao = comLimite ? textoSituacaoLimite(l) : undefined;
  const rotulo = [l.categoria.nome, `${gasto} neste ciclo`, detalhe, situacao].filter(Boolean).join(', ');

  return (
    <button
      type="button"
      onClick={() => onAbrir(l)}
      aria-label={rotulo}
      className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-preenchimento"
    >
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-preenchimento">
        <IconeCategoria icone={l.categoria.icone} tamanho={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-corpo">{l.categoria.nome}</span>
          <span className={`shrink-0 text-corpo whitespace-nowrap tabular-nums ${l.estado === 'estourado' ? 'text-perigo-texto' : ''}`}>
            {gasto}
          </span>
        </span>
        <span className="flex items-baseline justify-between gap-3 text-nota">
          <span className="truncate text-texto-suave tabular-nums">{detalhe}</span>
          {situacao && <span className={`shrink-0 whitespace-nowrap tabular-nums ${COR_ESTADO[l.estado]}`}>{situacao}</span>}
        </span>
        {comLimite && (
          <Progresso
            gastoCentavos={l.gastoCentavos}
            limiteCentavos={l.limiteCentavos ?? 0}
            atencao={l.estado === 'atencao'}
            rotulo={`${gasto} de ${formatarBRL(l.limiteCentavos ?? 0)}`}
            className="mt-2"
          />
        )}
      </span>
      {!comLimite && <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-texto-suave" />}
    </button>
  );
}

/** Limite por categoria no ciclo (com alertas em 80% e 100%), sugestão pela média e a visão 50/30/20. */
export default function OrcamentoCategorias() {
  const hoje = useDiaAtual();
  const contexto = useContexto();
  const orcamento = useOrcamento();
  const transacoes = useLiveQuery(() => db.transacoes.toArray());
  const categorias = useCategorias();
  const [parametros, setParametros] = useSearchParams();
  const aba: Aba = parametros.get('ver') === '503020' ? '503020' : 'categorias';
  const [aberta, setAberta] = useState<LinhaOrcamento | null>(null);
  const { mostrar } = useAvisos();

  const historico = useMemo(() => {
    if (!transacoes || !contexto) return undefined;
    const primeira = transacoes.reduce<DataISO | undefined>((menor, t) => (menor === undefined || t.data < menor ? t.data : menor), undefined);
    const opcoes = { feriadosLocais: contexto.feriadosLocais, recebimentosSalario: contexto.recebimentosSalario };
    const ciclos = ciclosParaMedia(contexto.ciclo, primeira, (d) => cicloDe(d, contexto.config.ciclo, opcoes));
    return { ciclos: ciclos.length, medias: mediasPorCategoria(transacoes, ciclos) };
  }, [transacoes, contexto]);

  const dados = useMemo(
    () => (categorias && transacoes && contexto && historico ? montarOrcamento(categorias, transacoes, contexto.ciclo, historico.medias) : undefined),
    [categorias, transacoes, contexto, historico],
  );

  if (!dados || !contexto || !orcamento || !categorias || !transacoes || !historico) {
    return <Pagina titulo="Orçamento" voltar />;
  }

  const fimCiclo = rotuloFimCiclo(contexto.ciclo.fim, hoje);
  const sugestoes = new Map<number, Centavos>(
    dados.semLimite.filter((l) => (l.mediaCentavos ?? 0) > 0).map((l) => [l.categoria.id, sugestaoDeLimite(l.mediaCentavos ?? 0)]),
  );

  async function salvarLimite(linha: LinhaOrcamento, valores: { limiteCentavos: Centavos; essencial: boolean }) {
    setAberta(null);
    const anterior = await definirOrcamentoCategoria(db, linha.categoria.id, valores);
    const tinha = (anterior.orcamentoMensalCentavos ?? 0) > 0;
    const mensagem =
      valores.limiteCentavos > 0
        ? `Limite de ${linha.categoria.nome}: ${formatarBRL(valores.limiteCentavos)}`
        : tinha
          ? `Limite de ${linha.categoria.nome} removido`
          : `${linha.categoria.nome} atualizada`;
    mostrar({ mensagem, duracaoMs: 4000, acao: { rotulo: 'Desfazer', executar: () => restaurarCategorias(db, [anterior]) } });
  }

  async function usarSugestoes() {
    const anteriores = await aplicarLimites(db, sugestoes);
    if (anteriores.length === 0) return;
    mostrar({
      mensagem: `Limites definidos em ${anteriores.length} ${anteriores.length === 1 ? 'categoria' : 'categorias'}`,
      duracaoMs: 4000,
      acao: { rotulo: 'Desfazer', executar: () => restaurarCategorias(db, anteriores) },
    });
  }

  const resumo = `Gastou ${formatarBRL(dados.gastoComLimiteCentavos)} de ${formatarBRL(dados.totalLimitesCentavos)}`;

  return (
    <Pagina titulo="Orçamento" voltar>
      <div className="flex flex-col gap-7">
        <Segmentado
          rotulo="Mostrar"
          ocultarRotulo
          nome="visao-orcamento"
          opcoes={ABAS}
          valor={aba}
          onChange={(ver) => setParametros(ver === '503020' ? { ver } : {}, { replace: true })}
        />

        {aba === '503020' ? (
          <Divisao503020
            divisao={divisao503020(categorias, transacoes, contexto.ciclo, orcamento.receitasCentavos, orcamento.economiaCentavos)}
            fimCiclo={fimCiclo}
          />
        ) : (
          <>
            {dados.comLimite.length > 0 ? (
              <section aria-label="Resumo dos limites" className="rounded-2xl bg-superficie px-4 pt-3.5 pb-4">
                <p className="text-nota text-texto-suave">Categorias com limite · ciclo {fimCiclo}</p>
                <p className="mt-0.5 text-titulo font-semibold tabular-nums">{formatarBRL(dados.gastoComLimiteCentavos)}</p>
                <Progresso
                  className="mt-2.5"
                  gastoCentavos={dados.gastoComLimiteCentavos}
                  limiteCentavos={dados.totalLimitesCentavos}
                  atencao={dados.gastoComLimiteCentavos * 5 >= dados.totalLimitesCentavos * 4}
                  rotulo={resumo}
                />
                <p className="mt-2 text-nota text-texto-suave">de {formatarBRL(dados.totalLimitesCentavos)} em limites</p>
              </section>
            ) : (
              <p className="px-1 text-subtitulo text-texto-suave">
                Toque numa categoria para dar um limite ao ciclo. O app avisa quando ela chegar a 80% e quando passar do limite.
              </p>
            )}

            {sugestoes.size > 0 && (
              <div className="grupo">
                <button
                  type="button"
                  onClick={() => void usarSugestoes()}
                  className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left active:bg-preenchimento"
                >
                  <Sparkles size={22} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-marca" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-corpo text-marca">Definir limites pela média</span>
                    <span className="block text-nota text-texto-suave">
                      {sugestoes.size} {sugestoes.size === 1 ? 'categoria sem limite' : 'categorias sem limite'} · média de {historico.ciclos}{' '}
                      {historico.ciclos === 1 ? 'ciclo' : 'ciclos'}
                    </span>
                  </span>
                </button>
              </div>
            )}

            {dados.comLimite.length > 0 && (
              <section aria-labelledby="titulo-com-limite" className="flex flex-col gap-2">
                <h2 id="titulo-com-limite" className="ml-1 text-titulo font-semibold">
                  Com limite
                </h2>
                <div className="grupo [--grupo-recuo:60px]">
                  {dados.comLimite.map((l) => (
                    <LinhaCategoria key={l.categoria.id} linha={l} onAbrir={setAberta} />
                  ))}
                </div>
              </section>
            )}

            <section aria-labelledby="titulo-sem-limite" className="flex flex-col gap-2">
              <h2 id="titulo-sem-limite" className="ml-1 text-titulo font-semibold">
                Sem limite
              </h2>
              {dados.semLimite.length === 0 ? (
                <p className="rounded-2xl bg-superficie px-4 py-3.5 text-subtitulo text-texto-suave">Todas as categorias têm limite.</p>
              ) : (
                <div className="grupo [--grupo-recuo:60px]">
                  {dados.semLimite.map((l) => (
                    <LinhaCategoria key={l.categoria.id} linha={l} onAbrir={setAberta} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <LimiteSheet
        linha={aberta}
        ciclosDaMedia={historico.ciclos}
        onFechar={() => setAberta(null)}
        onSalvar={(l, v) => void salvarLimite(l, v)}
      />
    </Pagina>
  );
}
