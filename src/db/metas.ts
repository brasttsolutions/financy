import { hojeISO } from '../lib/datas';
import { formatarBRL } from '../lib/dinheiro';
import type { FinancyDB } from './db';
import type { Centavos, Config, DataISO, Meta, MetaEconomia } from './tipos';

/** Dados que o formulário de meta edita. */
export interface DadosMeta {
  nome: string;
  valorAlvoCentavos: Centavos;
  /** Total guardado (ao criar: o que já estava guardado antes do app). */
  valorGuardadoCentavos: Centavos;
  prazo?: DataISO;
  /** Só sem prazo. */
  aporteMensalCentavos?: Centavos;
  protegida: boolean;
}

/** Cor da marca: metas não têm escolha de cor na tela (o campo fica para o futuro). */
export const COR_META = '#4A6B57';

export function validarMeta(d: DadosMeta, hoje: DataISO, prazoAnterior?: DataISO): string[] {
  const erros: string[] = [];
  if (d.nome.trim() === '') erros.push('Dê um nome para a meta.');
  if (d.valorAlvoCentavos <= 0) erros.push('Informe o valor da meta.');
  if (d.prazo === '') erros.push('Escolha a data do prazo.');
  else if (d.prazo !== undefined && d.prazo < hoje && d.prazo !== prazoAnterior) erros.push('O prazo precisa ser hoje ou depois.');
  return erros;
}

export function dadosDaMeta(m: Meta): DadosMeta {
  const d: DadosMeta = {
    nome: m.nome,
    valorAlvoCentavos: m.valorAlvoCentavos,
    valorGuardadoCentavos: m.valorGuardadoCentavos,
    protegida: m.protegida,
  };
  if (m.prazo !== undefined) d.prazo = m.prazo;
  if (m.aporteMensalCentavos !== undefined) d.aporteMensalCentavos = m.aporteMensalCentavos;
  return d;
}

/** Nova meta pedida por outra tela (vai em `location.state` para `#/mais/metas/nova`). */
export interface PedidoNovaMeta {
  modelo: DadosMeta;
  /** Ao salvar, a meta passa a ser a reserva de emergência (tela Investir). */
  reserva: boolean;
}

export const NOME_META_RESERVA = 'Reserva de emergência';

export function pedidoMetaReserva(alvoCentavos: Centavos, aporteMensalCentavos?: Centavos): PedidoNovaMeta {
  const modelo: DadosMeta = { nome: NOME_META_RESERVA, valorAlvoCentavos: alvoCentavos, valorGuardadoCentavos: 0, protegida: true };
  if (aporteMensalCentavos !== undefined && aporteMensalCentavos > 0) modelo.aporteMensalCentavos = aporteMensalCentavos;
  return { modelo, reserva: true };
}

function centavosValidos(x: unknown): x is Centavos {
  return typeof x === 'number' && Number.isSafeInteger(x) && x >= 0;
}

/** Lê o pedido do histórico do navegador; qualquer coisa fora do formato é ignorada. */
export function lerPedidoNovaMeta(estado: unknown): PedidoNovaMeta | undefined {
  if (typeof estado !== 'object' || estado === null) return undefined;
  const { modelo, reserva } = estado as Record<string, unknown>;
  if (typeof modelo !== 'object' || modelo === null || typeof reserva !== 'boolean') return undefined;
  const m = modelo as Record<string, unknown>;
  if (typeof m.nome !== 'string' || m.nome.trim() === '' || typeof m.protegida !== 'boolean') return undefined;
  if (!centavosValidos(m.valorAlvoCentavos) || !centavosValidos(m.valorGuardadoCentavos)) return undefined;
  if (m.aporteMensalCentavos !== undefined && !centavosValidos(m.aporteMensalCentavos)) return undefined;
  const dados: DadosMeta = {
    nome: m.nome,
    valorAlvoCentavos: m.valorAlvoCentavos,
    valorGuardadoCentavos: m.valorGuardadoCentavos,
    protegida: m.protegida,
  };
  if (m.aporteMensalCentavos !== undefined) dados.aporteMensalCentavos = m.aporteMensalCentavos;
  return { modelo: dados, reserva };
}

/** Campos editáveis normalizados: com prazo, o valor por mês vem do prazo; valores vazios não são gravados. */
function camposDaMeta(d: DadosMeta): Pick<Meta, 'nome' | 'valorAlvoCentavos' | 'valorGuardadoCentavos' | 'protegida' | 'prazo' | 'aporteMensalCentavos'> {
  const campos: ReturnType<typeof camposDaMeta> = {
    nome: d.nome.trim(),
    valorAlvoCentavos: d.valorAlvoCentavos,
    valorGuardadoCentavos: Math.max(0, d.valorGuardadoCentavos),
    protegida: d.protegida,
  };
  if (d.prazo) campos.prazo = d.prazo;
  else if ((d.aporteMensalCentavos ?? 0) > 0) campos.aporteMensalCentavos = d.aporteMensalCentavos;
  return campos;
}

