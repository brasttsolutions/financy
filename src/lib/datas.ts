import type { DataISO } from '../db/tipos';

// Datas de calendário como texto `AAAA-MM-DD`. A aritmética é feita em dias UTC,
// então nenhum cálculo depende do fuso do aparelho. Só `hojeISO` olha o relógio.

const MS_POR_DIA = 86_400_000;

const formatadorISO = new Map<string, Intl.DateTimeFormat>();

/** Data de hoje no fuso informado (padrão: São Paulo). */
export function hojeISO(agora: Date = new Date(), fuso = 'America/Sao_Paulo'): DataISO {
  let formatador = formatadorISO.get(fuso);
  if (!formatador) {
    // en-CA formata como AAAA-MM-DD.
    formatador = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' });
    formatadorISO.set(fuso, formatador);
  }
  return formatador.format(agora);
}

function doisDigitos(n: number): string {
  return String(n).padStart(2, '0');
}

/** `mes` de 1 a 12. */
export function criarData(ano: number, mes: number, dia: number): DataISO {
  return `${ano}-${doisDigitos(mes)}-${doisDigitos(dia)}`;
}

export function partesData(data: DataISO): { ano: number; mes: number; dia: number } {
  const [ano, mes, dia] = data.split('-').map(Number);
  if (ano === undefined || mes === undefined || dia === undefined || Number.isNaN(ano + mes + dia)) {
    throw new Error(`Data inválida: ${data}`);
  }
  return { ano, mes, dia };
}

function paraDiaUTC(data: DataISO): number {
  const { ano, mes, dia } = partesData(data);
  return Date.UTC(ano, mes - 1, dia) / MS_POR_DIA;
}

function deDiaUTC(diaUTC: number): DataISO {
  const d = new Date(diaUTC * MS_POR_DIA);
  return criarData(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function somarDias(data: DataISO, dias: number): DataISO {
  return deDiaUTC(paraDiaUTC(data) + dias);
}

/** Quantos dias de `de` até `ate` (negativo se `ate` vier antes). */
export function diferencaEmDias(de: DataISO, ate: DataISO): number {
  return paraDiaUTC(ate) - paraDiaUTC(de);
}

/** 0 = domingo … 6 = sábado. */
export function diaDaSemana(data: DataISO): number {
  return new Date(paraDiaUTC(data) * MS_POR_DIA).getUTCDay();
}

export function ultimoDiaDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

export function somarMeses(ano: number, mes: number, meses: number): { ano: number; mes: number } {
  const indice = ano * 12 + (mes - 1) + meses;
  return { ano: Math.floor(indice / 12), mes: (((indice % 12) + 12) % 12) + 1 };
}

/** Primeiro dia da semana que contém `data`. `inicioSemana`: 0 = domingo … 6 = sábado. */
export function inicioDaSemana(data: DataISO, inicioSemana: number): DataISO {
  const recuo = (diaDaSemana(data) - inicioSemana + 7) % 7;
  return somarDias(data, -recuo);
}

/** `AAAA-MM-DD` → `dd/mm/aaaa`. */
export function formatarDataBR(data: DataISO): string {
  const { ano, mes, dia } = partesData(data);
  return `${doisDigitos(dia)}/${doisDigitos(mes)}/${ano}`;
}

const formatadorDia = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const formatadorDiaComAno = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "Hoje", "Ontem", "Amanhã" ou "quarta-feira, 2 de dezembro" (com o ano, se for outro). */
export function rotuloDia(data: DataISO, hoje: DataISO): string {
  const diferenca = diferencaEmDias(hoje, data);
  if (diferenca === 0) return 'Hoje';
  if (diferenca === -1) return 'Ontem';
  if (diferenca === 1) return 'Amanhã';
  const instante = new Date(paraDiaUTC(data) * MS_POR_DIA);
  const mesmoAno = partesData(data).ano === partesData(hoje).ano;
  return (mesmoAno ? formatadorDia : formatadorDiaComAno).format(instante);
}

function instanteUTC(data: DataISO): Date {
  return new Date(paraDiaUTC(data) * MS_POR_DIA);
}

const formatadorLongo = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const formatadorDiaMes = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const formatadorSemana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' });
const formatadorSemanaCurta = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' });

/** "Sexta-feira, 4 de dezembro". */
export function formatarDataLonga(data: DataISO): string {
  const texto = formatadorLongo.format(instanteUTC(data));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "6 de jan.". */
export function formatarDiaMesCurto(data: DataISO): string {
  return formatadorDiaMes.format(instanteUTC(data));
}

/** "domingo", "segunda-feira"… */
export function nomeDiaSemana(data: DataISO): string {
  return formatadorSemana.format(instanteUTC(data));
}

/** "seg", "ter"… (sem o ponto da abreviação). */
export function diaSemanaCurto(data: DataISO): string {
  return formatadorSemanaCurta.format(instanteUTC(data)).replace('.', '');
}

export function menorData(a: DataISO, b: DataISO): DataISO {
  return a <= b ? a : b;
}

export function maiorData(a: DataISO, b: DataISO): DataISO {
  return a >= b ? a : b;
}
