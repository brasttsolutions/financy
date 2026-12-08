import { ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { BotaoOrdenar, LinhaOrdenar, ListaArquivadas } from '../../components/ajustes/Ordenacao';
import { IconeCategoria } from '../../components/IconeCategoria';
import { Pagina } from '../../components/layout/Pagina';
import { LinhaAcao } from '../../components/ui/LinhaAcao';
import { classeLinha } from '../../components/ui/LinhaSelecao';
import { Segmentado } from '../../components/ui/Segmentado';
import { moverCategoria, reativarCategoria } from '../../db/categorias';
import { db } from '../../db/db';
import type { Categoria, TipoCategoria } from '../../db/tipos';
import { useCategorias } from '../../hooks/useDados';

const OPCOES_TIPO: { valor: TipoCategoria; rotulo: string }[] = [
  { valor: 'despesa', rotulo: 'Despesas' },
  { valor: 'receita', rotulo: 'Receitas' },
];

function detalhe(c: Categoria): string | undefined {
  if (c.ehSalario) return 'Salário: define o início do ciclo';
  if (c.tipo === 'despesa' && c.essencial) return 'Essencial';
  return undefined;
}

/** `#/mais/ajustes/categorias?tipo=receita`: o tipo fica no endereço, para voltar da edição na mesma aba. */
export default function Categorias() {
  const [parametros, setParametros] = useSearchParams();
  const tipo: TipoCategoria = parametros.get('tipo') === 'receita' ? 'receita' : 'despesa';
  const categorias = useCategorias(tipo);
  const navegar = useNavigate();
  const [ordenando, setOrdenando] = useState(false);

  const ativas = categorias?.filter((c) => !c.arquivada) ?? [];
  const arquivadas = categorias?.filter((c) => c.arquivada) ?? [];

  return (
    <Pagina titulo="Categorias" voltar>
      <div className="mb-5">
        <Segmentado
          rotulo="Tipo"
          ocultarRotulo
          nome="tipo-categoria"
          opcoes={OPCOES_TIPO}
          valor={tipo}
          onChange={(novo) => {
            setOrdenando(false);
            setParametros({ tipo: novo }, { replace: true });
          }}
        />
      </div>
      {ativas.length > 1 && <BotaoOrdenar ordenando={ordenando} onChange={setOrdenando} />}
      <div className="grupo [--grupo-recuo:50px]">
        {ativas.map((c, i) =>
          ordenando ? (
            <LinhaOrdenar
              key={c.id}
              nome={c.nome}
              primeira={i === 0}
              ultima={i === ativas.length - 1}
              onMover={(direcao) => void moverCategoria(db, c.id, direcao)}
            >
              <IconeCategoria icone={c.icone} tamanho={22} className="shrink-0 text-texto-suave" />
            </LinhaOrdenar>
          ) : (
            <Link key={c.id} to={`/mais/ajustes/categorias/${c.id}`} className={`${classeLinha} pr-3 active:bg-preenchimento`}>
              <IconeCategoria icone={c.icone} tamanho={22} className="shrink-0 text-texto-suave" />
              <span className="min-w-0 flex-1 py-2">
                <span className="block truncate text-corpo">{c.nome}</span>
                {detalhe(c) && <span className="block text-nota text-texto-suave">{detalhe(c)}</span>}
              </span>
              <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="text-texto-suave" />
            </Link>
          ),
        )}
      </div>
      {!ordenando && (
        <div className="grupo mt-4 [--grupo-recuo:50px]">
          <LinhaAcao Icone={Plus} onClick={() => navegar(`/mais/ajustes/categorias/nova?tipo=${tipo}`)}>
            Nova categoria
          </LinhaAcao>
        </div>
      )}
      <p className="mt-2 px-4 text-nota text-texto-suave">
        Arquivar tira a categoria da hora de lançar; os lançamentos dela continuam no histórico e nos relatórios.
      </p>

      <ListaArquivadas itens={arquivadas} onReativar={(id) => void reativarCategoria(db, id)} />
    </Pagina>
  );
}
