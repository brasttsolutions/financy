import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Categoria, Conta, DataISO, Transacao } from '../../db/tipos';
import { rotuloDia } from '../../lib/datas';
import { formatarBRL } from '../../lib/dinheiro';
import { linhasDoExtrato, type GrupoDia } from '../../lib/extrato';
import { ItemTransacao } from './ItemTransacao';

interface Props {
  grupos: GrupoDia[];
  hoje: DataISO;
  categorias: Map<number, Categoria>;
  contas: Map<number, Conta>;
  onAbrirAcoes: (t: Transacao) => void;
  onEditar: (t: Transacao) => void;
  onExcluir: (t: Transacao) => void;
}

/** Lista agrupada por dia, virtualizada na rolagem da janela (aguenta milhares de lançamentos). */
export function ListaExtrato({ grupos, hoje, categorias, contas, onAbrirAcoes, onEditar, onExcluir }: Props) {
  const linhas = useMemo(() => linhasDoExtrato(grupos), [grupos]);

  const listaRef = useRef<HTMLDivElement>(null);
  const [margem, setMargem] = useState(0);
  // Distância da lista até o topo da página (o resumo e a busca ficam acima). Remede a cada render;
  // o setState com o mesmo valor não re-renderiza.
  useLayoutEffect(() => {
    setMargem(listaRef.current?.offsetTop ?? 0);
  });

  const virtualizador = useWindowVirtualizer({
    count: linhas.length,
    estimateSize: (i) => (linhas[i]?.tipo === 'dia' ? 52 : 60),
    overscan: 8,
    scrollMargin: margem,
    getItemKey: (i) => {
      const linha = linhas[i];
      if (!linha) return i;
      return linha.tipo === 'dia' ? `dia-${linha.grupo.data}` : `t-${linha.transacao.id}`;
    },
  });

  return (
    <div ref={listaRef} className="relative" style={{ height: virtualizador.getTotalSize() }}>
      {virtualizador.getVirtualItems().map((v) => {
        const linha = linhas[v.index];
        if (!linha) return null;
        return (
          <div
            key={v.key}
            data-index={v.index}
            ref={virtualizador.measureElement}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${v.start - virtualizador.options.scrollMargin}px)` }}
          >
            {linha.tipo === 'dia' ? (
              <h2 className="flex items-baseline justify-between px-4 pt-6 pb-2 text-nota font-medium text-texto-suave">
                <span className="first-letter:uppercase">{rotuloDia(linha.grupo.data, hoje)}</span>
                <span className="tabular-nums">{formatarBRL(linha.grupo.totalCentavos)}</span>
              </h2>
            ) : (
              <ItemTransacao
                transacao={linha.transacao}
                categoria={linha.transacao.categoriaId !== undefined ? categorias.get(linha.transacao.categoriaId) : undefined}
                // Com uma conta só, repetir o nome dela em toda linha é ruído.
                nomeConta={
                  contas.size > 1 && linha.transacao.contaId !== undefined ? contas.get(linha.transacao.contaId)?.nome : undefined
                }
                onAbrirAcoes={onAbrirAcoes}
                onEditar={onEditar}
                onExcluir={onExcluir}
                primeira={linha.primeira}
                ultima={linha.ultima}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
