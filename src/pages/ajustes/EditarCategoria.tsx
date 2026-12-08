import { useLiveQuery } from 'dexie-react-hooks';
import { useId, useState, type SubmitEvent } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { IconeCategoria } from '../../components/IconeCategoria';
import { useAvisos } from '../../components/ui/Avisos';
import { CampoTextoLinha } from '../../components/ui/CampoTextoLinha';
import { Interruptor } from '../../components/ui/Interruptor';
import { arquivarCategoria, restaurarCategorias, salvarCategoria, type DadosCategoria } from '../../db/categorias';
import { db } from '../../db/db';
import { CHAVES_ICONE } from '../../db/icones';
import type { Categoria, TipoCategoria } from '../../db/tipos';
import { useVoltar } from '../../hooks/useVoltar';

/** `#/mais/ajustes/categorias/nova?tipo=despesa` cria; `#/mais/ajustes/categorias/3` edita. */
export default function EditarCategoria() {
  const { id } = useParams();
  const [parametros] = useSearchParams();
  const idNumero = id !== undefined && Number.isInteger(Number(id)) ? Number(id) : undefined;
  const voltar = useVoltar();
  // `null` = criando (ou não encontrada, se havia id).
  const categoria = useLiveQuery(async () => (idNumero === undefined ? null : ((await db.categorias.get(idNumero)) ?? null)), [idNumero]);

  if (categoria === undefined) return null;
  if (id !== undefined && categoria === null) {
    return (
      <div className="mx-auto max-w-lg px-5 pt-[calc(3rem+env(safe-area-inset-top))] text-center">
        <p className="text-subtitulo text-texto-suave">Categoria não encontrada.</p>
        <button
          type="button"
          onClick={voltar}
          className="mt-6 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca active:opacity-80"
        >
          Voltar
        </button>
      </div>
    );
  }
  const tipo: TipoCategoria = categoria?.tipo ?? (parametros.get('tipo') === 'receita' ? 'receita' : 'despesa');
  return <Formulario key={categoria?.id ?? 'nova'} categoria={categoria ?? undefined} tipo={tipo} />;
}

function Formulario({ categoria, tipo }: { categoria?: Categoria; tipo: TipoCategoria }) {
  const idForm = useId();
  const idIcones = useId();
  const voltar = useVoltar();
  const { mostrar } = useAvisos();
  const [dados, setDados] = useState<DadosCategoria>({
    nome: categoria?.nome ?? '',
    tipo,
    icone: categoria?.icone ?? (tipo === 'receita' ? 'moedas' : 'caixa'),
    essencial: categoria?.essencial ?? false,
    ehSalario: categoria?.ehSalario ?? false,
  });
  const [erro, setErro] = useState<string>();
  const [salvando, setSalvando] = useState(false);

  const alterar = (parcial: Partial<DadosCategoria>) => {
    setErro(undefined);
    setDados((atual) => ({ ...atual, ...parcial }));
  };

  async function salvar(e?: SubmitEvent<HTMLFormElement>) {
    e?.preventDefault();
    if (salvando) return;
    setSalvando(true);
    try {
      await salvarCategoria(db, dados, categoria?.id);
      voltar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.');
      setSalvando(false);
    }
  }

  async function arquivar() {
    if (!categoria) return;
    try {
      await arquivarCategoria(db, categoria.id);
      voltar();
      mostrar({
        mensagem: 'Categoria arquivada',
        duracaoMs: 4000,
        acao: { rotulo: 'Desfazer', executar: () => restaurarCategorias(db, [categoria]) },
      });
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível arquivar.');
    }
  }

  return (
    <div className="min-h-dvh pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <header className="sticky top-0 z-10 bg-vidro pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto grid h-11 max-w-lg grid-cols-[1fr_auto_1fr] items-center px-2">
          <button
            type="button"
            onClick={voltar}
            className="min-h-11 justify-self-start rounded-full px-3 text-corpo text-marca active:opacity-60"
          >
            Cancelar
          </button>
          <h1 className="text-corpo font-semibold">{categoria ? 'Editar categoria' : 'Nova categoria'}</h1>
          <button
            type="submit"
            form={idForm}
            disabled={salvando}
            className="min-h-11 justify-self-end rounded-full px-3 text-corpo font-semibold text-marca active:opacity-60 disabled:opacity-40"
          >
            Salvar
          </button>
        </div>
      </header>

      <form
        id={idForm}
        onSubmit={(e) => void salvar(e)}
        noValidate
        className="mx-auto max-w-lg px-5 pt-6 pb-[calc(2rem+env(safe-area-inset-bottom))]"
      >
        <p className="mb-2 px-4 text-nota text-texto-suave">{tipo === 'receita' ? 'Receita' : 'Despesa'}</p>
        <div className="grupo">
          <CampoTextoLinha
            rotulo="Nome"
            valor={dados.nome}
            onChange={(nome) => alterar({ nome })}
            placeholder={tipo === 'receita' ? 'Ex.: Aluguel recebido' : 'Ex.: Academia'}
          />
        </div>
        <div className="min-h-6 pt-2 text-center">
          {erro && (
            <p role="alert" className="text-subtitulo font-medium text-perigo-texto">
              {erro}
            </p>
          )}
        </div>

        <p id={idIcones} className="mt-3 mb-2 px-4 text-nota text-texto-suave">
          Ícone
        </p>
        <div role="radiogroup" aria-labelledby={idIcones} className="grid grid-cols-6 gap-1 rounded-2xl bg-superficie p-2">
          {CHAVES_ICONE.map((chave) => (
            <label
              key={chave}
              className="flex aspect-square cursor-pointer items-center justify-center rounded-xl text-texto-suave transition-colors has-checked:bg-marca has-checked:text-sobre-marca has-focus-visible:outline-2 has-focus-visible:outline-marca"
            >
              <input
                type="radio"
                name="icone"
                value={chave}
                aria-label={chave}
                checked={dados.icone === chave}
                onChange={() => alterar({ icone: chave })}
                className="sr-only"
              />
              <IconeCategoria icone={chave} tamanho={22} />
            </label>
          ))}
        </div>

        <div className="grupo mt-7">
          {tipo === 'despesa' ? (
            <Interruptor
              rotulo="Essencial"
              detalhe="Necessidade, na divisão 50/30/20"
              marcado={dados.essencial}
              onChange={(essencial) => alterar({ essencial })}
              className="px-4"
            />
          ) : (
            <Interruptor
              rotulo="É o salário"
              detalhe="Define quando o ciclo começa"
              marcado={dados.ehSalario}
              onChange={(ehSalario) => alterar({ ehSalario })}
              className="px-4"
            />
          )}
        </div>

        <button
          type="submit"
          disabled={salvando}
          className="mt-8 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca transition-opacity active:opacity-80 disabled:opacity-40"
        >
          Salvar
        </button>
        {categoria && !categoria.arquivada && (
          <button
            type="button"
            onClick={() => void arquivar()}
            className="mt-2 min-h-[54px] w-full rounded-full bg-superficie text-corpo font-semibold text-perigo-texto transition-opacity active:opacity-60"
          >
            Arquivar categoria
          </button>
        )}
      </form>
    </div>
  );
}
