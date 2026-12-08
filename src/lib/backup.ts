import type { Categoria, Centavos, Config, Conta, DataISO, Feriado, Meta, Recorrencia, Transacao } from '../db/tipos';
import { formatarDataBR, hojeISO } from './datas';
import { ROTULO_FORMA, ROTULO_TIPO } from './rotulos';

// Backup em JSON (exportar/importar) e planilha CSV. Funções puras: quem lê e grava o banco é src/db/backup.ts.

export const VERSAO_BACKUP = 1;

/** O PIN é a trava deste aparelho: não viaja no arquivo. */
export type ConfigBackup = Omit<Config, 'pinAtivo' | 'pinHash' | 'pinSalt' | 'pinDigitos'>;

export interface TabelasBackup {
  contas: Conta[];
  categorias: Categoria[];
  transacoes: Transacao[];
  recorrencias: Recorrencia[];
  metas: Meta[];
  feriados: Feriado[];
  config: (Config | ConfigBackup)[];
}

export interface Backup {
  app: 'financy';
  versaoBackup: number;
  /** Versão do schema do Dexie de onde o backup saiu. */
  versaoBanco: number;
  /** ISO 8601. */
  exportadoEm: string;
  tabelas: Omit<TabelasBackup, 'config'> & { config: ConfigBackup[] };
}

export interface ResumoBackup {
  exportadoEm: string;
  lancamentos: number;
  contas: number;
  categorias: number;
  contasFixas: number;
  metas: number;
  feriados: number;
  primeiraData?: DataISO;
  ultimaData?: DataISO;
}

export type LeituraBackup = { ok: true; backup: Backup; resumo: ResumoBackup } | { ok: false; erro: string };

const CAMPOS_PIN = ['pinAtivo', 'pinHash', 'pinSalt', 'pinDigitos'] as const;

export function semPin(config: Config | ConfigBackup): ConfigBackup {
  const copia: Record<string, unknown> = { ...config };
  for (const campo of CAMPOS_PIN) delete copia[campo];
  return copia as ConfigBackup;
}

export function montarBackup(tabelas: TabelasBackup, versaoBanco: number, agora: Date): Backup {
  return {
    app: 'financy',
    versaoBackup: VERSAO_BACKUP,
    versaoBanco,
    exportadoEm: agora.toISOString(),
    tabelas: { ...tabelas, config: tabelas.config.map(semPin) },
  };
}

// ——— Validação ———

type Checagem = (x: unknown) => boolean;

const ehObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const texto: Checagem = (x) => typeof x === 'string';
const booleano: Checagem = (x) => typeof x === 'boolean';
const inteiro: Checagem = (x) => typeof x === 'number' && Number.isSafeInteger(x);
const positivo: Checagem = (x) => inteiro(x) && (x as number) > 0;
const naoNegativo: Checagem = (x) => inteiro(x) && (x as number) >= 0;
const numero: Checagem = (x) => typeof x === 'number' && Number.isFinite(x);
const entre = (min: number, max: number): Checagem => (x) => inteiro(x) && (x as number) >= min && (x as number) <= max;
const umDe =
  (...valores: string[]): Checagem =>
  (x) =>
    typeof x === 'string' && valores.includes(x);
const opcional =
  (c: Checagem): Checagem =>
  (x) =>
    x === undefined || c(x);
const listaDe =
  (c: Checagem): Checagem =>
  (x) =>
    Array.isArray(x) && x.every(c);
const objetoCom =
  (campos: Record<string, Checagem>): Checagem =>
  (x) =>
    ehObjeto(x) && Object.entries(campos).every(([k, c]) => c(x[k]));

