import { useState } from 'react';
import type { Centavos, Indicador } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';
import { simularAportes, textoTaxa } from '../../lib/investir';
import { CampoValorLinha } from '../ui/CampoValorLinha';
import { Segmentado } from '../ui/Segmentado';

type Prazo = '12' | '24' | '36' | '60';

const PRAZOS: { valor: Prazo; rotulo: string }[] = [
  { valor: '12', rotulo: '1 ano' },
  { valor: '24', rotulo: '2 anos' },
  { valor: '36', rotulo: '3 anos' },
  { valor: '60', rotulo: '5 anos' },
];

interface Props {
  cdi: Indicador | undefined;
  /** Valor inicial do "por mês" (quanto o usuário já guarda). */
  sugestaoCentavos: Centavos | undefined;
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <li className={`flex min-h-11 items-center justify-between gap-3 px-4 ${forte ? 'font-semibold' : ''}`}>
      <span className="text-corpo">{rotulo}</span>
      <span className="text-corpo tabular-nums">{valor}</span>
    </li>
  );
}

/** "R$ Y/mês a 100% do CDI por N meses": quanto o dinheiro guardado viraria, antes e depois do imposto. */
export function Simulador({ cdi, sugestaoCentavos }: Props) {
  const [aporte, setAporte] = useState<Centavos>(sugestaoCentavos ?? 50000);
  const [prazo, setPrazo] = useState<Prazo>('24');
  const meses = Number(prazo);

  return (
    <section aria-labelledby="titulo-simulador" className="flex flex-col gap-2">
      <h2 id="titulo-simulador" className="ml-1 text-titulo font-semibold">
        Simulador
      </h2>
      <div className="grupo">
        <CampoValorLinha rotulo="Guardar por mês" valorCentavos={aporte} onChange={setAporte} />
      </div>
      <Segmentado rotulo="Por quanto tempo" nome="prazo-simulador" opcoes={PRAZOS} valor={prazo} onChange={setPrazo} />

      {cdi === undefined ? (
        <p className="px-1 text-subtitulo text-texto-suave">
          O simulador usa o CDI do dia. Conecte o celular à internet e toque em Atualizar.
        </p>
      ) : (
        <Resultado aporte={aporte} meses={meses} cdi={cdi} />
      )}
    </section>
  );
}

function Resultado({ aporte, meses, cdi }: { aporte: Centavos; meses: number; cdi: Indicador }) {
  const r = simularAportes(aporte, meses, cdi.valor);
  return (
    <>
      <div aria-live="polite" className="mt-2 flex flex-col gap-2">
        <p className="px-1 text-subtitulo text-texto-suave">
          {formatarBRL(aporte)} por mês a 100% do CDI por {meses} meses
        </p>
        <ul className="grupo" aria-label="Resultado da simulação">
          <Linha rotulo="Você guardou" valor={formatarBRL(r.aportadoCentavos)} />
          <Linha rotulo="Rendeu" valor={formatarBRL(r.rendimentoCentavos)} />
          <Linha rotulo="Imposto de Renda" valor={r.impostoCentavos > 0 ? `−${formatarBRL(r.impostoCentavos)}` : formatarBRL(0)} />
          <Linha rotulo="Você fica com" valor={formatarBRL(r.liquidoCentavos)} forte />
        </ul>
      </div>
      <p className="px-1 text-nota text-texto-suave">
        Conta com o CDI de hoje ({textoTaxa(cdi.valor)} ao ano) parado o tempo todo; o rendimento de verdade muda com a taxa. Imposto pela
        tabela regressiva (CDB e Tesouro); LCI e LCA são isentas.
      </p>
    </>
  );
}
