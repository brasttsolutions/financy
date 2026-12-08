import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { FormularioRecorrencia } from '../components/contasFixas/FormularioRecorrencia';
import { useAvisos } from '../components/ui/Avisos';
import { Confirmacao } from '../components/ui/Confirmacao';
import { db } from '../db/db';
import {
  dadosDaRecorrencia,
  excluirRecorrencia,
  restaurarRecorrencia,
  salvarRecorrencia,
  type DadosRecorrencia,
} from '../db/recorrencias';
import { useConfig } from '../hooks/useConfig';
import { useCategorias, useDiaAtual } from '../hooks/useDados';
import { useVoltar } from '../hooks/useVoltar';
import { partesData } from '../lib/datas';

/** `#/mais/contas-fixas/nova?tipo=receita` cria; `#/mais/contas-fixas/7` edita. */
export default function EditarRecorrencia() {
  const { id } = useParams();
  const idNumero = id !== undefined && Number.isInteger(Number(id)) ? Number(id) : undefined;
  const [parametros] = useSearchParams();
  const hoje = useDiaAtual();
  const voltar = useVoltar();
  const { mostrar } = useAvisos();
  const config = useConfig();
  const categoriasReceita = useCategorias('receita');
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  // `null` = criando (ou não encontrada, se havia id).
  const recorrencia = useLiveQuery(
    async () => (idNumero === undefined ? null : ((await db.recorrencias.get(idNumero)) ?? null)),
    [idNumero],
  );

  if (recorrencia === undefined || !config || !categoriasReceita) return null; // carregando

  if (id !== undefined && recorrencia === null) {
    return (
      <div className="mx-auto max-w-lg px-5 pt-[calc(3rem+env(safe-area-inset-top))] text-center">
        <p className="text-subtitulo text-texto-suave">Conta fixa não encontrada.</p>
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

  const padraoReceita = {
    categoriaId: categoriasReceita.find((c) => c.ehSalario)?.id,
    diaUtil: config.ciclo.tipo === 'diaUtil' ? config.ciclo.n : 5,
  };
  const receita = parametros.get('tipo') === 'receita';
  const inicial: DadosRecorrencia = recorrencia
    ? dadosDaRecorrencia(recorrencia)
    : {
        tipo: receita ? 'receita' : 'despesa',
        valorCentavos: 0,
        valorVariavel: false,
        descricao: '',
        categoriaId: receita ? padraoReceita.categoriaId : undefined,
        formaPagamento: receita ? 'pix' : 'boleto',
        frequencia: 'mensal',
        ...(receita ? { diaUtil: padraoReceita.diaUtil } : { diaDoMes: partesData(hoje).dia }),
        inicio: hoje,
        ativa: true,
      };
  const nomeTipo = inicial.tipo === 'receita' ? 'Receita fixa' : 'Conta fixa';

  async function salvar(d: DadosRecorrencia) {
    await salvarRecorrencia(db, d, recorrencia?.id);
    voltar();
    mostrar({ mensagem: recorrencia ? `${nomeTipo} atualizada` : `${nomeTipo} criada` });
  }

  async function excluir() {
    setConfirmarExclusao(false);
    if (!recorrencia) return;
    const excluida = await excluirRecorrencia(db, recorrencia.id);
    voltar();
    if (excluida) {
      mostrar({
        mensagem: `${nomeTipo} excluída`,
        duracaoMs: 4000,
        acao: { rotulo: 'Desfazer', executar: () => restaurarRecorrencia(db, excluida) },
      });
    }
  }

  return (
    <>
      <FormularioRecorrencia
        key={recorrencia?.id ?? 'nova'}
        inicial={inicial}
        editando={recorrencia !== null}
        padraoReceita={padraoReceita}
        onSalvar={salvar}
        onCancelar={voltar}
        onExcluir={recorrencia ? () => setConfirmarExclusao(true) : undefined}
      />
      <Confirmacao
        aberto={confirmarExclusao}
        titulo={`Excluir ${nomeTipo.toLowerCase()}?`}
        mensagem="Os lançamentos ainda pendentes dela saem do app. Os já pagos continuam no extrato."
        rotuloConfirmar="Excluir"
        destrutivo
        onConfirmar={() => void excluir()}
        onCancelar={() => setConfirmarExclusao(false)}
      />
    </>
  );
}
