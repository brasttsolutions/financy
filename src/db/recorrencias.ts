import type { FinancyDB } from './db';
import { carregarContexto } from './orcamentoAtual';
import type { Centavos, DataISO, FormaPagamento, Frequencia, Recorrencia, RegraCiclo, Transacao } from './tipos';
import { hojeISO, menorData, partesData, somarDias, ultimoDiaDoMes } from '../lib/datas';
import { criarCalendario } from '../lib/diasUteis';
import { dataDeCompetencia } from '../lib/orcamento';
import { datasDaRecorrencia, janelaDeGeracao, lancamentoDaRecorrencia } from '../lib/recorrencias';

// Contas fixas e receitas que se repetem: cadastro e geração dos lançamentos pendentes de cada ciclo.

/** O que o formulário de conta fixa produz. */
export interface DadosRecorrencia {
  tipo: 'receita' | 'despesa';
  valorCentavos: Centavos;
  valorVariavel: boolean;
  descricao: string;
  categoriaId?: number;
  contaId?: number;
  formaPagamento: FormaPagamento;
  frequencia: Frequencia;
  diaDoMes?: number;
  /** Mensal: N-ésimo dia útil (1 a 10). */
  diaUtil?: number;
  diaDaSemana?: number;
  mes?: number;
  inicio: DataISO;
  fim?: DataISO;
  ativa: boolean;
}

/** Até o 10º dia útil: todo mês tem pelo menos isso, em qualquer calendário. */
export const MAX_DIA_UTIL = 10;

