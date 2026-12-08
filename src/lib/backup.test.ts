import { describe, expect, test } from 'vitest';
import type { Categoria, Config, Conta, Feriado, Meta, Recorrencia, Transacao } from '../db/tipos';
import { gerarCSV, lerArquivoBackup, lerBackup, montarBackup, nomeArquivo, textoPrevia, type TabelasBackup } from './backup';

const AGORA = new Date('2026-12-07T15:00:00Z'); // 07/12/2026 12:00 em São Paulo

const CONFIG: Config = {
  id: 1,
  rendaMensalPrevistaCentavos: 300000,
  rendaPrevistaHistorico: [{ desde: '2026-12-01', centavos: 300000 }],
  metaEconomia: { tipo: 'percentual', percentual: 10 },
  metaEconomiaHistorico: [{ desde: '2026-12-01', meta: { tipo: 'percentual', percentual: 10 } }],
  ciclo: { tipo: 'diaUtil', n: 5, sabadoConta: true, antecipacaoMaxDias: 7 },
  inicioSemana: 1,
  reservaSegurancaCentavos: 5000,
  tema: 'escuro',
  pinAtivo: true,
  pinHash: 'abc',
  pinSalt: 'def',
  pinDigitos: 4,
  onboardingConcluido: true,
  metaReservaId: 1,
};

const CONTAS: Conta[] = [
  { id: 1, nome: 'Conta principal', tipo: 'corrente', saldoInicialCentavos: 150000, cor: '#000', arquivada: false, ordem: 0 },
  { id: 2, nome: 'Poupança', tipo: 'poupanca', saldoInicialCentavos: -500, cor: '#000', arquivada: true, ordem: 1 },
];

const CATEGORIAS: Categoria[] = [
  { id: 1, nome: 'Moradia', tipo: 'despesa', icone: 'casa', cor: '#000', essencial: true, ordem: 0, arquivada: false },
  { id: 2, nome: 'Salário', tipo: 'receita', icone: 'maleta', cor: '#000', essencial: false, ehSalario: true, ordem: 1, arquivada: false, orcamentoMensalCentavos: 10000 },
];

function t(campos: Partial<Transacao> & Pick<Transacao, 'id' | 'tipo' | 'valorCentavos' | 'data'>): Transacao {
  return { descricao: '', contaId: 1, formaPagamento: 'pix', tags: [], pago: true, fixa: false, criadoEm: 1, atualizadoEm: 1, ...campos };
}

const TRANSACOES: Transacao[] = [
  t({ id: 1, tipo: 'despesa', valorCentavos: 123456, data: '2026-12-05', categoriaId: 1, descricao: 'Aluguel; dezembro', tags: ['casa', 'fixo'] }),
  t({ id: 2, tipo: 'receita', valorCentavos: 300000, data: '2026-12-04', categoriaId: 2, descricao: 'Salário "dez"' }),
  t({ id: 3, tipo: 'transferencia', valorCentavos: 5000, data: '2026-12-06', contaDestinoId: 2, descricao: '=HYPERLINK("x")' }),
  t({
    id: 4,
    tipo: 'despesa',
    valorCentavos: 9999,
    data: '2026-12-01',
    vencimento: '2026-12-10',
    pago: false,
    fixa: true,
    categoriaId: 1,
    recorrenciaId: 1,
    formaPagamento: 'boleto',
    descricao: 'Luz',
    parcelaAtual: 2,
    totalParcelas: 10,
    grupoParcelamentoId: 'g1',
    observacao: 'conta de luz',
  }),
];

const RECORRENCIAS: Recorrencia[] = [
  {
    id: 1,
    tipo: 'despesa',
    valorCentavos: 9999,
    valorVariavel: true,
    descricao: 'Luz',
    categoriaId: 1,
    formaPagamento: 'boleto',
    frequencia: 'mensal',
    diaDoMes: 10,
    ehSalario: false,
    inicio: '2026-12-01',
    ativa: true,
    geradoAte: '2027-01-06',
  },
];

const METAS: Meta[] = [
  {
    id: 1,
    nome: 'Reserva de emergência',
    valorAlvoCentavos: 960000,
    valorGuardadoCentavos: 10000,
    aporteMensalCentavos: 82000,
    cor: '#4A6B57',
    protegida: true,
    arquivada: false,
    criadaEm: '2026-12-01',
    movimentos: [{ data: '2026-12-02', valorCentavos: 10000, criadoEm: 2 }],
  },
];

const FERIADOS: Feriado[] = [
  { id: 1, nome: 'Aniversário da cidade', mesDia: '01-25' },
  { id: 2, nome: 'Ponto facultativo', data: '2026-12-24' },
];

