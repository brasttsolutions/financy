import { ArrowLeftRight, Pencil, Trash } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import type { Categoria, Transacao } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';
import { ROTULO_TIPO } from '../../lib/rotulos';
import { IconeCategoria } from '../IconeCategoria';

/** Largura de cada ação revelada ao deslizar. */
const LARGURA_ACAO = 72;
const ABERTO = -2 * LARGURA_ACAO;

interface Props {
  transacao: Transacao;
  categoria?: Categoria;
  nomeConta?: string;
  onAbrirAcoes: (t: Transacao) => void;
  onEditar: (t: Transacao) => void;
  onExcluir: (t: Transacao) => void;
  /** Posição dentro do dia: arredonda os cantos do grupo e tira a divisória da primeira linha. */
  primeira: boolean;
  ultima: boolean;
}

export function tituloTransacao(t: Transacao, categoria?: Categoria): string {
  return t.descricao.trim() || categoria?.nome || ROTULO_TIPO[t.tipo];
}

function valorExibido(t: Transacao): string {
  if (t.tipo === 'receita') return `+${formatarBRL(t.valorCentavos)}`;
  if (t.tipo === 'despesa') return formatarBRL(-t.valorCentavos);
  return formatarBRL(t.valorCentavos);
}

interface Arrasto {
  x: number;
  y: number;
  inicial: number;
  direcao: 'indefinida' | 'horizontal' | 'vertical';
}

/**
 * Linha do extrato. Toque abre as ações; deslizar para a esquerda revela Editar/Excluir
 * (atalho para quem enxerga — o VoiceOver usa o toque, que leva às mesmas ações).
 */
export function ItemTransacao({ transacao: t, categoria, nomeConta, onAbrirAcoes, onEditar, onExcluir, primeira, ultima }: Props) {
  const [deslocamento, setDeslocamento] = useState(0);
  const [arrastando, setArrastando] = useState(false);
  const arrasto = useRef<Arrasto | null>(null);
  const ignorarClique = useRef(false);
  const aberto = deslocamento !== 0 && !arrastando;

  const titulo = tituloTransacao(t, categoria);
  const valor = valorExibido(t);
  const parcela = t.parcelaAtual && t.totalParcelas ? `${t.parcelaAtual}/${t.totalParcelas}` : undefined;
  const detalhes = [t.descricao.trim() ? categoria?.nome : undefined, nomeConta, parcela].filter(Boolean).join(' · ');
  const rotuloAcessivel = [
    titulo,
    valor,
    ROTULO_TIPO[t.tipo],
    parcela ? `parcela ${parcela}` : undefined,
    t.pago ? undefined : 'pendente',
  ]
    .filter(Boolean)
    .join(', ');

  function aoPressionar(e: PointerEvent<HTMLButtonElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    arrasto.current = { x: e.clientX, y: e.clientY, inicial: deslocamento, direcao: 'indefinida' };
  }

  function aoMover(e: PointerEvent<HTMLButtonElement>) {
    const a = arrasto.current;
    if (!a) return;
    const dx = e.clientX - a.x;
    const dy = e.clientY - a.y;
    if (a.direcao === 'indefinida') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      a.direcao = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
      if (a.direcao === 'horizontal') {
        e.currentTarget.setPointerCapture(e.pointerId);
        setArrastando(true);
      }
    }
    if (a.direcao === 'horizontal') setDeslocamento(Math.min(0, Math.max(ABERTO, a.inicial + dx)));
  }

  function aoSoltar() {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a || a.direcao !== 'horizontal') return;
    ignorarClique.current = true;
    setArrastando(false);
    setDeslocamento((d) => (d < ABERTO / 2 ? ABERTO : 0));
  }

  function aoClicar() {
    if (ignorarClique.current) {
      ignorarClique.current = false;
      return;
    }
    if (deslocamento !== 0) setDeslocamento(0);
    else onAbrirAcoes(t);
  }

  function acionar(acao: (t: Transacao) => void) {
    setDeslocamento(0);
    acao(t);
  }

  const classeAcao = 'flex h-full flex-col items-center justify-center gap-1 text-legenda font-semibold';
  const cantos = `${primeira ? 'rounded-t-2xl' : ''} ${ultima ? 'rounded-b-2xl' : ''}`;

  return (
    <div data-linha-transacao className={`relative overflow-hidden bg-superficie ${cantos}`}>
      {/* Fechada, a linha esconde as ações (senão o vermelho vaza pela borda arredondada). */}
      <div
        aria-hidden={!aberto}
        className={`absolute inset-y-0 right-0 flex ${deslocamento === 0 ? 'invisible' : ''}`}
        style={{ width: -ABERTO }}
      >
        <button
          type="button"
          tabIndex={aberto ? 0 : -1}
          onClick={() => acionar(onEditar)}
          className={`${classeAcao} bg-texto-suave text-fundo`}
          style={{ width: LARGURA_ACAO }}
        >
          <Pencil size={20} strokeWidth={1.75} aria-hidden="true" />
          Editar
        </button>
        <button
          type="button"
          tabIndex={aberto ? 0 : -1}
          onClick={() => acionar(onExcluir)}
          className={`${classeAcao} bg-perigo-texto text-white dark:bg-perigo`}
          style={{ width: LARGURA_ACAO }}
        >
          <Trash size={20} strokeWidth={1.75} aria-hidden="true" />
          Excluir
        </button>
      </div>

      <button
        type="button"
        aria-label={rotuloAcessivel}
        onPointerDown={aoPressionar}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onPointerCancel={aoSoltar}
        onClick={aoClicar}
        className={`relative flex min-h-[60px] w-full touch-pan-y items-center gap-3 bg-superficie px-4 py-2 text-left select-none focus-visible:outline-offset-[-2px] active:bg-preenchimento ${
          arrastando ? '' : 'transition-transform duration-200'
        }`}
        style={{ transform: `translateX(${deslocamento}px)` }}
      >
        {/* Divisória entre linhas do mesmo dia, começando depois do ícone (16 + 32 + 12 px). */}
        {!primeira && <span aria-hidden="true" className="absolute top-0 right-0 left-[60px] h-px bg-separador" />}
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-preenchimento text-texto"
        >
          {t.tipo === 'transferencia' ? (
            <ArrowLeftRight size={18} strokeWidth={1.75} />
          ) : (
            <IconeCategoria icone={categoria?.icone} tamanho={18} />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-corpo">{titulo}</span>
          {(detalhes || !t.pago) && (
            <span className="flex items-center gap-1 text-nota text-texto-suave">
              {detalhes && <span className="truncate">{detalhes}</span>}
              {!t.pago && (
                <>
                  {detalhes && <span aria-hidden="true">·</span>}
                  <span className="shrink-0 font-medium text-aviso-texto">Pendente</span>
                </>
              )}
            </span>
          )}
        </span>
        <span
          className={`shrink-0 text-corpo font-medium whitespace-nowrap tabular-nums ${
            t.tipo === 'receita' ? 'text-sucesso-texto' : t.tipo === 'transferencia' ? 'text-texto-suave' : 'text-texto'
          }`}
        >
          {valor}
        </span>
      </button>
    </div>
  );
}
