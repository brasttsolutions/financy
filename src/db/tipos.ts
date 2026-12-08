/** Valor em centavos. Sempre inteiro; nunca float. */
export type Centavos = number;

/** Data de calendário no formato `AAAA-MM-DD`, sem fuso. */
export type DataISO = string;

export type TipoConta = 'corrente' | 'poupanca' | 'carteira' | 'investimento';

export interface Conta {
  id: number;
  nome: string;
  tipo: TipoConta;
  saldoInicialCentavos: Centavos;
  cor: string;
  arquivada: boolean;
  ordem: number;
}

export type TipoCategoria = 'receita' | 'despesa';

export interface Categoria {
  id: number;
  nome: string;
  tipo: TipoCategoria;
  /** Chave do ícone (ver `CHAVES_ICONE` em src/db/icones.ts). Valor desconhecido mostra um ícone genérico. */
  icone: string;
  cor: string;
  orcamentoMensalCentavos?: Centavos;
  /** Essencial = "necessidade" na visão 50/30/20. */
  essencial: boolean;
  /** Receitas nesta categoria são o salário (definem o início do ciclo). */
  ehSalario?: boolean;
  ordem: number;
  arquivada: boolean;
}

export type TipoTransacao = 'receita' | 'despesa' | 'transferencia';

export type FormaPagamento = 'pix' | 'boleto' | 'debito' | 'dinheiro' | 'outro';

export interface Transacao {
  id: number;
  tipo: TipoTransacao;
  valorCentavos: Centavos;
  /** Data do lançamento (ou do pagamento, quando pago). */
  data: DataISO;
  /** Vencimento de contas fixas/boletos. */
  vencimento?: DataISO;
  descricao: string;
  categoriaId?: number;
  contaId?: number;
  /** Só em transferências. */
  contaDestinoId?: number;
  pago: boolean;
  formaPagamento: FormaPagamento;
  /** Conta fixa: já reservada no orçamento mensal, não consome o limite diário. */
  fixa: boolean;
  parcelaAtual?: number;
  totalParcelas?: number;
  grupoParcelamentoId?: string;
  recorrenciaId?: number;
  tags: string[];
  observacao?: string;
  /** Epoch em ms. */
  criadoEm: number;
  /** Epoch em ms. */
  atualizadoEm: number;
}

export type Frequencia = 'mensal' | 'semanal' | 'anual';

export interface Recorrencia {
  id: number;
  tipo: 'receita' | 'despesa';
  valorCentavos: Centavos;
  /** Contas de valor variável (luz, água): valor é previsto e corrigido no pagamento. */
  valorVariavel: boolean;
  descricao: string;
  categoriaId: number;
  contaId?: number;
  formaPagamento: FormaPagamento;
  frequencia: Frequencia;
  /** Mensal/anual: dia de vencimento (1–31). */
  diaDoMes?: number;
  /** Mensal: N-ésimo dia útil (ex.: salário no 5º dia útil). */
  diaUtil?: number;
  /** Semanal: 0 = domingo … 6 = sábado. */
  diaDaSemana?: number;
  /** Anual: mês (1–12). */
  mes?: number;
  /** O salário define o início do ciclo financeiro. */
  ehSalario: boolean;
  inicio: DataISO;
  fim?: DataISO;
  ativa: boolean;
  /** Última data até onde os lançamentos já foram gerados (interno; evita recriar o que foi excluído). */
  geradoAte?: DataISO;
}

/** Dinheiro posto na meta (positivo) ou tirado dela (negativo). */
export interface MovimentoMeta {
  data: DataISO;
  valorCentavos: Centavos;
  /** Epoch em ms. */
  criadoEm: number;
}