function dataValida(x: unknown): boolean {
  if (typeof x !== 'string') return false;
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(x);
  if (!partes) return false;
  const [ano, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const d = new Date(0);
  d.setUTCFullYear(ano, mes - 1, dia); // Date.UTC trocaria os anos 0–99 por 1900–1999
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}
const data: Checagem = dataValida;
const mesDiaValido: Checagem = (x) => typeof x === 'string' && /^\d{2}-\d{2}$/.test(x) && dataValida(`2024-${x}`); // 2024: aceita 29/02

const FORMAS = ['pix', 'boleto', 'debito', 'dinheiro', 'outro'];

const metaEconomia: Checagem = (x) =>
  ehObjeto(x) &&
  ((x.tipo === 'valor' && naoNegativo(x.centavos)) ||
    (x.tipo === 'percentual' && numero(x.percentual) && (x.percentual as number) >= 0 && (x.percentual as number) <= 100));

const regraCiclo: Checagem = (x) =>
  ehObjeto(x) &&
  (x.tipo === 'calendario' ||
    (x.tipo === 'diaFixo' && entre(1, 31)(x.dia)) ||
    (x.tipo === 'diaUtil' && entre(1, 23)(x.n) && booleano(x.sabadoConta) && naoNegativo(x.antecipacaoMaxDias)));

const vigenciaCentavos = objetoCom({ desde: data, centavos: naoNegativo });

interface Esquema {
  nome: string;
  campos: Record<string, Checagem>;
  extra?: (r: Record<string, unknown>) => string | undefined;
}

const ESQUEMAS: Record<Exclude<keyof TabelasBackup, 'config'>, Esquema> = {
  contas: {
    nome: 'conta',
    campos: {
      id: positivo,
      nome: texto,
      tipo: umDe('corrente', 'poupanca', 'carteira', 'investimento'),
      saldoInicialCentavos: inteiro,
      cor: texto,
      arquivada: booleano,
      ordem: inteiro,
    },
  },
  categorias: {
    nome: 'categoria',
    campos: {
      id: positivo,
      nome: texto,
      tipo: umDe('receita', 'despesa'),
      icone: texto,
      cor: texto,
      orcamentoMensalCentavos: opcional(naoNegativo),
      essencial: booleano,
      ehSalario: opcional(booleano),
      ordem: inteiro,
      arquivada: booleano,
    },
  },
  transacoes: {
    nome: 'lançamento',
    campos: {
      id: positivo,
      tipo: umDe('receita', 'despesa', 'transferencia'),
      valorCentavos: positivo,
      data,
      vencimento: opcional(data),
      descricao: texto,
      categoriaId: opcional(positivo),
      contaId: opcional(positivo),
      contaDestinoId: opcional(positivo),
      pago: booleano,
      formaPagamento: umDe(...FORMAS),
      fixa: booleano,
      parcelaAtual: opcional(positivo),
      totalParcelas: opcional(positivo),
      grupoParcelamentoId: opcional(texto),
      recorrenciaId: opcional(positivo),
      tags: listaDe(texto),
      observacao: opcional(texto),
      criadoEm: numero,
      atualizadoEm: numero,
    },
  },
  recorrencias: {
    nome: 'conta fixa',
    campos: {
      id: positivo,
      tipo: umDe('receita', 'despesa'),
      valorCentavos: naoNegativo,
      valorVariavel: booleano,
      descricao: texto,
      categoriaId: positivo,
      contaId: opcional(positivo),
      formaPagamento: umDe(...FORMAS),
      frequencia: umDe('mensal', 'semanal', 'anual'),
      diaDoMes: opcional(entre(1, 31)),
      diaUtil: opcional(entre(1, 23)),
      diaDaSemana: opcional(entre(0, 6)),
      mes: opcional(entre(1, 12)),
      ehSalario: booleano,
      inicio: data,
      fim: opcional(data),
      ativa: booleano,
      geradoAte: opcional(data),
    },
  },
  metas: {
    nome: 'meta',
    campos: {
      id: positivo,
      nome: texto,
      valorAlvoCentavos: naoNegativo,
      valorGuardadoCentavos: inteiro,
      prazo: opcional(data),
      aporteMensalCentavos: opcional(naoNegativo),
      cor: texto,
      protegida: booleano,
      arquivada: booleano,
      criadaEm: data,
      movimentos: listaDe(objetoCom({ data, valorCentavos: inteiro, criadoEm: numero })),
    },
  },
  feriados: {
    nome: 'feriado',
    campos: { id: positivo, nome: texto },
    extra: (r) => (mesDiaValido(r.mesDia) || dataValida(r.data) ? undefined : 'data'),
  },
};

const CAMPOS_CONFIG: Record<string, Checagem> = {
  id: (x) => x === 1,
  rendaMensalPrevistaCentavos: naoNegativo,
  rendaPrevistaHistorico: opcional(listaDe(vigenciaCentavos)),
  metaEconomia,
  metaEconomiaHistorico: opcional(listaDe(objetoCom({ desde: data, meta: metaEconomia }))),
  ciclo: regraCiclo,
  inicioSemana: entre(0, 6),
  reservaSegurancaCentavos: naoNegativo,
  reservaSegurancaHistorico: opcional(listaDe(vigenciaCentavos)),
  tema: umDe('auto', 'claro', 'escuro'),
  ultimoBackupEm: opcional(numero),
  onboardingConcluido: booleano,
  sobraAvisadaCiclo: opcional(data),
  metaReservaId: opcional(positivo),
};

const NAO_E_BACKUP = 'Este arquivo não é um backup do Financy.';
const VERSAO_NOVA = 'Este backup é de uma versão mais nova do app. Atualize o app e tente de novo.';
const danificado = (onde: string) => `O backup está danificado (${onde}).`;

function validarTabela(lista: unknown[], esquema: Esquema): string | undefined {
  const ids = new Set<unknown>();
  for (const [i, item] of lista.entries()) {
    const onde = `${esquema.nome} nº ${i + 1}`;
    if (!ehObjeto(item)) return danificado(onde);
    for (const [campo, checar] of Object.entries(esquema.campos)) {
      if (!checar(item[campo])) return danificado(`${onde}: ${campo}`);
    }
    const extra = esquema.extra?.(item);
    if (extra) return danificado(`${onde}: ${extra}`);
    if (ids.has(item.id)) return danificado(`${onde}: id repetido`);
    ids.add(item.id);
  }
  return undefined;
}

function resumir(backup: Backup): ResumoBackup {
  const { transacoes } = backup.tabelas;
  const datas = transacoes.map((t) => t.data).sort();
  return {
    exportadoEm: backup.exportadoEm,
    lancamentos: transacoes.length,
    contas: backup.tabelas.contas.length,
    categorias: backup.tabelas.categorias.length,
    contasFixas: backup.tabelas.recorrencias.length,
    metas: backup.tabelas.metas.length,
    feriados: backup.tabelas.feriados.length,
    ...(datas.length > 0 && { primeiraData: datas[0], ultimaData: datas[datas.length - 1] }),
  };
}

/** Confere tudo antes de qualquer gravação; qualquer coisa fora do formato recusa o arquivo inteiro. */
export function lerBackup(json: unknown, versaoBancoAtual: number): LeituraBackup {
  if (!ehObjeto(json) || json.app !== 'financy' || !ehObjeto(json.tabelas)) return { ok: false, erro: NAO_E_BACKUP };
  if (!positivo(json.versaoBackup) || !positivo(json.versaoBanco) || typeof json.exportadoEm !== 'string') return { ok: false, erro: NAO_E_BACKUP };
  if ((json.versaoBackup as number) > VERSAO_BACKUP || (json.versaoBanco as number) > versaoBancoAtual) return { ok: false, erro: VERSAO_NOVA };

  const tabelas = json.tabelas;
  for (const nome of [...Object.keys(ESQUEMAS), 'config']) {
    if (!Array.isArray(tabelas[nome])) return { ok: false, erro: `O backup está incompleto (falta ${nome}).` };
  }
  for (const [nome, esquema] of Object.entries(ESQUEMAS)) {
    const erro = validarTabela(tabelas[nome] as unknown[], esquema);
    if (erro) return { ok: false, erro };
  }
  const configs = tabelas.config as unknown[];
  const config = configs[0];
  if (configs.length !== 1 || !ehObjeto(config) || config.id !== 1) return { ok: false, erro: danificado('configurações') };
  for (const [campo, checar] of Object.entries(CAMPOS_CONFIG)) {
    if (!checar(config[campo])) return { ok: false, erro: danificado(`configurações: ${campo}`) };
  }

  const backup: Backup = {
    app: 'financy',
    versaoBackup: json.versaoBackup as number,
    versaoBanco: json.versaoBanco as number,
    exportadoEm: json.exportadoEm,
    tabelas: { ...(tabelas as unknown as Backup['tabelas']), config: [semPin(config as unknown as ConfigBackup)] },
  };
  return { ok: true, backup, resumo: resumir(backup) };
}

export function lerArquivoBackup(textoArquivo: string, versaoBancoAtual: number): LeituraBackup {
  let json: unknown;
  try {
    json = JSON.parse(textoArquivo);
  } catch {
    return { ok: false, erro: NAO_E_BACKUP };
  }
  return lerBackup(json, versaoBancoAtual);
}

// ——— Textos e nomes ———

function contar(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

function juntar(itens: string[]): string {
  if (itens.length <= 1) return itens[0] ?? '';
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

/** "Isso vai substituir os 12 lançamentos deste aparelho pelo backup de 07/12/2026: 340 lançamentos, 3 contas…" */
export function textoPrevia(
  atual: { lancamentos: number },
  novo: Pick<ResumoBackup, 'exportadoEm' | 'lancamentos' | 'contas' | 'contasFixas' | 'metas'>,
): string {
  const dia = formatarDataBR(hojeISO(new Date(novo.exportadoEm)));
  const itens = [
    novo.lancamentos > 0 ? contar(novo.lancamentos, 'lançamento', 'lançamentos') : '',
    novo.contas > 0 ? contar(novo.contas, 'conta', 'contas') : '',
    novo.contasFixas > 0 ? contar(novo.contasFixas, 'conta fixa', 'contas fixas') : '',
    novo.metas > 0 ? contar(novo.metas, 'meta', 'metas') : '',
  ].filter(Boolean);
  const conteudo = itens.length > 0 ? juntar(itens) : 'nenhum lançamento';
  if (atual.lancamentos === 0) return `O backup de ${dia} tem ${conteudo}.`;
  const deAgora = atual.lancamentos === 1 ? 'o 1 lançamento' : `os ${atual.lancamentos} lançamentos`;
  return `Isso vai substituir ${deAgora} deste aparelho pelo backup de ${dia}: ${conteudo}.`;
}

/** `financy-backup-2026-12-07.json` (data de São Paulo). */
export function nomeArquivo(prefixo: string, agora: Date, extensao: string): string {
  return `financy-${prefixo}-${hojeISO(agora)}.${extensao}`;
}

// ——— CSV ———

const COLUNAS = ['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta', 'Valor', 'Situação', 'Vencimento', 'Forma de pagamento', 'Parcela', 'Tags'];

/** Texto livre: sem fórmula no Excel (`=`, `+`, `-`, `@` no começo) e com aspas quando precisa. */
function campoTexto(valor: string): string {
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return campo(seguro);
}

function campo(valor: string): string {
  return /[;"\r\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

/** Centavos → "1234,56" / "-99,99" (sem separador de milhar, para o Excel ler como número). */
function valorCSV(centavos: Centavos): string {
  const abs = Math.abs(centavos);
  return `${centavos < 0 ? '-' : ''}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

/** Planilha dos lançamentos: `;`, vírgula decimal, UTF-8 com BOM e CRLF (abre certo no Excel e no Numbers). */
export function gerarCSV(transacoes: Transacao[], contas: Conta[], categorias: Categoria[]): string {
  const nomeConta = new Map(contas.map((c) => [c.id, c.nome]));
  const nomeCategoria = new Map(categorias.map((c) => [c.id, c.nome]));
  const ordenadas = [...transacoes].sort((a, b) => (a.data === b.data ? a.id - b.id : a.data < b.data ? -1 : 1));
  const linhas = ordenadas.map((t) => {
    const origem = t.contaId !== undefined ? (nomeConta.get(t.contaId) ?? '') : '';
    const conta = t.tipo === 'transferencia' ? `${origem} → ${t.contaDestinoId !== undefined ? (nomeConta.get(t.contaDestinoId) ?? '') : ''}` : origem;
    const situacao = t.tipo === 'receita' ? (t.pago ? 'Recebido' : 'A receber') : t.pago ? 'Pago' : 'Pendente';
    return [
      formatarDataBR(t.data),
      ROTULO_TIPO[t.tipo],
      campoTexto(t.descricao),
      campoTexto(t.categoriaId !== undefined ? (nomeCategoria.get(t.categoriaId) ?? '') : ''),
      campoTexto(conta),
      valorCSV(t.tipo === 'despesa' ? -t.valorCentavos : t.valorCentavos),
      situacao,
      t.vencimento ? formatarDataBR(t.vencimento) : '',
      ROTULO_FORMA[t.formaPagamento],
      t.parcelaAtual !== undefined && t.totalParcelas !== undefined ? `${t.parcelaAtual}/${t.totalParcelas}` : '',
      campoTexto(t.tags.join(', ')),
    ].join(';');
  });
  return `﻿${[COLUNAS.join(';'), ...linhas].join('\r\n')}\r\n`;
}
