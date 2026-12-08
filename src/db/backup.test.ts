import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { lerBackup, type Backup } from '../lib/backup';
import { definirRendaPrevista, definirReservaSeguranca } from './ajustes';
import { apagarTudo, contarDados, exportarBackup, importarBackup, marcarBackupFeito } from './backup';
import { criarDB, TABELAS_DO_USUARIO, VERSAO_BANCO, type FinancyDB } from './db';
import { CATEGORIAS_PADRAO } from './seed';

let contador = 0;
let aberto: FinancyDB | undefined;

afterEach(async () => {
  await aberto?.delete();
  aberto = undefined;
});

function novoBanco(): FinancyDB {
  contador += 1;
  aberto = criarDB(`financy-backup-${contador}`);
  return aberto;
}

const AGORA = new Date('2026-12-07T15:00:00Z');

/** Um pouco de tudo, como um usuário de verdade. */
async function preencher(db: FinancyDB): Promise<void> {
  const contaId = (await db.contas.toCollection().first())?.id ?? 1;
  const poupanca = await db.contas.add({ nome: 'Poupança', tipo: 'poupanca', saldoInicialCentavos: 50000, cor: '#000', arquivada: false, ordem: 1 });
  const moradia = (await db.categorias.where('tipo').equals('despesa').first())?.id ?? 1;
  const recorrencia = await db.recorrencias.add({
    tipo: 'despesa',
    valorCentavos: 150000,
    valorVariavel: false,
    descricao: 'Aluguel',
    categoriaId: moradia,
    formaPagamento: 'boleto',
    frequencia: 'mensal',
    diaDoMes: 10,
    ehSalario: false,
    inicio: '2026-12-01',
    ativa: true,
  });
  const base = { descricao: '', tags: [] as string[], pago: true, fixa: false, formaPagamento: 'pix' as const, criadoEm: 1, atualizadoEm: 1 };
  await db.transacoes.bulkAdd([
    { ...base, tipo: 'despesa', valorCentavos: 150000, data: '2026-12-10', vencimento: '2026-12-10', pago: false, fixa: true, contaId, categoriaId: moradia, recorrenciaId: recorrencia },
    { ...base, tipo: 'despesa', valorCentavos: 4590, data: '2026-12-06', contaId, categoriaId: moradia, tags: ['mercado'], descricao: 'Pão' },
    { ...base, tipo: 'transferencia', valorCentavos: 10000, data: '2026-12-06', contaId, contaDestinoId: poupanca },
    { ...base, tipo: 'despesa', valorCentavos: 10000, data: '2026-12-06', contaId, parcelaAtual: 1, totalParcelas: 3, grupoParcelamentoId: 'g1' },
  ]);
  const meta = await db.metas.add({
    nome: 'Reserva de emergência',
    valorAlvoCentavos: 960000,
    valorGuardadoCentavos: 20000,
    cor: '#4A6B57',
    protegida: true,
    arquivada: false,
    criadaEm: '2026-12-01',
    movimentos: [{ data: '2026-12-02', valorCentavos: 20000, criadoEm: 5 }],
  });
  await db.feriados.add({ nome: 'Aniversário da cidade', mesDia: '01-25' });
  await db.config.update(1, {
    rendaMensalPrevistaCentavos: 300000,
    rendaPrevistaHistorico: [{ desde: '2026-12-01', centavos: 300000 }],
    metaEconomia: { tipo: 'valor', centavos: 30000 },
    onboardingConcluido: true,
    tema: 'escuro',
    metaReservaId: meta,
  });
}

async function fotografar(db: FinancyDB) {
  return Object.fromEntries(await Promise.all(TABELAS_DO_USUARIO.map(async (t) => [t, await db.table(t).toArray()] as const)));
}

/** Simula salvar o arquivo e abrir de volta. */
function viaArquivo(backup: Backup): Backup {
  const lido = lerBackup(JSON.parse(JSON.stringify(backup)), VERSAO_BANCO);
  if (!lido.ok) throw new Error(lido.erro);
  return lido.backup;
}

