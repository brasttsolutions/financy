import {
  CalendarDays,
  ChevronRight,
  DatabaseBackup,
  Gauge,
  Landmark,
  Lock,
  PiggyBank,
  Repeat,
  Smartphone,
  Tags,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';
import { Pagina } from '../components/layout/Pagina';
import { Segmentado } from '../components/ui/Segmentado';
import type { PreferenciaTema } from '../db/tipos';
import { atualizarConfig, useConfig } from '../hooks/useConfig';

const OPCOES_TEMA: { valor: PreferenciaTema; rotulo: string }[] = [
  { valor: 'auto', rotulo: 'Automático' },
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
];

interface Item {
  para: string;
  rotulo: string;
  Icone: LucideIcon;
  valor?: string;
}

function Grupo({ titulo, itens }: { titulo?: string; itens: Item[] }) {
  return (
    <section>
      {titulo && <h2 className="mb-2 px-4 text-nota text-texto-suave">{titulo}</h2>}
      <div className="grupo [--grupo-recuo:56px]">
        {itens.map(({ para, rotulo, Icone, valor }) => (
          <Link key={para} to={para} className="flex min-h-12 items-center gap-3 px-4 active:bg-preenchimento">
            <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-marca text-sobre-marca">
              <Icone size={16} strokeWidth={2} />
            </span>
            <span className="flex-1 text-corpo">{rotulo}</span>
            {valor && <span className="text-corpo text-texto-suave">{valor}</span>}
            <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="text-texto-suave" />
          </Link>
        ))}
      </div>
    </section>
  );
}

const PLANEJAMENTO: Item[] = [
  { para: '/mais/contas-fixas', rotulo: 'Contas fixas e recorrências', Icone: Repeat },
  { para: '/mais/orcamento', rotulo: 'Orçamento por categoria', Icone: Gauge },
  { para: '/mais/metas', rotulo: 'Metas', Icone: PiggyBank },
  { para: '/mais/investir', rotulo: 'Investir', Icone: TrendingUp },
];

const AJUSTES: Item[] = [
  { para: '/mais/ajustes/renda', rotulo: 'Renda e orçamento', Icone: Wallet },
  { para: '/mais/ajustes/contas', rotulo: 'Contas', Icone: Landmark },
  { para: '/mais/ajustes/categorias', rotulo: 'Categorias', Icone: Tags },
  { para: '/mais/ajustes/feriados', rotulo: 'Feriados locais', Icone: CalendarDays },
];

export default function Mais() {
  const config = useConfig();

  return (
    <Pagina titulo="Mais">
      <div className="flex flex-col gap-7">
        <Grupo itens={PLANEJAMENTO} />
        <Grupo titulo="Ajustes" itens={AJUSTES} />
        <Grupo
          titulo="Segurança e dados"
          itens={[
            { para: '/mais/ajustes/pin', rotulo: 'Bloqueio com PIN', Icone: Lock, valor: config?.pinAtivo ? 'Ligado' : 'Desligado' },
            { para: '/mais/ajustes/backup', rotulo: 'Backup e dados', Icone: DatabaseBackup },
          ]}
        />

        <Segmentado
          rotulo="Aparência"
          nome="tema"
          opcoes={OPCOES_TEMA}
          valor={config?.tema ?? 'auto'}
          onChange={(tema) => void atualizarConfig({ tema })}
        />

        <Grupo itens={[{ para: '/mais/como-instalar', rotulo: 'Como instalar no iPhone', Icone: Smartphone }]} />
      </div>
    </Pagina>
  );
}
