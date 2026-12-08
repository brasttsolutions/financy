import { hojeISO } from '../lib/datas';
import type { FinancyDB } from './db';
import type { Centavos, Config, DataISO, VigenciaCentavos } from './tipos';

/** Estado anterior de um ajuste com histórico, para o Desfazer. */
export type EstadoAjustes = Partial<
  Pick<Config, 'rendaMensalPrevistaCentavos' | 'rendaPrevistaHistorico' | 'reservaSegurancaCentavos' | 'reservaSegurancaHistorico'>
>;

/** Vigência do valor que existia antes do histórico: vale para todos os ciclos já passados. */
const DESDE_SEMPRE: DataISO = '0000-01-01';

/**
 * Novo histórico a partir de hoje. Os ciclos que já passaram continuam com o valor que tinham: na
 * primeira mudança, o valor antigo fica valendo desde sempre; uma segunda mudança no mesmo dia troca a de hoje.
 */
function novoHistorico(historico: VigenciaCentavos[] | undefined, atual: Centavos, centavos: Centavos, hoje: DataISO): VigenciaCentavos[] {
  const antes = historico === undefined || historico.length === 0 ? [{ desde: DESDE_SEMPRE, centavos: atual }] : historico;
  return [...antes.filter((v) => v.desde < hoje), { desde: hoje, centavos }];
}

async function lerConfig(db: FinancyDB): Promise<Config> {
  const config = await db.config.get(1);
  if (!config) throw new Error('Configuração não encontrada.');
  return config;
}

/** Renda prevista a partir de hoje (vale para o ciclo atual em diante). Devolve o estado anterior. */
export async function definirRendaPrevista(db: FinancyDB, centavos: Centavos, agora: Date = new Date()): Promise<EstadoAjustes> {
  const hoje = hojeISO(agora);
  return db.transaction('rw', db.config, async () => {
    const config = await lerConfig(db);
    const anterior: EstadoAjustes = {
      rendaMensalPrevistaCentavos: config.rendaMensalPrevistaCentavos,
      rendaPrevistaHistorico: config.rendaPrevistaHistorico,
    };
    await db.config.update(1, {
      rendaMensalPrevistaCentavos: centavos,
      rendaPrevistaHistorico: novoHistorico(config.rendaPrevistaHistorico, config.rendaMensalPrevistaCentavos, centavos, hoje),
    });
    return anterior;
  });
}

/** Reserva de segurança a partir de hoje (vale para o ciclo atual em diante). Devolve o estado anterior. */
export async function definirReservaSeguranca(db: FinancyDB, centavos: Centavos, agora: Date = new Date()): Promise<EstadoAjustes> {
  const hoje = hojeISO(agora);
  return db.transaction('rw', db.config, async () => {
    const config = await lerConfig(db);
    const anterior: EstadoAjustes = {
      reservaSegurancaCentavos: config.reservaSegurancaCentavos,
      reservaSegurancaHistorico: config.reservaSegurancaHistorico,
    };
    await db.config.update(1, {
      reservaSegurancaCentavos: centavos,
      reservaSegurancaHistorico: novoHistorico(config.reservaSegurancaHistorico, config.reservaSegurancaCentavos, centavos, hoje),
    });
    return anterior;
  });
}

export async function restaurarAjustes(db: FinancyDB, anterior: EstadoAjustes): Promise<void> {
  await db.config.update(1, { ...anterior });
}

/** Dia em que a semana começa: 0 = domingo, 1 = segunda. */
export async function definirInicioSemana(db: FinancyDB, dia: number): Promise<void> {
  await db.config.update(1, { inicioSemana: dia });
}
