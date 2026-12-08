import { useSearchParams } from 'react-router';
import { FormularioLancamento } from '../components/lancamento/FormularioLancamento';
import { useAvisos } from '../components/ui/Avisos';
import { alertaDaCategoria } from '../db/categorias';
import { db } from '../db/db';
import { carregarOrcamento } from '../db/orcamentoAtual';
import type { TipoTransacao } from '../db/tipos';
import {
  excluirLancamento,
  excluirLancamentos,
  registrarPagamento,
  restaurarLancamento,
  salvarLancamento,
  salvarParcelado,
  type DadosLancamento,
} from '../db/transacoes';
import { useDiaAtual } from '../hooks/useDados';
import { useVoltar } from '../hooks/useVoltar';
import { mensagemPosLancamento } from '../lib/mensagens';

const TIPOS_VALIDOS: readonly TipoTransacao[] = ['despesa', 'receita', 'transferencia'];

/** `#/novo?tipo=receita` abre o formulário já no tipo pedido; qualquer outro valor vira despesa. */
function tipoInicial(valor: string | null): TipoTransacao {
  return TIPOS_VALIDOS.find((t) => t === valor) ?? 'despesa';
}

export default function Novo() {
  const hoje = useDiaAtual();
  const voltar = useVoltar();
  const { mostrar } = useAvisos();
  const [parametros] = useSearchParams();

  const inicial: DadosLancamento = {
    tipo: tipoInicial(parametros.get('tipo')),
    valorCentavos: 0,
    data: hoje,
    formaPagamento: 'pix',
    descricao: '',
    tags: [],
    observacao: '',
    pago: true,
    fixa: false,
  };

  /** Grava conforme o caso e devolve como desfazer: pagamento de um previsto, compra parcelada ou lançamento comum. */
  async function gravar(dados: DadosLancamento): Promise<() => Promise<void>> {
    if (dados.contaPrevistaId !== undefined) {
      const anterior = await registrarPagamento(db, dados.contaPrevistaId, {
        valorCentavos: dados.valorCentavos,
        data: dados.data,
        contaId: dados.contaId,
      });
      return () => restaurarLancamento(db, anterior);
    }
    if ((dados.parcelas ?? 1) > 1) {
      const ids = await salvarParcelado(db, dados);
      return () => excluirLancamentos(db, ids);
    }
    const id = await salvarLancamento(db, dados);
    return async () => {
      await excluirLancamento(db, id);
    };
  }

  async function salvar(dados: DadosLancamento) {
    const desfazer = await gravar(dados);
    const [orcamento, alerta] = await Promise.all([
      carregarOrcamento(db),
      dados.tipo === 'despesa' && dados.categoriaId !== undefined ? alertaDaCategoria(db, dados.categoriaId) : undefined,
    ]);
    voltar();
    mostrar({
      mensagem: mensagemPosLancamento(orcamento),
      // Categoria a 80% do limite ou mais: o aviso ganha uma linha e fica um pouco mais na tela.
      detalhe: alerta,
      duracaoMs: alerta ? 3500 : undefined,
      acao: { rotulo: 'Desfazer', executar: desfazer },
    });
  }

  return <FormularioLancamento titulo="Novo lançamento" inicial={inicial} onSalvar={salvar} onCancelar={voltar} focarValor novo />;
}
