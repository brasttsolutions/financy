import { Link } from 'react-router';
import { NOME_META_RESERVA } from '../../db/metas';
import type { Meta } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';
import { MESES_DE_RESERVA, textoMeses, type GastoEssencial, type GuardaPorMes, type ProximoPasso as Passo } from '../../lib/investir';
import { NumeroGrande } from '../inicio/Heroi';
import { Progresso } from '../ui/Progresso';

interface Props {
  passo: Passo;
  /** Meta escolhida como reserva (ativa). */
  metaReserva?: Meta;
  onCriarMeta: () => void;
  onEscolherMeta: () => void;
}

const ORIGEM_GUARDA: Record<GuardaPorMes['origem'], string> = {
  meta: 'o plano da meta',
  metaEconomia: 'sua meta de economia',
  sobra: 'o que tem sobrado em média',
};

function textoEssencial(e: GastoEssencial): string {
  const origem =
    e.origem === 'contasFixas' ? 'pelas suas contas fixas essenciais' : e.ciclos === 1 ? 'no último ciclo' : `média dos últimos ${e.ciclos} ciclos`;
  return `${MESES_DE_RESERVA} × ${formatarBRL(e.mediaCentavos)} de gastos essenciais por mês (${origem}).`;
}

const classeRotulo = 'text-subtitulo font-medium text-texto-suave';
const classeTexto = 'text-subtitulo text-texto-suave';
const classeBotao = 'min-h-[54px] w-full rounded-full bg-marca px-5 text-corpo font-semibold text-sobre-marca active:opacity-80';
const classeLinkTexto = 'min-h-11 self-start rounded-full text-subtitulo font-medium text-marca active:opacity-60';

/** O número da tela: a reserva de emergência — quanto deveria ter, quanto já tem e em quanto tempo chega lá. */
export function ProximoPasso({ passo, metaReserva, onCriarMeta, onEscolherMeta }: Props) {
  if (passo.estado === 'semDados') {
    return (
      <section aria-labelledby="titulo-proximo-passo" className="flex flex-col gap-2 px-1">
        <h2 id="titulo-proximo-passo" className={classeRotulo}>
          Seu próximo passo: reserva de emergência
        </h2>
        <p className="text-titulo font-semibold">Ainda não dá para calcular</p>
        <p className={classeTexto}>
          A reserva ideal é {MESES_DE_RESERVA} meses dos seus gastos essenciais. Para calcular, o app precisa de um ciclo completo de
          lançamentos ou de contas fixas em categorias essenciais (moradia, mercado, saúde…).
        </p>
        <Link to="/mais/contas-fixas" className={`${classeLinkTexto} flex items-center`}>
          Cadastrar contas fixas
        </Link>
        <button type="button" onClick={onEscolherMeta} className={classeLinkTexto}>
          Já tenho uma meta para isso
        </button>
      </section>
    );
  }

  if (passo.estado === 'completa') {
    return (
      <section aria-labelledby="titulo-proximo-passo" className="flex flex-col gap-1.5 px-1">
        <h2 id="titulo-proximo-passo" className={classeRotulo}>
          Reserva de emergência completa
        </h2>
        <NumeroGrande centavos={passo.guardadoCentavos} />
        <p className={classeTexto}>
          Guardado em {metaReserva?.nome ?? 'sua meta'}. Cobre {MESES_DE_RESERVA} meses dos seus gastos essenciais
          {passo.essencial ? '' : ' (pelo alvo da meta)'}.
        </p>
        <p className="mt-1 text-subtitulo">
          Próximo passo: com a reserva pronta, dá para pensar em prazos mais longos e, se quiser, numa parte pequena em
          investimentos de risco. Veja o guia abaixo.
        </p>
        <button type="button" onClick={onEscolherMeta} className={classeLinkTexto}>
          Trocar meta
        </button>
      </section>
    );
  }

  const prazo =
    passo.guarda && passo.meses !== undefined
      ? `Guardando ${formatarBRL(passo.guarda.centavos)} por mês (${ORIGEM_GUARDA[passo.guarda.origem]}), você chega lá em ${textoMeses(passo.meses)}.`
      : undefined;

  if (passo.estado === 'guardando') {
    return (
      <section aria-labelledby="titulo-proximo-passo" className="flex flex-col gap-1.5 px-1">
        <h2 id="titulo-proximo-passo" className={classeRotulo}>
          Reserva de emergência{metaReserva && metaReserva.nome !== NOME_META_RESERVA ? ` · ${metaReserva.nome}` : ''}
        </h2>
        <NumeroGrande centavos={passo.guardadoCentavos} />
        <p className={`${classeTexto} tabular-nums`}>de {formatarBRL(passo.idealCentavos)} (reserva ideal)</p>
        <Progresso
          variante="meta"
          gastoCentavos={passo.guardadoCentavos}
          limiteCentavos={passo.idealCentavos}
          rotulo={`${formatarBRL(passo.guardadoCentavos)} de ${formatarBRL(passo.idealCentavos)}`}
          className="my-1.5"
        />
        {passo.essencial && <p className={classeTexto}>Reserva ideal: {textoEssencial(passo.essencial)}</p>}
        <p className="text-subtitulo">
          Faltam <span className="tabular-nums">{formatarBRL(passo.faltaCentavos)}</span>. {prazo ?? <SemGuarda />}
        </p>
        <button type="button" onClick={onEscolherMeta} className={classeLinkTexto}>
          Trocar meta
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby="titulo-proximo-passo" className="flex flex-col gap-1.5 px-1">
      <h2 id="titulo-proximo-passo" className={classeRotulo}>
        Seu próximo passo: reserva de emergência
      </h2>
      <NumeroGrande centavos={passo.idealCentavos} />
      {passo.essencial && <p className={classeTexto}>Reserva ideal: {textoEssencial(passo.essencial)}</p>}
      <p className="text-subtitulo">{prazo ?? <SemGuarda />}</p>
      <p className={classeTexto}>Dinheiro para imprevistos (saúde, conserto, perder a renda), guardado onde dá para sacar no mesmo dia.</p>
      <button type="button" onClick={onCriarMeta} className={`${classeBotao} mt-3`}>
        Criar meta de reserva
      </button>
      <button type="button" onClick={onEscolherMeta} className={`${classeLinkTexto} self-center`}>
        Já tenho uma meta para isso
      </button>
    </section>
  );
}

function SemGuarda() {
  return (
    <>
      Defina quanto guardar por mês em{' '}
      <Link to="/mais/metas" className="font-medium text-marca">
        Metas
      </Link>{' '}
      para saber em quanto tempo chega lá.
    </>
  );
}
