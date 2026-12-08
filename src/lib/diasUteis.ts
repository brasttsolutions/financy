import type { DataISO, Feriado } from '../db/tipos';

/** Feriado local como usado nos cálculos (o id do banco não importa aqui). */
export type FeriadoLocal = Omit<Feriado, 'id'>;
import { criarData, diaDaSemana, partesData, somarDias, ultimoDiaDoMes } from './datas';

export interface FeriadoCalculado {
  data: DataISO;
  nome: string;
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher, calendário gregoriano). */
export function pascoa(ano: number): DataISO {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return criarData(ano, mes, dia);
}

/** Feriados nacionais, em ordem de data. */
export function feriadosNacionais(ano: number): FeriadoCalculado[] {
  const feriados: FeriadoCalculado[] = [
    { data: criarData(ano, 1, 1), nome: 'Confraternização Universal' },
    { data: somarDias(pascoa(ano), -2), nome: 'Sexta-feira Santa' },
    { data: criarData(ano, 4, 21), nome: 'Tiradentes' },
    { data: criarData(ano, 5, 1), nome: 'Dia do Trabalho' },
    { data: criarData(ano, 9, 7), nome: 'Independência do Brasil' },
    { data: criarData(ano, 10, 12), nome: 'Nossa Senhora Aparecida' },
    { data: criarData(ano, 11, 2), nome: 'Finados' },
    { data: criarData(ano, 11, 15), nome: 'Proclamação da República' },
  ];
  // Lei 14.759/2023: feriado nacional a partir de 2024.
  if (ano >= 2024) feriados.push({ data: criarData(ano, 11, 20), nome: 'Dia Nacional de Zumbi e da Consciência Negra' });
  feriados.push({ data: criarData(ano, 12, 25), nome: 'Natal' });
  return feriados.sort((x, y) => x.data.localeCompare(y.data));
}

/** Dias sem expediente bancário além dos feriados nacionais. */
function diasSemBanco(ano: number): DataISO[] {
  const p = pascoa(ano);
  return [somarDias(p, -48), somarDias(p, -47), somarDias(p, 60)]; // Carnaval (seg/ter) e Corpus Christi
}

function feriadosLocaisDoAno(locais: FeriadoLocal[], ano: number): DataISO[] {
  const datas: DataISO[] = [];
  for (const f of locais) {
    if (f.mesDia) datas.push(`${ano}-${f.mesDia}`);
    if (f.data && partesData(f.data).ano === ano) datas.push(f.data);
  }
  return datas;
}

export interface Calendario {
  ehDiaUtil(data: DataISO): boolean;
}

export interface OpcoesCalendario {
  /** Só no calendário de salário. Padrão `true` (regra da CLT). */
  sabadoUtil?: boolean;
  feriadosLocais?: FeriadoLocal[];
}

/**
 * - `salario`: segunda a sábado (sábado configurável), menos feriados nacionais e locais.
 * - `bancario`: segunda a sexta, menos feriados nacionais, Carnaval, Corpus Christi e feriados locais.
 */
export function criarCalendario(tipo: 'salario' | 'bancario', opcoes: OpcoesCalendario = {}): Calendario {
  const sabadoUtil = tipo === 'salario' && (opcoes.sabadoUtil ?? true);
  const locais = opcoes.feriadosLocais ?? [];
  const cachePorAno = new Map<number, Set<DataISO>>();

  function feriadosDoAno(ano: number): Set<DataISO> {
    let feriados = cachePorAno.get(ano);
    if (!feriados) {
      feriados = new Set([
        ...feriadosNacionais(ano).map((f) => f.data),
        ...(tipo === 'bancario' ? diasSemBanco(ano) : []),
        ...feriadosLocaisDoAno(locais, ano),
      ]);
      cachePorAno.set(ano, feriados);
    }
    return feriados;
  }

  return {
    ehDiaUtil(data) {
      const semana = diaDaSemana(data);
      if (semana === 0) return false;
      if (semana === 6 && !sabadoUtil) return false;
      return !feriadosDoAno(partesData(data).ano).has(data);
    },
  };
}

/** N-ésimo dia útil do mês (`mes` de 1 a 12). */
export function enesimoDiaUtil(ano: number, mes: number, n: number, cal: Calendario): DataISO {
  let contados = 0;
  for (let dia = 1; dia <= ultimoDiaDoMes(ano, mes); dia++) {
    const data = criarData(ano, mes, dia);
    if (cal.ehDiaUtil(data)) {
      contados += 1;
      if (contados === n) return data;
    }
  }
  throw new Error(`${mes}/${ano} não tem ${n} dias úteis`);
}

/** A própria data, se for dia útil; senão, o próximo dia útil. */
export function proximoDiaUtil(data: DataISO, cal: Calendario): DataISO {
  let atual = data;
  while (!cal.ehDiaUtil(atual)) atual = somarDias(atual, 1);
  return atual;
}