export async function salvarMeta(db: FinancyDB, d: DadosMeta, id?: number, agora: Date = new Date()): Promise<number> {
  const campos = camposDaMeta(d);
  if (id === undefined) {
    return db.metas.add({ ...campos, cor: COR_META, arquivada: false, criadaEm: hojeISO(agora), movimentos: [] });
  }
  await db.transaction('rw', db.metas, async () => {
    const atual = await db.metas.get(id);
    if (!atual) throw new Error('Meta não encontrada.');
    const { prazo: _prazo, aporteMensalCentavos: _aporte, ...resto } = atual;
    await db.metas.put({ ...resto, ...campos });
  });
  return id;
}

export async function excluirMeta(db: FinancyDB, id: number): Promise<Meta | undefined> {
  return db.transaction('rw', db.metas, async () => {
    const meta = await db.metas.get(id);
    if (meta) await db.metas.delete(id);
    return meta;
  });
}

/** Volta a meta exatamente como estava (Desfazer de excluir, guardar ou retirar). */
export async function restaurarMeta(db: FinancyDB, meta: Meta): Promise<void> {
  await db.metas.put(meta);
}

/** `valorCentavos` positivo guarda, negativo retira. */
export function validarMovimento(meta: Pick<Meta, 'valorGuardadoCentavos'>, valorCentavos: Centavos): string | undefined {
  if (valorCentavos === 0) return 'Informe um valor maior que zero.';
  if (-valorCentavos > meta.valorGuardadoCentavos) return `Esta meta tem ${formatarBRL(meta.valorGuardadoCentavos)} guardados.`;
  return undefined;
}

async function registrarMovimento(db: FinancyDB, id: number, valorCentavos: Centavos, data: DataISO, agora: Date): Promise<Meta> {
  const meta = await db.metas.get(id);
  if (!meta) throw new Error('Meta não encontrada.');
  const erro = validarMovimento(meta, valorCentavos);
  if (erro) throw new Error(erro);
  await db.metas.put({
    ...meta,
    valorGuardadoCentavos: meta.valorGuardadoCentavos + valorCentavos,
    movimentos: [...meta.movimentos, { data, valorCentavos, criadoEm: agora.getTime() }],
  });
  return meta;
}

/** Guarda (positivo) ou retira (negativo) hoje. Devolve a meta de antes, para o Desfazer. */
export async function movimentarMeta(db: FinancyDB, id: number, valorCentavos: Centavos, agora: Date = new Date()): Promise<Meta> {
  return db.transaction('rw', db.metas, () => registrarMovimento(db, id, valorCentavos, hojeISO(agora), agora));
}

export interface SobraGuardada {
  meta: Meta;
  sobraAvisadaAnterior?: DataISO;
}

/**
 * Guarda a sobra do ciclo passado com a data do fim dele: o dinheiro é daquele ciclo, então não
 * tira nada do ciclo atual. Marca a sugestão deste ciclo como respondida.
 */
export async function guardarSobra(
  db: FinancyDB,
  metaId: number,
  valorCentavos: Centavos,
  fimCicloAnterior: DataISO,
  inicioCiclo: DataISO,
  agora: Date = new Date(),
): Promise<SobraGuardada> {
  if (valorCentavos <= 0) throw new Error('Informe um valor maior que zero.');
  return db.transaction('rw', db.metas, db.config, async () => {
    const meta = await registrarMovimento(db, metaId, valorCentavos, fimCicloAnterior, agora);
    const config = await db.config.get(1);
    await db.config.update(1, { sobraAvisadaCiclo: inicioCiclo });
    return { meta, sobraAvisadaAnterior: config?.sobraAvisadaCiclo };
  });
}

export async function desfazerGuardarSobra(db: FinancyDB, feito: SobraGuardada): Promise<void> {
  await db.transaction('rw', db.metas, db.config, async () => {
    await db.metas.put(feito.meta);
    await db.config.update(1, { sobraAvisadaCiclo: feito.sobraAvisadaAnterior });
  });
}

/** Meta de economia e o histórico de quando cada valor passou a valer (para o Desfazer). */
export type EstadoMetaEconomia = Pick<Config, 'metaEconomia' | 'metaEconomiaHistorico'>;

/**
 * Define a meta de economia a partir de hoje: vale para o ciclo atual em diante; os ciclos que já
 * passaram continuam com o valor que tinham. Devolve o estado anterior, para o Desfazer.
 */
export async function definirMetaEconomia(db: FinancyDB, meta: MetaEconomia, agora: Date = new Date()): Promise<EstadoMetaEconomia> {
  const hoje = hojeISO(agora);
  return db.transaction('rw', db.config, async () => {
    const config = await db.config.get(1);
    if (!config) throw new Error('Configuração não encontrada.');
    const anterior: EstadoMetaEconomia = { metaEconomia: config.metaEconomia, metaEconomiaHistorico: config.metaEconomiaHistorico };
    const historico = (config.metaEconomiaHistorico ?? []).filter((v) => v.desde < hoje);
    await db.config.update(1, { metaEconomia: meta, metaEconomiaHistorico: [...historico, { desde: hoje, meta }] });
    return anterior;
  });
}

export async function restaurarMetaEconomia(db: FinancyDB, anterior: EstadoMetaEconomia): Promise<void> {
  await db.config.update(1, { metaEconomia: anterior.metaEconomia, metaEconomiaHistorico: anterior.metaEconomiaHistorico });
}
