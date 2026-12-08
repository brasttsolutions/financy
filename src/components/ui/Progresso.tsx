import type { Centavos } from '../../db/tipos';

interface Props {
  gastoCentavos: Centavos;
  limiteCentavos: Centavos;
  /** Texto lido pelo VoiceOver, ex.: "Gastou R$ 12,50 de R$ 76,47 hoje". */
  rotulo: string;
  /** `meta`: chegar a 100% é bom (sem vermelho; a barra só enche). */
  variante?: 'gasto' | 'meta';
  /** Gasto perto do limite (80% ou mais): barra em `atencao`. */
  atencao?: boolean;
  className?: string;
}

/** Trilho de 4 px: quanto do limite já foi usado. Gasto acima do limite (ou sem limite) → cheio em `perigo`. */
export function Progresso({ gastoCentavos, limiteCentavos, rotulo, variante = 'gasto', atencao, className = '' }: Props) {
  const estourou = variante === 'gasto' && (limiteCentavos <= 0 ? gastoCentavos > 0 : gastoCentavos > limiteCentavos);
  const fracao = estourou ? 1 : limiteCentavos > 0 ? Math.min(1, Math.max(0, gastoCentavos) / limiteCentavos) : 0;
  const cor = estourou ? 'bg-perigo' : atencao ? 'bg-atencao' : 'bg-marca';
  return (
    <div role="img" aria-label={rotulo} className={`h-1 overflow-hidden rounded-full bg-preenchimento ${className}`}>
      <div className={`h-full rounded-full ${cor}`} style={{ width: `${fracao * 100}%` }} />
    </div>
  );
}
