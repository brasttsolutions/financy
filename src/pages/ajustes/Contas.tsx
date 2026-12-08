import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { BotaoOrdenar, LinhaOrdenar, ListaArquivadas } from '../../components/ajustes/Ordenacao';
import { Pagina } from '../../components/layout/Pagina';
import { useAvisos } from '../../components/ui/Avisos';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { CampoTextoLinha } from '../../components/ui/CampoTextoLinha';
import { CampoValorLinha } from '../../components/ui/CampoValorLinha';
import { LinhaAcao } from '../../components/ui/LinhaAcao';
import { classeLinha, LinhaSelecao } from '../../components/ui/LinhaSelecao';
import { arquivarConta, moverConta, reativarConta, restaurarConta, salvarConta } from '../../db/contas';
import { db } from '../../db/db';
import type { Conta, TipoConta, Transacao } from '../../db/tipos';
import { saldoInicialParaSaldo } from '../../lib/contas';
import { formatarBRL } from '../../lib/dinheiro';
import { saldosDasContas } from '../../lib/inicio';
import { ROTULO_TIPO_CONTA } from '../../lib/rotulos';

export default function Contas() {
  const contas = useLiveQuery(() => db.contas.orderBy('ordem').toArray());
  const transacoes = useLiveQuery(() => db.transacoes.toArray());
  const { mostrar } = useAvisos();
  const [ordenando, setOrdenando] = useState(false);
  const [editando, setEditando] = useState<Conta | 'nova' | null>(null);

  if (!contas || !transacoes) return <Pagina titulo="Contas" voltar />;
  const ativas = contas.filter((c) => !c.arquivada);
  const arquivadas = contas.filter((c) => c.arquivada);
  const { porConta } = saldosDasContas(contas, transacoes);

  return (
    <Pagina titulo="Contas" voltar>
      {ativas.length > 1 && <BotaoOrdenar ordenando={ordenando} onChange={setOrdenando} />}
      <div className="grupo">
        {ativas.map((conta, i) =>
          ordenando ? (
            <LinhaOrdenar
              key={conta.id}
              nome={conta.nome}
              primeira={i === 0}
              ultima={i === ativas.length - 1}
              onMover={(direcao) => void moverConta(db, conta.id, direcao)}
            />
          ) : (
            <button
              key={conta.id}
              type="button"
              onClick={() => setEditando(conta)}
              className={`${classeLinha} w-full pr-3 text-left active:bg-preenchimento`}
            >
              <span className="min-w-0 flex-1 py-2">
                <span className="block truncate text-corpo">{conta.nome}</span>
                <span className="block text-nota text-texto-suave">{ROTULO_TIPO_CONTA[conta.tipo]}</span>
              </span>
              <span className="text-corpo text-texto-suave tabular-nums">{formatarBRL(porConta.get(conta.id) ?? 0)}</span>
              <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="text-texto-suave" />
            </button>
          ),
        )}
      </div>
      {!ordenando && (
        <div className="grupo mt-4 [--grupo-recuo:50px]">
          <LinhaAcao Icone={Plus} onClick={() => setEditando('nova')}>
            Nova conta
          </LinhaAcao>
        </div>
      )}
      <p className="mt-2 px-4 text-nota text-texto-suave">Arquivar tira a conta das listas; os lançamentos dela continuam no histórico.</p>

      <ListaArquivadas itens={arquivadas} onReativar={(id) => void reativarConta(db, id)} />

      <ContaSheet
        conta={editando}
        transacoes={transacoes}
        saldoAtual={editando && editando !== 'nova' ? (porConta.get(editando.id) ?? 0) : 0}
        onFechar={() => setEditando(null)}
        onArquivada={(conta) =>
          mostrar({
            mensagem: 'Conta arquivada',
            duracaoMs: 4000,
            acao: { rotulo: 'Desfazer', executar: () => restaurarConta(db, conta) },
          })
        }
      />
    </Pagina>
  );
}

const TIPOS: TipoConta[] = ['corrente', 'poupanca', 'carteira', 'investimento'];

interface PropsSheet {
  conta: Conta | 'nova' | null;
  transacoes: Transacao[];
  saldoAtual: number;
  onFechar: () => void;
  onArquivada: (conta: Conta) => void;
}

function ContaSheet({ conta, transacoes, saldoAtual, onFechar, onArquivada }: PropsSheet) {
  const existente = conta && conta !== 'nova' ? conta : undefined;
  return (
    <BottomSheet aberto={conta !== null} onFechar={onFechar} titulo={existente ? 'Editar conta' : 'Nova conta'}>
      <FormularioConta
        key={existente?.id ?? 'nova'}
        conta={existente}
        transacoes={transacoes}
        saldoAtual={saldoAtual}
        onFechar={onFechar}
        onArquivada={onArquivada}
      />
    </BottomSheet>
  );
}

function FormularioConta({ conta, transacoes, saldoAtual, onFechar, onArquivada }: Omit<PropsSheet, 'conta'> & { conta?: Conta }) {
  const [nome, setNome] = useState(conta?.nome ?? '');
  const [tipo, setTipo] = useState<TipoConta>(conta?.tipo ?? 'corrente');
  const [saldo, setSaldo] = useState(saldoAtual);
  const [erro, setErro] = useState<string>();

  async function salvar() {
    try {
      const saldoInicialCentavos = conta ? saldoInicialParaSaldo(conta.id, transacoes, saldo) : saldo;
      await salvarConta(db, { nome, tipo, saldoInicialCentavos }, conta?.id);
      onFechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
    }
  }

  async function arquivar() {
    if (!conta) return;
    try {
      await arquivarConta(db, conta.id);
      onFechar();
      onArquivada(conta);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível arquivar.');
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
          placeholder="Ex.: Nubank"
        />
        <LinhaSelecao rotulo="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoConta)}>
          {TIPOS.map((t) => (
            <option key={t} value={t}>
              {ROTULO_TIPO_CONTA[t]}
            </option>
          ))}
        </LinhaSelecao>
        <CampoValorLinha rotulo="Saldo hoje" detalhe="Quanto tem nela agora" valorCentavos={saldo} onChange={setSaldo} />
      </div>
      <p className="mt-2 px-4 text-nota text-texto-suave">
        O app guarda o saldo de antes dos lançamentos, para o histórico continuar batendo.
      </p>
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
      {conta && (
        <button
          type="button"
          onClick={() => void arquivar()}
          className="mt-2 min-h-[54px] w-full rounded-full bg-superficie text-corpo font-semibold text-perigo-texto transition-opacity active:opacity-60"
        >
          Arquivar conta
        </button>
      )}
    </>
  );
}