const TABELAS: TabelasBackup = {
  contas: CONTAS,
  categorias: CATEGORIAS,
  transacoes: TRANSACOES,
  recorrencias: RECORRENCIAS,
  metas: METAS,
  feriados: FERIADOS,
  config: [CONFIG],
};

/** Simula salvar o arquivo e ler de volta. */
const viaArquivo = (x: unknown): unknown => JSON.parse(JSON.stringify(x));

describe('montarBackup / lerBackup', () => {
  test('ida e volta pelo arquivo devolve as mesmas tabelas, sem o PIN', () => {
    const backup = montarBackup(TABELAS, 4, AGORA);
    expect(backup).toMatchObject({ app: 'financy', versaoBackup: 1, versaoBanco: 4, exportadoEm: '2026-12-07T15:00:00.000Z' });
    const lido = lerBackup(viaArquivo(backup), 4);
    if (!lido.ok) throw new Error(lido.erro);
    expect(lido.backup.tabelas.transacoes).toEqual(TRANSACOES);
    expect(lido.backup.tabelas.metas).toEqual(METAS);
    const config = lido.backup.tabelas.config[0];
    expect(config).not.toHaveProperty('pinAtivo');
    expect(config).not.toHaveProperty('pinHash');
    expect(config).not.toHaveProperty('pinSalt');
    expect(config).not.toHaveProperty('pinDigitos');
    expect(config?.rendaMensalPrevistaCentavos).toBe(300000);
  });

  test('resumo para a prévia', () => {
    const lido = lerBackup(viaArquivo(montarBackup(TABELAS, 4, AGORA)), 4);
    if (!lido.ok) throw new Error(lido.erro);
    expect(lido.resumo).toEqual({
      exportadoEm: '2026-12-07T15:00:00.000Z',
      lancamentos: 4,
      contas: 2,
      categorias: 2,
      contasFixas: 1,
      metas: 1,
      feriados: 2,
      primeiraData: '2026-12-01',
      ultimaData: '2026-12-06',
    });
  });

  test('backup de versão anterior do banco é aceito', () => {
    expect(lerBackup(viaArquivo(montarBackup(TABELAS, 3, AGORA)), 4).ok).toBe(true);
  });

  const valido = () => viaArquivo(montarBackup(TABELAS, 4, AGORA)) as { tabelas: Record<string, Record<string, unknown>[]> } & Record<string, unknown>;
  const com = (mudar: (b: ReturnType<typeof valido>) => void) => {
    const b = valido();
    mudar(b);
    return b;
  };

  test.each([
    ['não é objeto', 'texto', 'Este arquivo não é um backup do Financy.'],
    ['outro app', com((b) => (b.app = 'outro')), 'Este arquivo não é um backup do Financy.'],
    ['versão futura do banco', com((b) => (b.versaoBanco = 5)), 'Este backup é de uma versão mais nova do app. Atualize o app e tente de novo.'],
    ['versão futura do backup', com((b) => (b.versaoBackup = 2)), 'Este backup é de uma versão mais nova do app. Atualize o app e tente de novo.'],
    ['tabela faltando', com((b) => delete (b.tabelas as Record<string, unknown>).metas), 'O backup está incompleto (falta metas).'],
    ['tabela que não é lista', com((b) => ((b.tabelas as Record<string, unknown>).contas = {})), 'O backup está incompleto (falta contas).'],
    ['id repetido', com((b) => (b.tabelas.transacoes![1]!.id = 1)), 'O backup está danificado (lançamento nº 2: id repetido).'],
    ['valor quebrado', com((b) => (b.tabelas.transacoes![0]!.valorCentavos = 12.5)), 'O backup está danificado (lançamento nº 1: valorCentavos).'],
    ['valor zero', com((b) => (b.tabelas.transacoes![0]!.valorCentavos = 0)), 'O backup está danificado (lançamento nº 1: valorCentavos).'],
    ['data inválida', com((b) => (b.tabelas.transacoes![2]!.data = '2026-02-30')), 'O backup está danificado (lançamento nº 3: data).'],
    ['tipo desconhecido', com((b) => (b.tabelas.transacoes![0]!.tipo = 'cartao')), 'O backup está danificado (lançamento nº 1: tipo).'],
    ['forma desconhecida', com((b) => (b.tabelas.recorrencias![0]!.formaPagamento = 'credito')), 'O backup está danificado (conta fixa nº 1: formaPagamento).'],
    ['tags não é lista', com((b) => (b.tabelas.transacoes![0]!.tags = 'casa')), 'O backup está danificado (lançamento nº 1: tags).'],
    ['movimento de meta quebrado', com((b) => (b.tabelas.metas![0]!.movimentos = [{ data: 'ontem', valorCentavos: 1, criadoEm: 1 }])), 'O backup está danificado (meta nº 1: movimentos).'],
    ['feriado sem data', com((b) => delete b.tabelas.feriados![0]!.mesDia), 'O backup está danificado (feriado nº 1: data).'],
    ['feriado com mês/dia inválido', com((b) => (b.tabelas.feriados![0]!.mesDia = '13-40')), 'O backup está danificado (feriado nº 1: data).'],
    ['sem config', com((b) => (b.tabelas.config = [])), 'O backup está danificado (configurações).'],
    ['duas configs', com((b) => b.tabelas.config!.push({ ...b.tabelas.config![0]! })), 'O backup está danificado (configurações).'],
    ['config com meta de economia estranha', com((b) => (b.tabelas.config![0]!.metaEconomia = { tipo: 'percentual', percentual: 150 })), 'O backup está danificado (configurações: metaEconomia).'],
    ['config com ciclo estranho', com((b) => (b.tabelas.config![0]!.ciclo = { tipo: 'lua' })), 'O backup está danificado (configurações: ciclo).'],
  ])('recusa: %s', (_nome, json, erro) => {
    expect(lerBackup(json, 4)).toEqual({ ok: false, erro });
  });

  test('lerArquivoBackup: texto que não é JSON', () => {
    expect(lerArquivoBackup('{ quebrado', 4)).toEqual({ ok: false, erro: 'Este arquivo não é um backup do Financy.' });
    expect(lerArquivoBackup(JSON.stringify(montarBackup(TABELAS, 4, AGORA)), 4).ok).toBe(true);
  });
});

