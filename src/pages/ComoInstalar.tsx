import { Check, Share, Smartphone, SquarePlus, type LucideIcon } from 'lucide-react';
import { Pagina } from '../components/layout/Pagina';

const PASSOS: { Icone: LucideIcon; titulo: string; detalhe: string }[] = [
  {
    Icone: Share,
    titulo: 'Toque em Compartilhar',
    detalhe: 'O quadrado com a seta para cima. Se ele não estiver na barra do Safari, toque antes em •••.',
  },
  { Icone: SquarePlus, titulo: 'Toque em “Adicionar à Tela de Início”', detalhe: 'Se não aparecer, role a lista para baixo.' },
  { Icone: Check, titulo: 'Toque em Adicionar', detalhe: 'No canto de cima da tela. Se aparecer “Abrir como App Web”, deixe ligado.' },
  { Icone: Smartphone, titulo: 'Abra o Financy pelo ícone', detalhe: 'Na Tela de Início, como qualquer app. Use sempre por ali.' },
];

function Conteudo() {
  return (
    <>
      <p className="mb-6 text-subtitulo text-texto-suave">
        Instalado, o Financy abre em tela cheia, funciona sem internet e fica livre da limpeza automática de dados do Safari.
      </p>
      <ol className="flex flex-col gap-5">
        {PASSOS.map(({ Icone, titulo, detalhe }, i) => (
          <li key={titulo} className="flex gap-4">
            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-superficie text-marca">
              <Icone size={22} strokeWidth={1.75} />
            </span>
            <span className="pt-0.5">
              <span className="block text-corpo font-semibold">
                <span className="sr-only">{i + 1}. </span>
                {titulo}
              </span>
              <span className="block text-subtitulo text-texto-suave">{detalhe}</span>
            </span>
          </li>
        ))}
      </ol>
      <section className="mt-8 rounded-2xl bg-superficie px-4 pt-3.5 pb-4">
        <h2 className="text-corpo font-semibold">Safari e app instalado não se misturam</h2>
        <p className="mt-1 text-subtitulo text-texto-suave">
          O que você lançar no Safari não aparece no app instalado, e vice-versa. Se já lançou algo no Safari, exporte um backup em Mais ›
          Backup e dados e importe no app.
        </p>
      </section>
    </>
  );
}

/** Em Mais: `#/mais/como-instalar`. */
export default function ComoInstalar() {
  return (
    <Pagina titulo="Como instalar no iPhone" voltar>
      <Conteudo />
    </Pagina>
  );
}

/** Antes do primeiro uso, no iPhone fora do app instalado. */
export function InstalarAntes({ onContinuar }: { onContinuar: () => void }) {
  return (
    <div className="mx-auto min-h-dvh max-w-lg px-5 pt-[calc(env(safe-area-inset-top)+2.5rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
      <h1 className="mb-3 text-titulo-grande font-bold">Instale o Financy</h1>
      <Conteudo />
      <button
        type="button"
        onClick={onContinuar}
        className="mt-8 min-h-[54px] w-full rounded-full bg-superficie text-corpo font-semibold text-marca transition-opacity active:opacity-60"
      >
        Continuar no Safari
      </button>
      <p className="mt-2 text-center text-nota text-texto-suave">Vale até você fechar o Safari.</p>
    </div>
  );
}