function dataValida(data: DataISO | undefined): data is DataISO {
  if (data === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const { ano, mes, dia } = partesData(data);
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= ultimoDiaDoMes(ano, mes);
}

function inteiroEntre(n: number | undefined, min: number, max: number): boolean {
  return n !== undefined && Number.isInteger(n) && n >= min && n <= max;
}

/** Lista de problemas, em pt-BR. Vazia = válido. */
export function validarRecorrencia(d: DadosRecorrencia): string[] {
  const erros: string[] = [];
  if (!Number.isInteger(d.valorCentavos) || d.valorCentavos <= 0) erros.push('Informe um valor maior que zero.');
  if (d.categoriaId === undefined) erros.push('Escolha uma categoria.');
  switch (d.frequencia) {
    case 'mensal':
      if (d.diaUtil !== undefined ? !inteiroEntre(d.diaUtil, 1, MAX_DIA_UTIL) : !inteiroEntre(d.diaDoMes, 1, 31)) {
        erros.push('Escolha o dia.');
      }
      break;
    case 'semanal':
      if (!inteiroEntre(d.diaDaSemana, 0, 6)) erros.push('Escolha o dia da semana.');
      break;
    case 'anual':
      if (!inteiroEntre(d.mes, 1, 12)) erros.push('Escolha o mês.');
      else if (!inteiroEntre(d.diaDoMes, 1, 31)) erros.push('Escolha o dia.');
      break;
  }
  if (!dataValida(d.inicio)) erros.push('Data de início inválida.');
  else if (d.fim !== undefined && (!dataValida(d.fim) || d.fim < d.inicio)) erros.push('O fim precisa ser depois do início.');
  return erros;
}

/** Campos do formulário a partir de uma recorrência salva (para editar). */
export function dadosDaRecorrencia(r: Recorrencia): DadosRecorrencia {
  return {
    tipo: r.tipo,
    valorCentavos: r.valorCentavos,
    valorVariavel: r.valorVariavel,
    descricao: r.descricao,
    categoriaId: r.categoriaId,
    contaId: r.contaId,
    formaPagamento: r.formaPagamento,
    frequencia: r.frequencia,
    diaDoMes: r.diaDoMes,
    diaUtil: r.diaUtil,
    diaDaSemana: r.diaDaSemana,
    mes: r.mes,
    inicio: r.inicio,
    fim: r.fim,
    ativa: r.ativa,
  };
}

/** Só os campos de dia que valem para a frequência escolhida. */
function regraDosDados(d: DadosRecorrencia): Pick<Recorrencia, 'diaDoMes' | 'diaUtil' | 'diaDaSemana' | 'mes'> {
  switch (d.frequencia) {
    case 'mensal':
      return d.diaUtil !== undefined ? { diaUtil: d.diaUtil } : { diaDoMes: d.diaDoMes };
    case 'semanal':
      return { diaDaSemana: d.diaDaSemana };
    case 'anual':
      return { mes: d.mes, diaDoMes: d.diaDoMes };
  }
}

/** O ciclo começa no dia do salário: N-ésimo dia útil (mantendo as opções atuais) ou dia fixo. */
function regraCicloDoSalario(d: DadosRecorrencia, atual: RegraCiclo | undefined): RegraCiclo {
  if (d.diaUtil !== undefined) {
    return {
      tipo: 'diaUtil',
      n: d.diaUtil,
      sabadoConta: atual?.tipo === 'diaUtil' ? atual.sabadoConta : true,
      antecipacaoMaxDias: atual?.tipo === 'diaUtil' ? atual.antecipacaoMaxDias : 7,
    };
  }
  return { tipo: 'diaFixo', dia: d.diaDoMes ?? 1 };
}

/**
 * Cria (sem `id`) ou atualiza a recorrência e gera o que faltar. Ao editar, as pendentes que vencem de hoje
 * em diante são refeitas com os dados novos; as pagas e as atrasadas ficam como estão. Salário mensal ativo
 * define a regra do ciclo.
 */
export async function salvarRecorrencia(
  db: FinancyDB,
  d: DadosRecorrencia,
  id?: number,
  agora: Date = new Date(),
): Promise<number> {
  const erros = validarRecorrencia(d);
  if (erros.length > 0) throw new Error(erros.join(' '));
  const hoje = hojeISO(agora);

  const salvo = await db.transaction('rw', [db.recorrencias, db.transacoes, db.categorias, db.config], async () => {
    const categoria = d.categoriaId !== undefined ? await db.categorias.get(d.categoriaId) : undefined;
    const ehSalario = d.tipo === 'receita' && categoria?.ehSalario === true;
    const campos: Omit<Recorrencia, 'id'> = {
      tipo: d.tipo,
      valorCentavos: d.valorCentavos,
      valorVariavel: d.valorVariavel,
      descricao: d.descricao.trim(),
      categoriaId: d.categoriaId ?? 0,
      contaId: d.contaId,
      formaPagamento: d.formaPagamento,
      frequencia: d.frequencia,
      ...regraDosDados(d),
      ehSalario,
      inicio: d.inicio,
      fim: d.fim,
      ativa: d.ativa,
    };

    let idSalvo: number;
    if (id === undefined) {
      idSalvo = await db.recorrencias.add(campos);
    } else {
      const atual = await db.recorrencias.get(id);
      if (!atual) throw new Error('Conta fixa não encontrada.');
      await db.transacoes
        .where('recorrenciaId')
        .equals(id)
        .filter((t) => !t.pago && dataDeCompetencia(t) >= hoje)
        .delete();
      // Volta a gerar a partir de hoje; o que já existe (pago ou atrasado) não é duplicado.
      const geradoAte = atual.geradoAte !== undefined ? menorData(atual.geradoAte, somarDias(hoje, -1)) : undefined;
      await db.recorrencias.put({ ...campos, id, ...(geradoAte !== undefined ? { geradoAte } : {}) });
      idSalvo = id;
    }

    if (ehSalario && d.ativa && d.frequencia === 'mensal') {
      const config = await db.config.get(1);
      await db.config.update(1, { ciclo: regraCicloDoSalario(d, config?.ciclo) });
    }
    return idSalvo;
  });

  await gerarLancamentosRecorrentes(db, agora);
  return salvo;
}

export interface RecorrenciaExcluida {
  recorrencia: Recorrencia;
  pendentes: Transacao[];
}

/** Exclui a recorrência e os lançamentos pendentes dela (os pagos ficam no extrato). Devolve tudo para "Desfazer". */
export async function excluirRecorrencia(db: FinancyDB, id: number): Promise<RecorrenciaExcluida | undefined> {
  return db.transaction('rw', db.recorrencias, db.transacoes, async () => {
    const recorrencia = await db.recorrencias.get(id);
    if (!recorrencia) return undefined;
    const pendentes = await db.transacoes
      .where('recorrenciaId')
      .equals(id)
      .filter((t) => !t.pago)
      .toArray();
    await db.transacoes.bulkDelete(pendentes.map((t) => t.id));
    await db.recorrencias.delete(id);
    return { recorrencia, pendentes };
  });
}

export async function restaurarRecorrencia(db: FinancyDB, excluida: RecorrenciaExcluida): Promise<void> {
  await db.transaction('rw', db.recorrencias, db.transacoes, async () => {
    await db.recorrencias.put(excluida.recorrencia);
    await db.transacoes.bulkPut(excluida.pendentes);
  });
}

/**
 * Gera os lançamentos pendentes do ciclo atual (e dos próximos 7 dias) de cada recorrência ativa.
 * Idempotente: continua de `geradoAte` e nunca cria duas vezes o mesmo vencimento. Devolve quantos criou.
 */
export async function gerarLancamentosRecorrentes(db: FinancyDB, agora: Date = new Date()): Promise<number> {
  const { ciclo, hoje, feriadosLocais, config } = await carregarContexto(db, agora);
  const sabadoUtil = config.ciclo.tipo === 'diaUtil' ? config.ciclo.sabadoConta : true;
  const calendarios = {
    receita: criarCalendario('salario', { sabadoUtil, feriadosLocais }),
    despesa: criarCalendario('bancario', { feriadosLocais }),
  };

  return db.transaction('rw', db.recorrencias, db.transacoes, async () => {
    let criados = 0;
    for (const r of await db.recorrencias.toArray()) {
      if (!r.ativa) continue;
      const janela = janelaDeGeracao(r, ciclo, hoje);
      if (!janela) continue;
      const existentes = new Set(
        (await db.transacoes.where('recorrenciaId').equals(r.id).toArray()).map((t) => dataDeCompetencia(t)),
      );
      const novos = datasDaRecorrencia(r, janela.inicio, janela.fim, calendarios[r.tipo])
        .filter((data) => !existentes.has(data))
        .map((data) => lancamentoDaRecorrencia(r, data, agora.getTime()));
      if (novos.length > 0) await db.transacoes.bulkAdd(novos);
      criados += novos.length;
      await db.recorrencias.update(r.id, { geradoAte: janela.fim });
    }
    return criados;
  });
}
