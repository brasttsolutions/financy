import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Pagina } from '../../components/layout/Pagina';
import { useAvisos } from '../../components/ui/Avisos';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { CampoTextoLinha } from '../../components/ui/CampoTextoLinha';
import { Interruptor } from '../../components/ui/Interruptor';
import { LinhaAcao } from '../../components/ui/LinhaAcao';
import { classeLinha, classeValorLinha } from '../../components/ui/LinhaSelecao';
import { db } from '../../db/db';
import { excluirFeriado, restaurarFeriado, salvarFeriado } from '../../db/feriados';
import type { Feriado } from '../../db/tipos';
import { useDiaAtual } from '../../hooks/useDados';
import { formatarDataBR } from '../../lib/datas';

/** Anuais primeiro (por mês e dia), depois os de um ano só (por data). */
function ordenar(feriados: Feriado[]): Feriado[] {
  const chave = (f: Feriado) => (f.mesDia ? `0${f.mesDia}` : `1${f.data ?? ''}`);
  return [...feriados].sort((a, b) => chave(a).localeCompare(chave(b)));
}

function quando(f: Feriado): string {
  if (f.mesDia) {
    const [mes, dia] = f.mesDia.split('-');
    return `Todo ano, ${dia}/${mes}`;
  }
  return f.data ? formatarDataBR(f.data) : '';
}

export default function Feriados() {
  const feriados = useLiveQuery(() => db.feriados.toArray());
  const { mostrar } = useAvisos();
  const [novo, setNovo] = useState(false);

  async function excluir(f: Feriado) {
    const excluido = await excluirFeriado(db, f.id);
    if (excluido) {
      mostrar({ mensagem: 'Feriado excluído', duracaoMs: 4000, acao: { rotulo: 'Desfazer', executar: () => restaurarFeriado(db, excluido) } });
    }
  }

  return (
    <Pagina titulo="Feriados locais" voltar>
      <p className="mb-5 px-4 text-subtitulo text-texto-suave">
        Os feriados nacionais já entram na conta. Cadastre os da sua cidade ou estado: eles mudam o 5º dia útil e, com ele, o início do ciclo.
      </p>
      {feriados && feriados.length > 0 && (
        <div className="grupo mb-4">
          {ordenar(feriados).map((f) => (
            <div key={f.id} className={`${classeLinha} pr-2`}>
              <span className="min-w-0 flex-1 py-2">
                <span className="block truncate text-corpo">{f.nome}</span>
                <span className="block text-nota text-texto-suave">{quando(f)}</span>
              </span>
              <button
                type="button"
                aria-label={`Excluir ${f.nome}`}
                onClick={() => void excluir(f)}
                className="flex size-11 items-center justify-center rounded-full text-perigo-texto active:bg-preenchimento"
              >
                <Trash2 size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="grupo [--grupo-recuo:50px]">
        <LinhaAcao Icone={Plus} onClick={() => setNovo(true)}>
          Novo feriado
        </LinhaAcao>
      </div>

      <BottomSheet aberto={novo} onFechar={() => setNovo(false)} titulo="Novo feriado">
        <FormularioFeriado onFechar={() => setNovo(false)} />
      </BottomSheet>
    </Pagina>
  );
}

function FormularioFeriado({ onFechar }: { onFechar: () => void }) {
  const hoje = useDiaAtual();
  const [nome, setNome] = useState('');
  const [data, setData] = useState(hoje);
  const [todoAno, setTodoAno] = useState(true);
  const [erro, setErro] = useState<string>();

  async function salvar() {
    try {
      await salvarFeriado(db, { nome, data, todoAno });
      onFechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
    }
  }

  return (
    <>
      <div className="grupo">
        <CampoTextoLinha
          rotulo="Nome"
          valor={nome}
          onChange={(v) => {
            setErro(undefined);
            setNome(v);
          }}
          placeholder="Ex.: Aniversário da cidade"
        />
        <label className={classeLinha}>
          <span className="text-corpo">Data</span>
          <input
            type="date"
            value={data}
            onChange={(e) => {
              setErro(undefined);
              setData(e.target.value);
            }}
            className={classeValorLinha}
          />
        </label>
        <Interruptor rotulo="Repete todo ano" marcado={todoAno} onChange={setTodoAno} className="px-4" />
      </div>
      <div className="min-h-6 pt-2 text-center">
        {erro && (
          <p role="alert" className="text-subtitulo font-medium text-perigo-texto">
            {erro}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => void salvar()}
        className="mt-2 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca transition-opacity active:opacity-80"
      >
        Salvar
      </button>
    </>
  );
}
