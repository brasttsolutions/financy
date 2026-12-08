import { ChevronLeft, DatabaseBackup, Lock, Plus, Smartphone, X, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { FormularioMetaEconomia } from '../components/metas/MetaEconomiaSheet';
import { useAvisos } from '../components/ui/Avisos';
import { BottomSheet } from '../components/ui/BottomSheet';
import { CampoTextoLinha } from '../components/ui/CampoTextoLinha';
import { CampoValor } from '../components/ui/CampoValor';
import { CampoValorLinha } from '../components/ui/CampoValorLinha';
import { LinhaAcao } from '../components/ui/LinhaAcao';
import { classeLinha, LinhaSelecao } from '../components/ui/LinhaSelecao';
import { ATALHOS_CONTAS_FIXAS, concluirBoasVindas, pularBoasVindas, type ContaFixaInicial, type ContaInicial } from '../db/boasVindas';
import { db } from '../db/db';
import type { Centavos, MetaEconomia } from '../db/tipos';
import { formatarBRL } from '../lib/dinheiro';
import { mesmoNome } from '../lib/ordem';

const TOTAL_PASSOS = 4;
const classePrincipal =
  'min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca transition-opacity active:opacity-80 disabled:opacity-40';

const PROMESSAS: { Icone: LucideIcon; texto: string }[] = [
  { Icone: Lock, texto: 'Seus dados ficam só neste aparelho. Nada vai para a internet.' },
  { Icone: Smartphone, texto: 'Abra sempre pelo ícone na Tela de Início: é lá que os dados ficam.' },
  { Icone: DatabaseBackup, texto: 'Faça backup de vez em quando, em Mais › Backup e dados.' },
];

/** Primeiro uso: boas-vindas e 4 passos (renda, contas fixas, meta de economia, saldos). "Pular" em todos. */
export default function BoasVindas() {
  const navegar = useNavigate();
  const { mostrar } = useAvisos();
  const [passo, setPasso] = useState(0);
  const [renda, setRenda] = useState<Centavos>(0);
  const [fixas, setFixas] = useState<ContaFixaInicial[]>([]);
  const [meta, setMeta] = useState<MetaEconomia>();
  const [contas, setContas] = useState<ContaInicial[]>([{ nome: 'Conta principal', saldoCentavos: 0 }]);
  const [erro, setErro] = useState<string>();
  const [salvando, setSalvando] = useState(false);

  async function concluir(contasFinais: ContaInicial[]) {
    if (salvando) return;
    setSalvando(true);
    try {
      await concluirBoasVindas(db, { rendaCentavos: renda, contasFixas: fixas, metaEconomia: meta, contas: contasFinais });
      navegar('/', { replace: true });
      mostrar({ mensagem: 'Tudo pronto' });
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
      setSalvando(false);
    }
  }

  async function pularTudo() {
    await pularBoasVindas(db);
    navegar('/', { replace: true });
  }

  const avancar = () => setPasso((p) => p + 1);
  const pular = () => (passo === 0 ? void pularTudo() : passo === TOTAL_PASSOS ? void concluir([]) : avancar());
  const contasPreenchidas = contas.filter((c) => c.nome.trim() !== '' || c.saldoCentavos !== 0);

  let conteudo: ReactNode;
  switch (passo) {
    case 0:
      conteudo = (
        <Passo titulo="Boas-vindas ao Financy" texto="Um jeito calmo de saber quanto dá para gastar hoje.">
          <ul className="mt-2 flex flex-col gap-5">
            {PROMESSAS.map(({ Icone, texto }) => (
              <li key={texto} className="flex items-start gap-4">
                <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-superficie text-marca">
                  <Icone size={22} strokeWidth={1.75} />
                </span>
                <span className="pt-2.5 text-corpo">{texto}</span>
              </li>
            ))}
          </ul>
          <Rodape>
            <button type="button" onClick={avancar} className={classePrincipal}>
              Começar
            </button>
          </Rodape>
        </Passo>
      );
      break;
    case 1:
      conteudo = (
        <Passo titulo="Quanto você recebe por mês?" texto="O que cai na conta. Enquanto o salário do ciclo não é lançado, o app usa este valor.">
          <CampoValor id="renda-boas-vindas" rotulo="Renda mensal" valorCentavos={renda} onChange={setRenda} className="mt-6" />
          <Rodape>
            <button type="button" onClick={avancar} className={classePrincipal}>
              Continuar
            </button>
          </Rodape>
        </Passo>
      );
      break;
    case 2:
      conteudo = (
        <Passo titulo="Quais contas chegam todo mês?" texto="Elas saem do que você pode gastar antes de dividir o resto pelos dias.">
          <ContasFixas fixas={fixas} onChange={setFixas} />
          <Rodape>
            <button type="button" onClick={avancar} className={classePrincipal}>
              Continuar
            </button>
          </Rodape>
        </Passo>
      );
      break;
    case 3:
      conteudo = (
        <Passo titulo="Quanto quer guardar por mês?" texto="Sai do ciclo antes de dividir o resto pelos dias. Dá para mudar depois em Metas.">
          <div className="mt-4">
            <FormularioMetaEconomia
              atual={meta ?? { tipo: 'valor', centavos: 0 }}
              rendaCentavos={renda}
              intro={false}
              rotuloSalvar="Continuar"
              onSalvar={(nova) => {
                setMeta(nova.tipo === 'valor' && nova.centavos === 0 ? undefined : nova);
                avancar();
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setMeta(undefined);
              avancar();
            }}
            className="mt-2 min-h-[54px] w-full rounded-full bg-superficie text-corpo font-semibold transition-opacity active:opacity-60"
          >
            Agora não
          </button>
        </Passo>
      );
      break;
    default:
      conteudo = (
        <Passo titulo="Quanto tem em cada conta hoje?" texto="O saldo de agora. Daqui para a frente, o app acompanha pelos lançamentos.">
          <SaldosContas
            contas={contas}
            onChange={(novas) => {
              setErro(undefined);
              setContas(novas);
            }}
          />
          <div className="min-h-6 pt-2 text-center">
            {erro && (
              <p role="alert" className="text-subtitulo font-medium text-perigo-texto">
                {erro}
              </p>
            )}
          </div>
          <Rodape>
            <button type="button" disabled={salvando} onClick={() => void concluir(contasPreenchidas)} className={classePrincipal}>
              Concluir
            </button>
          </Rodape>
        </Passo>
      );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
      <header className="grid h-11 grid-cols-[1fr_auto_1fr] items-center">
        {passo > 0 ? (
          <button
            type="button"
            onClick={() => setPasso((p) => p - 1)}
            className="-ml-2 flex min-h-11 items-center gap-0.5 justify-self-start rounded-full pr-3 text-corpo text-marca active:opacity-60"
          >
            <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
            Voltar
          </button>
        ) : (
          <span />
        )}
        <span className="text-nota text-texto-suave">{passo > 0 ? `${passo} de ${TOTAL_PASSOS}` : ''}</span>
        <button
          type="button"
          onClick={pular}
          disabled={salvando}
          className="min-h-11 justify-self-end rounded-full px-3 text-corpo text-marca active:opacity-60"
        >
          Pular
        </button>
      </header>
      {conteudo}
    </div>
  );
}

function Passo({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col pt-6">
      <h1 className="text-titulo-grande font-bold">{titulo}</h1>
      <p className="mt-2 mb-4 text-subtitulo text-texto-suave">{texto}</p>
      {children}
    </main>
  );
}

/** Botão principal no pé da tela. */
function Rodape({ children }: { children: ReactNode }) {
  return <div className="mt-auto pt-8">{children}</div>;
}

const DIAS = Array.from({ length: 31 }, (_, i) => i + 1);

function ContasFixas({ fixas, onChange }: { fixas: ContaFixaInicial[]; onChange: (fixas: ContaFixaInicial[]) => void }) {
  // `null`: painel fechado; '': "Outra conta" (com nome).
  const [editando, setEditando] = useState<string | null>(null);
  const atalhos = ATALHOS_CONTAS_FIXAS.filter((a) => !fixas.some((f) => mesmoNome(f.descricao, a.descricao)));

  return (
    <>
      {fixas.length > 0 && (
        <div className="grupo mb-5">
          {fixas.map((f, i) => (
            <div key={`${f.descricao}-${i}`} className={`${classeLinha} pr-2`}>
              <span className="min-w-0 flex-1 py-2">
                <span className="block truncate text-corpo">{f.descricao}</span>
                <span className="block text-nota text-texto-suave">Todo dia {f.diaDoMes}</span>
              </span>
              <span className="text-corpo text-texto-suave tabular-nums">{formatarBRL(f.valorCentavos)}</span>
              <button
                type="button"
                aria-label={`Tirar ${f.descricao}`}
                onClick={() => onChange(fixas.filter((_, j) => j !== i))}
                className="flex size-11 items-center justify-center rounded-full text-texto-suave active:bg-preenchimento"
              >
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {atalhos.map((a) => (
          <button
            key={a.descricao}
            type="button"
            onClick={() => setEditando(a.descricao)}
            className="flex min-h-11 items-center gap-1.5 rounded-full bg-superficie pr-4 pl-3 text-subtitulo active:bg-preenchimento"
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" className="text-marca" />
            {a.descricao}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setEditando('')}
          className="flex min-h-11 items-center gap-1.5 rounded-full bg-superficie pr-4 pl-3 text-subtitulo active:bg-preenchimento"
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" className="text-marca" />
          Outra
        </button>
      </div>
      <BottomSheet aberto={editando !== null} onFechar={() => setEditando(null)} titulo={editando || 'Outra conta fixa'}>
        <FormularioContaFixa
          descricao={editando ?? ''}
          onAdicionar={(f) => {
            onChange([...fixas, f]);
            setEditando(null);
          }}
        />
      </BottomSheet>
    </>
  );
}

function FormularioContaFixa({ descricao, onAdicionar }: { descricao: string; onAdicionar: (f: ContaFixaInicial) => void }) {
  const [nome, setNome] = useState(descricao);
  const [valor, setValor] = useState<Centavos>(0);
  const [dia, setDia] = useState(10);
  const [erro, setErro] = useState<string>();
  const comNome = descricao === '';

  function adicionar() {
    if (nome.trim() === '') return setErro('Dê um nome à conta.');
    if (valor <= 0) return setErro('Informe um valor maior que zero.');
    onAdicionar({ descricao: nome.trim(), valorCentavos: valor, diaDoMes: dia });
  }

  return (
    <>
      {comNome && (
        <div className="grupo mb-2">
          <CampoTextoLinha
            rotulo="Nome"
            valor={nome}
            onChange={(v) => {
              setErro(undefined);
              setNome(v);
            }}
            placeholder="Ex.: Academia"
          />
        </div>
      )}
      <CampoValor
        id="valor-conta-fixa"
        rotulo="Valor por mês"
        valorCentavos={valor}
        onChange={(v) => {
          setErro(undefined);
          setValor(v);
        }}
        className="mt-4"
      />
      <div className="mt-1 min-h-6 text-center">
        {erro ? (
          <p role="alert" className="text-subtitulo font-medium text-perigo-texto">
            {erro}
          </p>
        ) : (
          <p className="text-nota text-texto-suave">Se o valor muda todo mês, use uma média.</p>
        )}
      </div>
      <div className="grupo mt-4">
        <LinhaSelecao rotulo="Vence todo dia" value={dia} onChange={(e) => setDia(Number(e.target.value))}>
          {DIAS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </LinhaSelecao>
      </div>
      <button type="button" onClick={adicionar} className={`mt-6 ${classePrincipal}`}>
        Adicionar
      </button>
    </>
  );
}

function SaldosContas({ contas, onChange }: { contas: ContaInicial[]; onChange: (contas: ContaInicial[]) => void }) {
  const alterar = (i: number, parcial: Partial<ContaInicial>) => onChange(contas.map((c, j) => (j === i ? { ...c, ...parcial } : c)));
  return (
    <div className="flex flex-col gap-4">
      {contas.map((conta, i) => (
        <div key={i} className="grupo">
          <CampoTextoLinha rotulo="Nome" valor={conta.nome} onChange={(nome) => alterar(i, { nome })} placeholder="Ex.: Nubank" />
          <CampoValorLinha rotulo="Saldo hoje" valorCentavos={conta.saldoCentavos} onChange={(saldoCentavos) => alterar(i, { saldoCentavos })} />
          {i > 0 && (
            <button
              type="button"
              onClick={() => onChange(contas.filter((_, j) => j !== i))}
              className="min-h-12 w-full px-4 text-left text-corpo text-perigo-texto active:bg-preenchimento"
            >
              Tirar esta conta
            </button>
          )}
        </div>
      ))}
      <div className="grupo [--grupo-recuo:50px]">
        <LinhaAcao Icone={Plus} onClick={() => onChange([...contas, { nome: '', saldoCentavos: 0 }])}>
          Adicionar outra conta
        </LinhaAcao>
      </div>
    </div>
  );
}
