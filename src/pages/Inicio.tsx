import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { ItemTransacao } from '../components/extrato/ItemTransacao';
import { useAcoesLancamento } from '../components/extrato/useAcoesLancamento';
import { Heroi } from '../components/inicio/Heroi';
import { LembreteBackup } from '../components/inicio/LembreteBackup';
import { LimitesCategorias } from '../components/inicio/LimitesCategorias';
import { Periodos } from '../components/inicio/Periodos';
import { ProximasContas } from '../components/inicio/ProximasContas';
import { SaldoContas } from '../components/inicio/SaldoContas';
import { SobraCiclo } from '../components/inicio/SobraCiclo';
import { UltimosDias } from '../components/inicio/UltimosDias';
import { db } from '../db/db';
import { useCategorias, useContas, useDiaAtual, useOrcamento } from '../hooks/useDados';
import { formatarDataLonga } from '../lib/datas';
import { criarCalendario } from '../lib/diasUteis';
import { estadoDoHeroi, gastosPorDia, proximasContas, saldosDasContas } from '../lib/inicio';
import { montarOrcamento } from '../lib/orcamentoCategorias';

/**
 * Início: quanto posso gastar hoje (número grande + ritmo), semana e ciclo, sobra do ciclo passado, saldo,
 * contas a vencer, categorias perto do limite, últimos 7 dias e os lançamentos de hoje. Tudo vem de consultas ao vivo: lançar algo atualiza na hora.
 */
export default function Inicio() {
  const hoje = useDiaAtual();
  const orcamento = useOrcamento();
  const transacoes = useLiveQuery(() => db.transacoes.toArray());
  const feriados = useLiveQuery(() => db.feriados.toArray());
  const contas = useContas();
  const categorias = useCategorias();

  const mapaCategorias = useMemo(() => new Map((categorias ?? []).map((c) => [c.id, c])), [categorias]);
  const acoes = useAcoesLancamento(mapaCategorias);
  const calendario = useMemo(() => (feriados ? criarCalendario('bancario', { feriadosLocais: feriados }) : undefined), [feriados]);
  const contasAVencer = useMemo(
    () => (transacoes && calendario ? proximasContas(transacoes, hoje, calendario) : []),
    [transacoes, calendario, hoje],
  );
  const gastos = useMemo(() => gastosPorDia(transacoes ?? [], hoje), [transacoes, hoje]);
  const saldos = useMemo(() => saldosDasContas(contas ?? [], transacoes ?? []), [contas, transacoes]);
  const limites = useMemo(
    () =>
      orcamento && categorias && transacoes
        ? montarOrcamento(categorias, transacoes, orcamento.ciclo).comLimite.filter((l) => l.estado !== 'ok')
        : [],
    [orcamento, categorias, transacoes],
  );
  const deHoje = useMemo(
    () => (transacoes ?? []).filter((t) => t.data === hoje).sort((a, b) => b.criadoEm - a.criadoEm),
    [transacoes, hoje],
  );

  // Dados locais chegam em milissegundos: sem tela de esqueleto.
  if (!orcamento || !transacoes || !contas || !categorias || !calendario) return null;

  const estado = estadoDoHeroi(orcamento);
  const variasContas = contas.length > 1;

  return (
    <div className="flex flex-col gap-7 pt-4">
      <p className="text-subtitulo font-medium text-texto-suave">{formatarDataLonga(hoje)}</p>

      <Heroi estado={estado} orcamento={orcamento} />

      {estado !== 'semRenda' && <Periodos orcamento={orcamento} hoje={hoje} />}

      <LembreteBackup transacoes={transacoes} />

      <SobraCiclo orcamento={orcamento} />

      <SaldoContas contas={contas} porConta={saldos.porConta} totalCentavos={saldos.totalCentavos} />

      <ProximasContas contas={contasAVencer} categorias={mapaCategorias} hoje={hoje} onAbrir={acoes.abrir} />

      <LimitesCategorias linhas={limites} />

      <UltimosDias gastos={gastos} idealCentavos={orcamento.hoje.limiteIdealCentavos} hoje={hoje} />

      <section aria-labelledby="titulo-lancamentos-hoje" className="flex flex-col gap-2">
        <h2 id="titulo-lancamentos-hoje" className="ml-1 text-titulo font-semibold">
          Hoje
        </h2>
        {deHoje.length === 0 ? (
          <p className="rounded-2xl bg-superficie px-4 py-3.5 text-subtitulo text-texto-suave">Nenhum lançamento hoje.</p>
        ) : (
          <div>
            {deHoje.map((t, i) => (
              <ItemTransacao
                key={t.id}
                transacao={t}
                categoria={t.categoriaId !== undefined ? mapaCategorias.get(t.categoriaId) : undefined}
                nomeConta={variasContas && t.contaId !== undefined ? contas.find((c) => c.id === t.contaId)?.nome : undefined}
                onAbrirAcoes={acoes.abrir}
                onEditar={acoes.editar}
                onExcluir={acoes.pedirExclusao}
                primeira={i === 0}
                ultima={i === deHoje.length - 1}
              />
            ))}
          </div>
        )}
      </section>

      {acoes.paineis}
    </div>
  );
}
