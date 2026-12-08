import type { Centavos } from '../db/tipos';
import { formatarBRL } from './dinheiro';
import { estadoDoHeroi } from './inicio';
import type { ResultadoOrcamento } from './orcamento';

/** Texto do aviso mostrado depois de lançar. */
export function mensagemPodeGastarHoje(podeGastarCentavos: Centavos): string {
  return podeGastarCentavos >= 0
    ? `Ainda pode gastar hoje: ${formatarBRL(podeGastarCentavos)}`
    : `Passou do limite de hoje em ${formatarBRL(-podeGastarCentavos)}`;
}

/** Aviso depois de salvar um lançamento: sem renda no ciclo ainda não existe limite do dia. */
export function mensagemPosLancamento(r: ResultadoOrcamento): string {
  return estadoDoHeroi(r) === 'semRenda' ? 'Lançamento salvo' : mensagemPodeGastarHoje(r.hoje.podeGastarCentavos);
}
