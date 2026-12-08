import type { FinancyDB } from './db';
import { CONFIG_PADRAO } from './seed';
import type { Centavos, Config, DataISO, Feriado, Meta, Transacao } from './tipos';
import { cicloDe, type Periodo } from '../lib/ciclo';
import { hojeISO, somarDias } from '../lib/datas';
import { efeitoDasMetas } from '../lib/metas';
import {
  calcularOrcamento,
  centavosDoCiclo,
  dataDeCompetencia,
  estouroParaProximoCiclo,
  metaEconomiaDoCiclo,
  type ResultadoOrcamento,
} from '../lib/orcamento';

// Liga o motor puro (src/lib/orcamento.ts) aos dados do banco.

type Ciclo = Periodo & { dias: number };

export interface ContextoFinanceiro {
  hoje: DataISO;
  config: Config;
  feriadosLocais: Feriado[];
  recebimentosSalario: DataISO[];
  ciclo: Ciclo;
  cicloAnterior: Ciclo;
}

/** Limite de ciclos percorridos para trás ao calcular estouro acumulado (10 anos). */
const MAX_CICLOS_ESTOURO = 120;

interface DadosBase {
  contexto: ContextoFinanceiro;
  transacoes: Transacao[];
  metas: Meta[];
  ehSalario: (t: Transacao) => boolean;
}

export interface OrcamentoAtual extends ResultadoOrcamento {
  /** O que sobrou do ciclo anterior (0 se estourou ou se foi o ciclo em que o uso do app começou). */
  sobraCicloAnteriorCentavos: Centavos;
}

async function carregarDados(db: FinancyDB, agora: Date): Promise<DadosBase> {
  const [config, feriadosLocais, categoriasSalario, recorrenciasSalario, transacoes, metas] = await Promise.all([
    db.config.get(1),
    db.feriados.toArray(),
    db.categorias.filter((c) => c.ehSalario === true).primaryKeys(),
    db.recorrencias.filter((r) => r.ehSalario).primaryKeys(),
    db.transacoes.toArray(),
    db.metas.toArray(),
  ]);

  const idsCategorias = new Set(categoriasSalario);
  const idsRecorrencias = new Set(recorrenciasSalario);
  const ehSalario = (t: Transacao): boolean =>
    t.tipo === 'receita' &&
    ((t.categoriaId !== undefined && idsCategorias.has(t.categoriaId)) ||
      (t.recorrenciaId !== undefined && idsRecorrencias.has(t.recorrenciaId)));

  const configEfetiva = config ?? CONFIG_PADRAO;
  const hoje = hojeISO(agora);
  const recebimentosSalario = transacoes.filter((t) => ehSalario(t) && t.pago).map((t) => t.data);
  const opcoes = { feriadosLocais, recebimentosSalario };
  const ciclo = cicloDe(hoje, configEfetiva.ciclo, opcoes);
  const cicloAnterior = cicloDe(somarDias(ciclo.inicio, -1), configEfetiva.ciclo, opcoes);

  return {
    contexto: { hoje, config: configEfetiva, feriadosLocais, recebimentosSalario, ciclo, cicloAnterior },
    transacoes,
    metas,
    ehSalario,
  };
}

export async function carregarContexto(db: FinancyDB, agora: Date = new Date()): Promise<ContextoFinanceiro> {
  return (await carregarDados(db, agora)).contexto;
}

function dentro(data: DataISO, periodo: Periodo): boolean {
  return data >= periodo.inicio && data <= periodo.fim;
}

export async function carregarOrcamento(db: FinancyDB, agora: Date = new Date()): Promise<OrcamentoAtual> {
  const { contexto, transacoes, metas, ehSalario } = await carregarDados(db, agora);
  const { config, hoje, ciclo } = contexto;
  const opcoesCiclo = { feriadosLocais: contexto.feriadosLocais, recebimentosSalario: contexto.recebimentosSalario };

  // A renda prevista entra no lugar do salário enquanto ele não for lançado no ciclo.
  // Renda prevista e reserva de segurança valem pelo histórico: mudar hoje não refaz ciclos passados.
  const receitaPrevistaExtra = (periodo: Periodo) =>
    transacoes.some((t) => ehSalario(t) && dentro(dataDeCompetencia(t), periodo))
      ? 0
      : centavosDoCiclo(config.rendaPrevistaHistorico, config.rendaMensalPrevistaCentavos, periodo);

  const calcular = (periodo: Periodo, diaDeReferencia: DataISO, estouroAnterior: number) => {
    const metasDoCiclo = efeitoDasMetas(metas, periodo);
    return calcularOrcamento({
      hoje: diaDeReferencia,
      ciclo: periodo,
      inicioSemana: config.inicioSemana,
      lancamentos: transacoes,
      receitaPrevistaExtraCentavos: receitaPrevistaExtra(periodo),
      metaEconomia: metaEconomiaDoCiclo(config, periodo),
      aportesMetasProtegidasCentavos: metasDoCiclo.reservaCentavos,
      retiradasMetasProtegidasCentavos: metasDoCiclo.retiradasCentavos,
      reservaSegurancaCentavos: centavosDoCiclo(config.reservaSegurancaHistorico, config.reservaSegurancaCentavos, periodo),
      estouroCicloAnteriorCentavos: estouroAnterior,
    });
  };

  // Estouro acumulado: só ciclos completos que começaram depois do primeiro lançamento.
  // O ciclo em que o uso do app começou fica de fora (a renda dele chegou antes do app).
  let estouro = 0;
  let anterior: ResultadoOrcamento | undefined;
  const primeiraData = transacoes.reduce<DataISO | undefined>(
    (menor, t) => (menor === undefined || t.data < menor ? t.data : menor),
    undefined,
  );
  if (primeiraData !== undefined && primeiraData < ciclo.inicio) {
    let inicio = somarDias(cicloDe(primeiraData, config.ciclo, opcoesCiclo).fim, 1);
    for (let i = 0; i < MAX_CICLOS_ESTOURO && inicio < ciclo.inicio; i++) {
      const passado = cicloDe(inicio, config.ciclo, opcoesCiclo);
      anterior = calcular(passado, passado.fim, estouro);
      estouro = estouroParaProximoCiclo(anterior);
      inicio = somarDias(passado.fim, 1);
    }
  }

  return {
    ...calcular(ciclo, hoje, estouro),
    sobraCicloAnteriorCentavos: anterior ? Math.max(0, anterior.mes.podeGastarCentavos) : 0,
  };
}
