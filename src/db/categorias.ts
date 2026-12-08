import { linhaDoOrcamento, gastosPorCategoria, textoAlerta } from '../lib/orcamentoCategorias';
import { mesmoNome, moverNaOrdem } from '../lib/ordem';
import type { FinancyDB } from './db';
import { carregarContexto } from './orcamentoAtual';
import type { Categoria, Centavos, TipoCategoria } from './tipos';

/** Limite do ciclo (0 = sem limite) e se a categoria é essencial. Devolve a categoria de antes, para o Desfazer. */
export async function definirOrcamentoCategoria(
  db: FinancyDB,
  id: number,
  { limiteCentavos, essencial }: { limiteCentavos: Centavos; essencial: boolean },
): Promise<Categoria> {
  return db.transaction('rw', db.categorias, async () => {
    const atual = await db.categorias.get(id);
    if (!atual) throw new Error('Categoria não encontrada.');
    const { orcamentoMensalCentavos: _limite, ...resto } = atual;
    await db.categorias.put(limiteCentavos > 0 ? { ...resto, essencial, orcamentoMensalCentavos: limiteCentavos } : { ...resto, essencial });
    return atual;
  });
}

/** Define limites sugeridos só nas categorias que ainda não têm limite. Devolve as que mudaram, como estavam. */
export async function aplicarLimites(db: FinancyDB, limites: Map<number, Centavos>): Promise<Categoria[]> {
  return db.transaction('rw', db.categorias, async () => {
    const anteriores: Categoria[] = [];
    for (const [id, limite] of limites) {
      const atual = await db.categorias.get(id);
      if (!atual || limite <= 0 || (atual.orcamentoMensalCentavos ?? 0) > 0) continue;
      anteriores.push(atual);
      await db.categorias.put({ ...atual, orcamentoMensalCentavos: limite });
    }
    return anteriores;
  });
}

export async function restaurarCategorias(db: FinancyDB, categorias: Categoria[]): Promise<void> {
  await db.categorias.bulkPut(categorias);
}

/** Frase do alerta da categoria no ciclo de hoje (80% ou mais do limite); `undefined` se não há o que avisar. */
export async function alertaDaCategoria(db: FinancyDB, categoriaId: number, agora: Date = new Date()): Promise<string | undefined> {
  const [categoria, contexto] = await Promise.all([db.categorias.get(categoriaId), carregarContexto(db, agora)]);
  if (!categoria?.orcamentoMensalCentavos) return undefined;
  const transacoes = await db.transacoes.where('categoriaId').equals(categoriaId).toArray();
  const gasto = gastosPorCategoria(transacoes, contexto.ciclo).get(categoriaId);
  return textoAlerta(linhaDoOrcamento(categoria, gasto));
}

/** O que o formulário de categoria edita. */
export interface DadosCategoria {
  nome: string;
  tipo: TipoCategoria;
  icone: string;
  essencial: boolean;
  /** Só receitas: o salário define o início do ciclo. */
  ehSalario: boolean;
}

const ROTULO_TIPO: Record<TipoCategoria, string> = { despesa: 'despesa', receita: 'receita' };

/** Cor guardada nas categorias novas (o visual não usa cor por categoria). */
const COR_NEUTRA = '#64748b';

export function validarCategoria(d: DadosCategoria, existentes: Categoria[], id?: number): string[] {
  if (d.nome.trim() === '') return ['Dê um nome à categoria.'];
  if (existentes.some((c) => c.id !== id && c.tipo === d.tipo && mesmoNome(c.nome, d.nome))) {
    return [`Já existe uma categoria de ${ROTULO_TIPO[d.tipo]} com esse nome.`];
  }
  return [];
}

/** Cria (no fim do seu tipo) ou edita a categoria. O tipo não muda depois de criada (os lançamentos dependem dele). */
export async function salvarCategoria(db: FinancyDB, d: DadosCategoria, id?: number): Promise<number> {
  return db.transaction('rw', db.categorias, async () => {
    const todas = await db.categorias.toArray();
    const atual = id === undefined ? undefined : todas.find((c) => c.id === id);
    if (id !== undefined && !atual) throw new Error('Categoria não encontrada.');
    const tipo = atual?.tipo ?? d.tipo;
    const problemas = validarCategoria({ ...d, tipo }, todas, id);
    if (problemas.length > 0) throw new Error(problemas.join(' '));
    const dados = { nome: d.nome.trim(), icone: d.icone, essencial: d.essencial, ehSalario: tipo === 'receita' && d.ehSalario };
    if (atual) {
      await db.categorias.put({ ...atual, ...dados });
      return atual.id;
    }
    const ordem = Math.max(-1, ...todas.filter((c) => c.tipo === tipo).map((c) => c.ordem)) + 1;
    return db.categorias.add({ ...dados, tipo, cor: COR_NEUTRA, arquivada: false, ordem } as Categoria);
  });
}

/** Tira a categoria das listas de escolha (os lançamentos continuam). Nunca a última ativa do tipo. */
export async function arquivarCategoria(db: FinancyDB, id: number): Promise<void> {
  await db.transaction('rw', db.categorias, async () => {
    const categoria = await db.categorias.get(id);
    if (!categoria) return;
    const ativas = await db.categorias.filter((c) => c.tipo === categoria.tipo && !c.arquivada).count();
    if (ativas <= 1 && !categoria.arquivada) throw new Error(`Mantenha pelo menos uma categoria de ${ROTULO_TIPO[categoria.tipo]}.`);
    await db.categorias.update(id, { arquivada: true });
  });
}

export async function reativarCategoria(db: FinancyDB, id: number): Promise<void> {
  await db.transaction('rw', db.categorias, async () => {
    const categoria = await db.categorias.get(id);
    if (!categoria) return;
    const ordem = Math.max(-1, ...(await db.categorias.where('tipo').equals(categoria.tipo).toArray()).map((c) => c.ordem)) + 1;
    await db.categorias.update(id, { arquivada: false, ordem });
  });
}

/** Sobe (−1) ou desce (1) a categoria entre as ativas do mesmo tipo. */
export async function moverCategoria(db: FinancyDB, id: number, direcao: -1 | 1): Promise<void> {
  await db.transaction('rw', db.categorias, async () => {
    const categoria = await db.categorias.get(id);
    if (!categoria) return;
    const ativas = await db.categorias.filter((c) => c.tipo === categoria.tipo && !c.arquivada).toArray();
    await db.categorias.bulkPut(moverNaOrdem(ativas, id, direcao));
  });
}
