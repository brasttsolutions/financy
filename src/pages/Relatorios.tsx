import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Pagina } from '../components/layout/Pagina';
import { Comparacao } from '../components/relatorios/Comparacao';
import { EntradasSaidas } from '../components/relatorios/EntradasSaidas';
import { MaioresDespesas } from '../components/relatorios/MaioresDespesas';
import { ParaOndeFoi } from '../components/relatorios/ParaOndeFoi';
import { SaldoNoCiclo } from '../components/relatorios/SaldoNoCiclo';
import { SeletorCiclo } from '../components/relatorios/SeletorCiclo';
import { TaxaEconomia } from '../components/relatorios/TaxaEconomia';
import { db } from '../db/db';
import type { DataISO } from '../db/tipos';
import { useCategorias, useContas, useContexto, useDiaAtual } from '../hooks/useDados';
import { cicloDe } from '../lib/ciclo';
import { formatarDataBR, somarDias } from '../lib/datas';
import { FILTROS_PADRAO, type FiltrosExtrato } from '../lib/extrato';
import {
  cicloEscolhido,
  compararComAnterior,
  gastosPorCategoriaNoPeriodo,
  historicoDeCiclos,
  maioresDespesas,
  rotuloCiclo,
  saldoPorDia,
  taxaDeEconomia,
  totaisDoPeriodo,
  type FatiaCategoria,
} from '../lib/relatorios';

const diaMes = (data: DataISO) => formatarDataBR(data).slice(0, 5);

/** Para onde foi o dinheiro no ciclo escolhido (`?ciclo=`), comparado ao anterior e aos últimos 12 ciclos. */
export default function Relatorios() {
  const hoje = useDiaAtual();
  const contexto = useContexto();
  const transacoes = useLiveQuery(() => db.transacoes.toArray());
  const categorias = useCategorias();
  const contas = useContas();
  const [parametros, setParametros] = useSearchParams();
  const navigate = useNavigate();
  const pedido = parametros.get('ciclo');

  const dados = useMemo(() => {
    if (!contexto || !transacoes || !categorias || !contas) return undefined;
    const opcoes = { feriadosLocais: contexto.feriadosLocais, recebimentosSalario: contexto.recebimentosSalario };
    const cicloDaData = (data: DataISO) => cicloDe(data, contexto.config.ciclo, opcoes);
    const primeiraData = transacoes.reduce<DataISO | undefined>((menor, t) => (menor === undefined || t.data < menor ? t.data : menor), undefined);
    const ciclo = cicloEscolhido(pedido, contexto.ciclo, primeiraData, cicloDaData);
    const anterior = cicloDaData(somarDias(ciclo.inicio, -1));
    const totais = totaisDoPeriodo(transacoes, ciclo);
    return {
      primeiraData,
      ciclo,
      anterior,
      emAndamento: ciclo.inicio === contexto.ciclo.inicio,
      temAnterior: primeiraData !== undefined && anterior.fim >= primeiraData,
      totais,
      taxa: taxaDeEconomia(totais),
      fatias: gastosPorCategoriaNoPeriodo(categorias, transacoes, ciclo),
      comparacao: compararComAnterior(categorias, transacoes, ciclo, anterior, hoje, primeiraData),
      maiores: maioresDespesas(transacoes, ciclo),
      historico: historicoDeCiclos(transacoes, ciclo, primeiraData, cicloDaData),
      saldo: saldoPorDia(contas, transacoes, ciclo, hoje),
      mapaCategorias: new Map(categorias.map((c) => [c.id, c])),
    };
  }, [contexto, transacoes, categorias, contas, pedido, hoje]);

  if (!dados) return <Pagina titulo="Relatórios" />;

  if (dados.primeiraData === undefined) {
    return (
      <Pagina titulo="Relatórios">
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <p className="text-subtitulo text-texto-suave">Os relatórios aparecem depois dos primeiros lançamentos.</p>
          <Link to="/novo" className="flex min-h-11 items-center rounded-full bg-preenchimento px-5 text-subtitulo font-medium active:opacity-60">
            Fazer o primeiro lançamento
          </Link>
        </div>
      </Pagina>
    );
  }

  const { ciclo, anterior } = dados;
  const irPara = (inicio: DataISO | undefined) => setParametros(inicio ? { ciclo: inicio } : {}, { replace: true });
  const proximoInicio = somarDias(ciclo.fim, 1);
  const detalhe = `${diaMes(ciclo.inicio)} a ${diaMes(ciclo.fim)}${dados.emAndamento ? ' · em andamento' : ''}`;

  function abrirCategoria(f: FatiaCategoria) {
    if (!f.categoria) return;
    const filtros: FiltrosExtrato = {
      ...FILTROS_PADRAO,
      periodo: dados?.emAndamento ? { tipo: 'cicloAtual' } : { tipo: 'personalizado', inicio: ciclo.inicio, fim: ciclo.fim },
      tipo: 'despesa',
      categoriaId: f.categoria.id,
    };
    navigate('/extrato', { state: { filtros } });
  }

  return (
    <Pagina titulo="Relatórios">
      <div className="flex flex-col gap-7">
        <SeletorCiclo
          rotulo={rotuloCiclo(ciclo)}
          detalhe={detalhe}
          onAnterior={dados.temAnterior ? () => irPara(anterior.inicio) : undefined}
          onProximo={
            dados.emAndamento ? undefined : () => irPara(proximoInicio >= (contexto?.ciclo.inicio ?? '') ? undefined : proximoInicio)
          }
        />
        <TaxaEconomia totais={dados.totais} taxa={dados.taxa} />
        <ParaOndeFoi fatias={dados.fatias} onAbrir={abrirCategoria} />
        <SaldoNoCiclo key={`saldo-${ciclo.inicio}`} pontos={dados.saldo} ciclo={ciclo} hoje={hoje} />
        <Comparacao comparacao={dados.comparacao} />
        <MaioresDespesas transacoes={dados.maiores} categorias={dados.mapaCategorias} />
        <EntradasSaidas key={`historico-${ciclo.inicio}`} ciclos={dados.historico} />
      </div>
    </Pagina>
  );
}
