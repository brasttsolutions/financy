import { useParams } from 'react-router';
import { useExclusaoLancamento } from '../components/extrato/useExclusaoLancamento';
import { FormularioLancamento } from '../components/lancamento/FormularioLancamento';
import { useAvisos } from '../components/ui/Avisos';
import { db } from '../db/db';
import { atualizarLancamento, dadosDaTransacao, type DadosLancamento } from '../db/transacoes';
import { useTransacao } from '../hooks/useDados';
import { useVoltar } from '../hooks/useVoltar';

export default function Editar() {
  const { id } = useParams();
  const idNumero = Number(id);
  const transacao = useTransacao(Number.isInteger(idNumero) ? idNumero : undefined);
  const voltar = useVoltar();
  const { mostrar } = useAvisos();
  const exclusao = useExclusaoLancamento({ aoExcluir: voltar });

  if (transacao === undefined) return null; // carregando
  if (transacao === null) {
    return (
      <div className="mx-auto max-w-lg px-5 pt-[calc(3rem+env(safe-area-inset-top))] text-center">
        <p className="text-subtitulo text-texto-suave">Lançamento não encontrado.</p>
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

  async function salvar(dados: DadosLancamento) {
    await atualizarLancamento(db, idNumero, dados);
    voltar();
    mostrar({ mensagem: 'Lançamento atualizado' });
  }

  return (
    <>
      <FormularioLancamento
        key={transacao.id}
        titulo="Editar lançamento"
        inicial={dadosDaTransacao(transacao)}
        onSalvar={salvar}
        onCancelar={voltar}
        onExcluir={() => exclusao.pedirExclusao(transacao)}
      />
      {exclusao.painel}
    </>
  );
}
