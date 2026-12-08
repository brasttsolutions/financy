import { Link } from 'react-router';
import { ID_FOCO_TECLADO } from '../../App';
import type { Centavos } from '../../db/tipos';
import { formatarBRL, formatarValor } from '../../lib/dinheiro';
import { resumoCiclo, ROTULO_RITMO, type EstadoHeroi } from '../../lib/inicio';
import type { ResultadoOrcamento, Semaforo } from '../../lib/orcamento';
import { Progresso } from '../ui/Progresso';

const COR_RITMO: Record<Semaforo, { ponto: string; texto: string }> = {
  verde: { ponto: 'bg-sucesso', texto: 'text-sucesso-texto' },
  amarelo: { ponto: 'bg-atencao', texto: 'text-atencao-texto' },
  laranja: { ponto: 'bg-aviso', texto: 'text-aviso-texto' },
  vermelho: { ponto: 'bg-perigo', texto: 'text-perigo-texto' },
};

interface Props {
  estado: EstadoHeroi;
  orcamento: ResultadoOrcamento;
}

/** O número grande. O VoiceOver lê o valor inteiro ("R$ 63,97"); o desenho separa o "R$" do número. */
export function NumeroGrande({ centavos, perigo }: { centavos: Centavos; perigo?: boolean }) {
  const texto = formatarValor(centavos);
  return (
    <p className={`flex items-baseline gap-1.5 font-semibold tabular-nums ${perigo ? 'text-perigo-texto' : ''}`}>
      <span className="sr-only">{formatarBRL(centavos)}</span>
      <span aria-hidden="true" className="text-[30px] leading-none tracking-tight">
        R$
      </span>
      {/* Valores muito longos diminuem para caber na largura do iPhone. */}
      <span aria-hidden="true" className={texto.length >= 9 ? 'text-[48px] leading-[52px] tracking-tight' : 'text-destaque'}>
        {texto}
      </span>
    </p>
  );
}

function Ritmo({ semaforo, detalhe }: { semaforo: Semaforo; detalhe: string }) {
  const cor = COR_RITMO[semaforo];
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-subtitulo text-texto-suave">
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${cor.ponto}`} />
      <span className={`font-semibold ${cor.texto}`}>{ROTULO_RITMO[semaforo]}</span>
      <span>· {detalhe}</span>
    </p>
  );
}

const classeTitulo = 'text-corpo font-medium text-texto-suave';

export function Heroi({ estado, orcamento: r }: Props) {
  const { hoje, mes } = r;

  if (estado === 'semRenda') {
    return (
      <section aria-labelledby="titulo-hoje" className="flex flex-col gap-1.5">
        <h1 id="titulo-hoje" className={classeTitulo}>
          Você pode gastar hoje
        </h1>
        <p className="text-titulo font-semibold">Falta lançar sua renda</p>
        <p className="text-subtitulo text-texto-suave">
          Lance o que você recebeu neste ciclo e o app divide o que sobra pelos dias que faltam.
        </p>
        <Link
          to="/novo?tipo=receita"
          // Como no "+": abre o teclado já no toque.
          onClick={() => document.getElementById(ID_FOCO_TECLADO)?.focus()}
          className="mt-3 flex min-h-11 items-center self-start rounded-full bg-marca px-5 text-subtitulo font-semibold text-sobre-marca active:opacity-80"
        >
          Lançar receita
        </Link>
      </section>
    );
  }

  if (estado === 'estourouCiclo') {
    return (
      <section aria-labelledby="titulo-hoje" className="flex flex-col gap-1.5">
        <h1 id="titulo-hoje" className={classeTitulo}>
          O ciclo passou do limite em
        </h1>
        <NumeroGrande centavos={mes.estouroCentavos} perigo />
        <Ritmo semaforo="vermelho" detalhe="esse valor sai do próximo ciclo" />
        <Progresso className="mt-3.5" gastoCentavos={mes.gastoCentavos} limiteCentavos={mes.limiteCentavos} rotulo={resumoCiclo(mes)} />
        <p className="text-nota text-texto-suave">{resumoCiclo(mes)}</p>
      </section>
    );
  }

  const passou = estado === 'passouHoje';
  const detalhe =
    passou && hoje.limiteAmanhaCentavos !== null
      ? `amanhã: ${formatarBRL(hoje.limiteAmanhaCentavos)}`
      : `limite do dia ${formatarBRL(hoje.limiteCentavos)}`;

  return (
    <section aria-labelledby="titulo-hoje" className="flex flex-col gap-1.5">
      <h1 id="titulo-hoje" className={classeTitulo}>
        {passou ? 'Passou do limite de hoje em' : 'Você pode gastar hoje'}
      </h1>
      <NumeroGrande centavos={Math.abs(hoje.podeGastarCentavos)} perigo={passou} />
      <Ritmo semaforo={hoje.semaforo} detalhe={detalhe} />
      <Progresso
        className="mt-3.5"
        gastoCentavos={hoje.gastoCentavos}
        limiteCentavos={hoje.limiteCentavos}
        rotulo={`Gastou ${formatarBRL(hoje.gastoCentavos)} de ${formatarBRL(hoje.limiteCentavos)} hoje`}
      />
      <p className="text-nota text-texto-suave">
        {hoje.gastoCentavos > 0 ? `Gastou ${formatarBRL(hoje.gastoCentavos)} hoje` : 'Nada gasto hoje'}
      </p>
    </section>
  );
}
