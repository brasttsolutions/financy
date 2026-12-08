import type { Categoria, Config, Conta } from './tipos';

type NovaCategoria = Omit<Categoria, 'id' | 'tipo' | 'ordem' | 'arquivada'>;

const DESPESAS: NovaCategoria[] = [
  { nome: 'Moradia', icone: 'casa', cor: '#0f766e', essencial: true },
  { nome: 'Alimentação/Mercado', icone: 'carrinho', cor: '#15803d', essencial: true },
  { nome: 'Restaurantes/Delivery', icone: 'talheres', cor: '#ea580c', essencial: false },
  { nome: 'Transporte', icone: 'onibus', cor: '#2563eb', essencial: true },
  { nome: 'Saúde', icone: 'remedio', cor: '#dc2626', essencial: true },
  { nome: 'Educação', icone: 'livro', cor: '#7c3aed', essencial: true },
  { nome: 'Lazer', icone: 'controle', cor: '#db2777', essencial: false },
  { nome: 'Assinaturas', icone: 'tv', cor: '#9333ea', essencial: false },
  { nome: 'Compras', icone: 'sacola', cor: '#c026d3', essencial: false },
  { nome: 'Contas da casa', icone: 'lampada', cor: '#ca8a04', essencial: true },
  { nome: 'Pets', icone: 'pata', cor: '#a16207', essencial: true },
  { nome: 'Presentes', icone: 'presente', cor: '#e11d48', essencial: false },
  { nome: 'Impostos/Taxas', icone: 'recibo', cor: '#475569', essencial: true },
  { nome: 'Outros', icone: 'caixa', cor: '#64748b', essencial: false },
];

const RECEITAS: NovaCategoria[] = [
  { nome: 'Salário', icone: 'maleta', cor: '#0f766e', essencial: false, ehSalario: true },
  { nome: 'Freela/Extra', icone: 'notebook', cor: '#2563eb', essencial: false },
  { nome: 'Rendimentos', icone: 'grafico', cor: '#15803d', essencial: false },
  { nome: 'Reembolso', icone: 'devolver', cor: '#7c3aed', essencial: false },
  { nome: 'Outros', icone: 'moedas', cor: '#64748b', essencial: false },
];

export const CATEGORIAS_PADRAO: Omit<Categoria, 'id'>[] = [
  ...DESPESAS.map((c, ordem) => ({ ...c, tipo: 'despesa' as const, ordem, arquivada: false })),
  ...RECEITAS.map((c, ordem) => ({ ...c, tipo: 'receita' as const, ordem, arquivada: false })),
];

export const CONTA_PADRAO: Omit<Conta, 'id'> = {
  nome: 'Conta principal',
  tipo: 'corrente',
  saldoInicialCentavos: 0,
  cor: '#0f766e',
  arquivada: false,
  ordem: 0,
};

export const CONFIG_PADRAO: Config = {
  id: 1,
  rendaMensalPrevistaCentavos: 0,
  metaEconomia: { tipo: 'valor', centavos: 0 },
  ciclo: { tipo: 'diaUtil', n: 5, sabadoConta: true, antecipacaoMaxDias: 7 },
  inicioSemana: 1,
  reservaSegurancaCentavos: 0,
  tema: 'auto',
  pinAtivo: false,
  onboardingConcluido: false,
};