export interface Meta {
  id: number;
  nome: string;
  valorAlvoCentavos: Centavos;
  /** Total guardado agora (o "Já guardado" do cadastro + os movimentos). */
  valorGuardadoCentavos: Centavos;
  prazo?: DataISO;
  /** Sem prazo: quanto guardar por ciclo (opcional). Com prazo, o valor vem do prazo. */
  aporteMensalCentavos?: Centavos;
  cor: string;
  /** Dinheiro de metas protegidas não entra no "posso gastar": o plano do ciclo é reservado. */
  protegida: boolean;
  arquivada: boolean;
  /** Dia em que a meta foi criada: o plano vale a partir do ciclo desse dia. */
  criadaEm: DataISO;
  /** Histórico de "Guardar"/"Retirar", para saber quanto entrou e saiu em cada ciclo. */
  movimentos: MovimentoMeta[];
}

/** Feriado local (cidade/estado), cadastrado pelo usuário. */
export interface Feriado {
  id: number;
  nome: string;
  /** `MM-DD` para feriado que se repete todo ano. */
  mesDia?: string;
  /** `AAAA-MM-DD` para feriado de um ano só. */
  data?: DataISO;
}

export type RegraCiclo =
  | { tipo: 'calendario' }
  | { tipo: 'diaFixo'; dia: number }
  | { tipo: 'diaUtil'; n: number; sabadoConta: boolean; antecipacaoMaxDias: number };

export type MetaEconomia =
  | { tipo: 'valor'; centavos: Centavos }
  | { tipo: 'percentual'; percentual: number };

/** Um valor da meta de economia e o dia em que ele passou a valer. */
export interface VigenciaMetaEconomia {
  desde: DataISO;
  meta: MetaEconomia;
}

/** Um valor em centavos e o dia em que ele passou a valer (renda prevista, reserva de segurança). */
export interface VigenciaCentavos {
  desde: DataISO;
  centavos: Centavos;
}

export type PreferenciaTema = 'auto' | 'claro' | 'escuro';

export interface Config {
  /** Linha única; sempre 1. */
  id: 1;
  rendaMensalPrevistaCentavos: Centavos;
  /** Desde quando cada valor da renda prevista vale (mesma regra de `metaEconomiaHistorico`). */
  rendaPrevistaHistorico?: VigenciaCentavos[];
  /** Valor atual (o que a tela mostra e o ciclo atual usa). */
  metaEconomia: MetaEconomia;
  /**
   * Desde quando cada valor vale, em ordem: cada um vale para os ciclos que terminam no dia em que
   * foi definido ou depois, para que mudar a meta não refaça as contas de ciclos que já passaram.
   * Sem histórico, `metaEconomia` vale para todos os ciclos.
   */
  metaEconomiaHistorico?: VigenciaMetaEconomia[];
  ciclo: RegraCiclo;
  /** 0 = domingo … 6 = sábado. Padrão 1 (segunda). */
  inicioSemana: number;
  reservaSegurancaCentavos: Centavos;
  /** Desde quando cada valor da reserva de segurança vale (mesma regra de `metaEconomiaHistorico`). */
  reservaSegurancaHistorico?: VigenciaCentavos[];
  tema: PreferenciaTema;
  pinAtivo: boolean;
  pinHash?: string;
  pinSalt?: string;
  /** Quantos dígitos tem o PIN (4 a 6): o teclado confere sozinho ao completar. */
  pinDigitos?: number;
  /** Epoch em ms. */
  ultimoBackupEm?: number;
  onboardingConcluido: boolean;
  /** Início do ciclo em que a sugestão "guardar a sobra do ciclo passado" já foi respondida. */
  sobraAvisadaCiclo?: DataISO;
  /** Meta que guarda a reserva de emergência (tela Investir). */
  metaReservaId?: number;
}

export type IdIndicador = 'selic' | 'cdi' | 'ipca' | 'dolar' | 'bitcoin';

/** Último valor de uma taxa ou cotação pública (tela Investir), guardado para mostrar sem internet. */
export interface Indicador {
  id: IdIndicador;
  /** Taxas: centésimos de ponto percentual (13,75% → 1375). Preços: centavos de real. */
  valor: number;
  /** Variação em 24 h, em centésimos de ponto percentual (só dólar e bitcoin). */
  variacao24h?: number;
  /** Dia a que o valor se refere (para o IPCA, o mês da última medição). */
  referencia: DataISO;
  /** Quando o app buscou o valor (epoch em ms). */
  buscadoEm: number;
}