describe('textoPrevia', () => {
  const novo = { exportadoEm: '2026-12-07T15:00:00.000Z', lancamentos: 340, contas: 3, categorias: 20, contasFixas: 4, metas: 1, feriados: 0 };

  test('substitui o que há no aparelho', () => {
    expect(textoPrevia({ lancamentos: 12 }, novo)).toBe(
      'Isso vai substituir os 12 lançamentos deste aparelho pelo backup de 07/12/2026: 340 lançamentos, 3 contas, 4 contas fixas e 1 meta.',
    );
  });

  test('singular e aparelho vazio', () => {
    expect(textoPrevia({ lancamentos: 1 }, { ...novo, lancamentos: 1, contas: 1, contasFixas: 0, metas: 0 })).toBe(
      'Isso vai substituir o 1 lançamento deste aparelho pelo backup de 07/12/2026: 1 lançamento e 1 conta.',
    );
    expect(textoPrevia({ lancamentos: 0 }, novo)).toBe('O backup de 07/12/2026 tem 340 lançamentos, 3 contas, 4 contas fixas e 1 meta.');
  });
});

describe('nomeArquivo', () => {
  test('com a data de São Paulo', () => {
    expect(nomeArquivo('backup', AGORA, 'json')).toBe('financy-backup-2026-12-07.json');
    expect(nomeArquivo('lancamentos', new Date('2026-12-08T02:00:00Z'), 'csv')).toBe('financy-lancamentos-2026-12-07.csv');
  });
});

describe('gerarCSV', () => {
  const csv = gerarCSV(TRANSACOES, CONTAS, CATEGORIAS);
  const linhas = csv.slice(1).split('\r\n');

  test('UTF-8 com BOM, CRLF e cabeçalho com ;', () => {
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(linhas[0]).toBe('Data;Tipo;Descrição;Categoria;Conta;Valor;Situação;Vencimento;Forma de pagamento;Parcela;Tags');
  });

  test('em ordem de data, valor com vírgula e sinal, aspas onde precisa e sem fórmula', () => {
    expect(linhas.slice(1, 5)).toEqual([
      '01/12/2026;Despesa;Luz;Moradia;Conta principal;-99,99;Pendente;10/12/2026;Boleto;2/10;',
      '04/12/2026;Receita;"Salário ""dez""";Salário;Conta principal;3000,00;Recebido;;PIX;;',
      '05/12/2026;Despesa;"Aluguel; dezembro";Moradia;Conta principal;-1234,56;Pago;;PIX;;casa, fixo',
      `06/12/2026;Transferência;"'=HYPERLINK(""x"")";;Conta principal → Poupança;50,00;Pago;;PIX;;`,
    ]);
    expect(linhas[5]).toBe('');
  });
});