describe('backup no banco', () => {
  test('a versão do banco declarada é a que o Dexie abriu', async () => {
    const db = novoBanco();
    await db.open();
    expect(db.verno).toBe(VERSAO_BANCO);
  });

  test('exporto, apago tudo, importo e todos os dados voltam', async () => {
    const db = novoBanco();
    await preencher(db);
    const antes = await fotografar(db);

    const arquivo = viaArquivo(await exportarBackup(db, AGORA));
    await apagarTudo(db);
    expect(await db.transacoes.count()).toBe(0);
    await importarBackup(db, arquivo);

    const depois = await fotografar(db);
    for (const tabela of TABELAS_DO_USUARIO.filter((t) => t !== 'config')) expect(depois[tabela]).toEqual(antes[tabela]);
    expect(depois.config).toEqual([{ ...antes.config?.[0], ultimoBackupEm: AGORA.getTime() }]);
  });

  test('o histórico da renda prevista e da reserva de segurança vai e volta no backup', async () => {
    const db = novoBanco();
    await definirRendaPrevista(db, 350000, AGORA);
    await definirReservaSeguranca(db, 50000, AGORA);
    const antes = (await db.config.get(1))!;
    await importarBackup(db, viaArquivo(await exportarBackup(db, AGORA)));
    const depois = (await db.config.get(1))!;
    expect(depois.rendaPrevistaHistorico).toEqual(antes.rendaPrevistaHistorico);
    expect(depois.reservaSegurancaHistorico).toEqual(antes.reservaSegurancaHistorico);
  });

  test('o PIN não vai no arquivo e importar mantém o PIN deste aparelho', async () => {
    const origem = novoBanco();
    await preencher(origem);
    await origem.config.update(1, { pinAtivo: true, pinHash: 'hash-velho', pinSalt: 'salt-velho', pinDigitos: 4 });
    const arquivo = viaArquivo(await exportarBackup(origem, AGORA));
    expect(arquivo.tabelas.config[0]).not.toHaveProperty('pinHash');

    await origem.config.update(1, { pinHash: 'hash-novo', pinSalt: 'salt-novo', pinDigitos: 6 });
    await importarBackup(origem, arquivo);
    expect(await origem.config.get(1)).toMatchObject({ pinAtivo: true, pinHash: 'hash-novo', pinSalt: 'salt-novo', pinDigitos: 6 });
  });

  test('importar marca o primeiro uso como feito (backup feito antes de concluir)', async () => {
    const db = novoBanco();
    const arquivo = viaArquivo(await exportarBackup(db, AGORA)); // banco novo: onboardingConcluido false
    await importarBackup(db, arquivo);
    expect((await db.config.get(1))?.onboardingConcluido).toBe(true);
  });

  test('se a gravação falhar no meio, os dados de antes continuam', async () => {
    const db = novoBanco();
    await preencher(db);
    const antes = await fotografar(db);
    const arquivo = viaArquivo(await exportarBackup(db, AGORA));
    const quebrado: Backup = {
      ...arquivo,
      tabelas: { ...arquivo.tabelas, metas: [...arquivo.tabelas.metas, ...arquivo.tabelas.metas] }, // id repetido
    };

    await expect(importarBackup(db, quebrado)).rejects.toThrow();
    expect(await fotografar(db)).toEqual(antes);
  });

  test('apagar tudo volta ao estado de um banco novo (e limpa as cotações guardadas)', async () => {
    const db = novoBanco();
    await preencher(db);
    await db.indicadores.put({ id: 'cdi', valor: 1365, referencia: '2026-12-09', buscadoEm: 1 });
    await db.config.update(1, { pinAtivo: true, pinHash: 'h', pinSalt: 's', pinDigitos: 4 });

    await apagarTudo(db);

    expect(await db.transacoes.count()).toBe(0);
    expect(await db.recorrencias.count()).toBe(0);
    expect(await db.metas.count()).toBe(0);
    expect(await db.feriados.count()).toBe(0);
    expect(await db.indicadores.count()).toBe(0);
    expect((await db.categorias.toArray()).map((c) => c.nome)).toEqual(CATEGORIAS_PADRAO.map((c) => c.nome));
    expect(await db.contas.count()).toBe(1);
    const config = await db.config.get(1);
    expect(config).toMatchObject({ onboardingConcluido: false, pinAtivo: false, rendaMensalPrevistaCentavos: 0 });
    expect(config).not.toHaveProperty('pinHash');
  });

  test('contar dados e marcar o backup', async () => {
    const db = novoBanco();
    await preencher(db);
    expect(await contarDados(db)).toEqual({ lancamentos: 4, contas: 2, contasFixas: 1, metas: 1 });
    await marcarBackupFeito(db, AGORA);
    expect((await db.config.get(1))?.ultimoBackupEm).toBe(AGORA.getTime());
  });
});
