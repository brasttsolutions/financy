import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { EscolherReservaSheet } from '../components/investir/EscolherReservaSheet';
import { GuiaInvestir } from '../components/investir/GuiaInvestir';
import { Mercado, type EstadoBusca } from '../components/investir/Mercado';
import { ProximoPasso } from '../components/investir/ProximoPasso';
import { Simulador } from '../components/investir/Simulador';
import { Pagina } from '../components/layout/Pagina';
import { useAvisos } from '../components/ui/Avisos';
import { db } from '../db/db';
import { atualizarIndicadores, lerIndicadores } from '../db/indicadores';
import { pedidoMetaReserva } from '../db/metas';
import type { DataISO } from '../db/tipos';
import { atualizarConfig } from '../hooks/useConfig';
import { useContexto, useMetas, useOrcamento, useRecorrencias } from '../hooks/useDados';
import { cicloDe } from '../lib/ciclo';
import { gastoEssencialMedio, guardaPorMes, proximoPasso, sobraMedia } from '../lib/investir';
import { precisaAtualizar } from '../lib/mercado';
import { planoDoCiclo } from '../lib/metas';
import { metaEconomiaDoCiclo, resolverMetaEconomia } from '../lib/orcamento';
import { ciclosParaMedia } from '../lib/orcamentoCategorias';

/** `#/mais/investir`: o próximo passo com os dados do usuário, taxas e cotações do dia, simulador e guia. */
export default function Investir() {
  const contexto = useContexto();
  const orcamento = useOrcamento();
  const metas = useMetas();
  const recorrencias = useRecorrencias();
  // Todas as categorias (arquivadas também): o gasto antigo nelas continua contando.
  const categorias = useLiveQuery(() => db.categorias.toArray());
  const transacoes = useLiveQuery(() => db.transacoes.toArray());
  const indicadores = useLiveQuery(() => lerIndicadores(db));
  const navigate = useNavigate();
  const { mostrar } = useAvisos();
  const [estado, setEstado] = useState<EstadoBusca>('ocioso');
  const [escolher, setEscolher] = useState(false);
  const buscando = useRef(false);

  async function atualizar() {
    if (buscando.current) return;
    if (!navigator.onLine) {
      setEstado('semConexao');
      return;
    }
    buscando.current = true;
    setEstado('buscando');
    try {
      const { falhas } = await atualizarIndicadores(db);
      setEstado(falhas.length === 0 ? 'ocioso' : navigator.onLine ? 'falhou' : 'semConexao');
    } finally {
      buscando.current = false;
    }
  }

  // A rede só é usada aqui: ao abrir a tela, se faltar valor ou o mais velho tiver mais de 15 minutos.
  useEffect(() => {
    let ativo = true;
    void lerIndicadores(db).then((guardados) => {
      if (ativo && precisaAtualizar(guardados, Date.now())) void atualizar();
    });
    return () => {
      ativo = false;
    };
  }, []);

  const dados = useMemo(() => {
    if (!contexto || !orcamento || !metas || !recorrencias || !categorias || !transacoes) return undefined;
    const { config, ciclo, hoje } = contexto;
    const opcoes = { feriadosLocais: contexto.feriadosLocais, recebimentosSalario: contexto.recebimentosSalario };
    const primeiraData = transacoes.reduce<DataISO | undefined>((menor, t) => (menor === undefined || t.data < menor ? t.data : menor), undefined);
    const ciclos = ciclosParaMedia(ciclo, primeiraData, (d) => cicloDe(d, config.ciclo, opcoes));
    const essencial = gastoEssencialMedio(categorias, transacoes, ciclos, recorrencias, hoje);
    const metaReserva = metas.find((m) => m.id === config.metaReservaId);
    const guarda = guardaPorMes({
      planoMetaCentavos: metaReserva ? planoDoCiclo(metaReserva, ciclo) : undefined,
      metaEconomiaCentavos: resolverMetaEconomia(metaEconomiaDoCiclo(config, ciclo), orcamento.receitasCentavos),
      sobraMediaCentavos: sobraMedia(transacoes, ciclos),
    });
    return { passo: proximoPasso(essencial, metaReserva, guarda), metaReserva, guarda };
  }, [contexto, orcamento, metas, recorrencias, categorias, transacoes]);

  if (!dados || !contexto || !metas || indicadores === undefined) return null; // carregando

  const { passo, metaReserva, guarda } = dados;

  function criarMeta() {
    if (passo.estado === 'semDados') return;
    navigate('/mais/metas/nova', { state: pedidoMetaReserva(passo.idealCentavos, guarda?.centavos) });
  }

  async function escolherReserva(id: number | undefined) {
    setEscolher(false);
    const anterior = contexto?.config.metaReservaId;
    if (id === anterior) return;
    await atualizarConfig({ metaReservaId: id });
    const nome = metas?.find((m) => m.id === id)?.nome;
    mostrar({
      mensagem: nome ? `Reserva: ${nome}` : 'Sem meta de reserva',
      duracaoMs: 4000,
      acao: { rotulo: 'Desfazer', executar: () => atualizarConfig({ metaReservaId: anterior }) },
    });
  }

  return (
    <Pagina titulo="Investir" voltar>
      <p className="-mt-2 mb-6 px-1 text-nota text-texto-suave">Educação financeira geral, não é recomendação personalizada de investimento.</p>
      <div className="flex flex-col gap-8">
        <ProximoPasso passo={passo} metaReserva={metaReserva} onCriarMeta={criarMeta} onEscolherMeta={() => setEscolher(true)} />
        <Mercado indicadores={indicadores} estado={estado} agoraMs={Date.now()} hoje={contexto.hoje} onAtualizar={() => void atualizar()} />
        <Simulador cdi={indicadores.find((i) => i.id === 'cdi')} sugestaoCentavos={guarda?.centavos} />
        <GuiaInvestir />
      </div>

      <EscolherReservaSheet
        aberto={escolher}
        metas={metas}
        escolhidaId={metaReserva?.id}
        onFechar={() => setEscolher(false)}
        onEscolher={(id) => void escolherReserva(id)}
      />
    </Pagina>
  );
}
