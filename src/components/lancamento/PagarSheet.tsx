import { useState, type SubmitEvent } from 'react';
import type { Categoria, Transacao } from '../../db/tipos';
import type { Pagamento } from '../../db/transacoes';
import { useContas, useDiaAtual } from '../../hooks/useDados';
import { formatarDataBR } from '../../lib/datas';
import { tituloTransacao } from '../extrato/ItemTransacao';
import { BottomSheet } from '../ui/BottomSheet';
import { CampoValor } from '../ui/CampoValor';
import { classeLinha, classeValorLinha, LinhaSelecao } from '../ui/LinhaSelecao';

interface Props {
  /** Conta pendente a pagar (ou receita a receber); `null` = fechado. */
  transacao: Transacao | null;
  categoria?: Categoria;
  /** O valor veio de uma conta de valor variável (luz, água): é só uma previsão. */
  valorPrevisto?: boolean;
  onFechar: () => void;
  onConfirmar: (t: Transacao, p: Pagamento) => void;
}

/** "Marcar como pago": confirma o valor, o dia e a conta. O vencimento continua o mesmo. */
export function PagarSheet({ transacao: t, categoria, valorPrevisto, onFechar, onConfirmar }: Props) {
  const nome = t ? tituloTransacao(t, categoria) : '';
  const titulo = t?.tipo === 'receita' ? `Receber ${nome}` : `Pagar ${nome}`;
  return (
    <BottomSheet aberto={t !== null} onFechar={onFechar} titulo={titulo}>
      {t && <FormularioPagamento key={t.id} transacao={t} valorPrevisto={valorPrevisto} onConfirmar={onConfirmar} />}
    </BottomSheet>
  );
}

function FormularioPagamento({
  transacao: t,
  valorPrevisto,
  onConfirmar,
}: {
  transacao: Transacao;
  valorPrevisto?: boolean;
  onConfirmar: (t: Transacao, p: Pagamento) => void;
}) {
  const hoje = useDiaAtual();
  const contas = useContas();
  const [valorCentavos, setValorCentavos] = useState(t.valorCentavos);
  const [data, setData] = useState(hoje);
  const [contaEscolhida, setContaEscolhida] = useState(t.contaId);
  const [erro, setErro] = useState('');
  const receita = t.tipo === 'receita';
  const contaId = contaEscolhida ?? contas?.[0]?.id;

  function confirmar(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (valorCentavos <= 0) return setErro('Informe um valor maior que zero.');
    if (data === '') return setErro('Escolha a data.');
    onConfirmar(t, { valorCentavos, data, contaId });
  }

  return (
    <form onSubmit={confirmar} noValidate>
      <p className="-mt-4 text-subtitulo text-texto-suave">
        {receita ? 'Previsto para' : 'Vence em'} {formatarDataBR(t.vencimento ?? t.data)}
        {valorPrevisto && ' · valor previsto, confira'}
      </p>

      <CampoValor
        id="valor-pagamento"
        rotulo={receita ? 'Valor recebido' : 'Valor pago'}
        valorCentavos={valorCentavos}
        onChange={(v) => {
          setErro('');
          setValorCentavos(v);
        }}
        className="mt-6"
      />
      <div className="mt-1 min-h-5 text-center">
        {erro && (
          <p role="alert" className="text-subtitulo font-medium text-perigo-texto">
            {erro}
          </p>
        )}
      </div>

      <div className="grupo mt-4">
        <label className={classeLinha}>
          <span className="text-corpo">{receita ? 'Recebido em' : 'Pago em'}</span>
          <input
            type="date"
            value={data}
            onChange={(e) => {
              setErro('');
              setData(e.target.value);
            }}
            className={classeValorLinha}
          />
        </label>
        {contas && contas.length > 1 && (
          <LinhaSelecao rotulo="Conta" value={contaId ?? ''} onChange={(e) => setContaEscolhida(Number(e.target.value))}>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </LinhaSelecao>
        )}
      </div>

      <button
        type="submit"
        className="mt-6 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca transition-opacity active:opacity-80"
      >
        {receita ? 'Confirmar recebimento' : 'Confirmar pagamento'}
      </button>
    </form>
  );
}
