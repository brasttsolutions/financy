import { Download, FileSpreadsheet, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router';
import { Pagina } from '../../components/layout/Pagina';
import { useAvisos } from '../../components/ui/Avisos';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { Confirmacao } from '../../components/ui/Confirmacao';
import { LinhaAcao } from '../../components/ui/LinhaAcao';
import { classeLinha } from '../../components/ui/LinhaSelecao';
import { apagarTudo, contarDados, exportarBackup, importarBackup, marcarBackupFeito } from '../../db/backup';
import { db, VERSAO_BANCO } from '../../db/db';
import { useConfig } from '../../hooks/useConfig';
import { entregarArquivo } from '../../lib/arquivo';
import { gerarCSV, lerArquivoBackup, nomeArquivo, textoPrevia, type Backup as ArquivoBackup } from '../../lib/backup';
import { textoQuando } from '../../lib/investir';

type Importacao = { tipo: 'previa'; backup: ArquivoBackup; texto: string; substitui: boolean } | { tipo: 'erro'; texto: string };

function usePersistente(): boolean | undefined {
  const [persistente, setPersistente] = useState<boolean>();
  useEffect(() => {
    let ativo = true;
    void (navigator.storage?.persisted?.() ?? Promise.resolve(false)).then((valor) => {
      if (ativo) setPersistente(valor);
    });
    return () => {
      ativo = false;
    };
  }, []);
  return persistente;
}

export default function Backup() {
  const config = useConfig();
  const persistente = usePersistente();
  const { mostrar } = useAvisos();
  const navegar = useNavigate();
  const entrada = useRef<HTMLInputElement>(null);
  const [importacao, setImportacao] = useState<Importacao | null>(null);
  const [apagar, setApagar] = useState<0 | 1 | 2>(0);
  const [ocupado, setOcupado] = useState(false);

  async function exportarJSON() {
    if (ocupado) return;
    setOcupado(true);
    try {
      const agora = new Date();
      const backup = await exportarBackup(db, agora);
      const resultado = await entregarArquivo(nomeArquivo('backup', agora, 'json'), JSON.stringify(backup), 'application/json');
      if (resultado === 'cancelado') return;
      await marcarBackupFeito(db, agora);
      mostrar({ mensagem: resultado === 'baixado' ? 'Backup baixado' : 'Backup pronto' });
    } finally {
      setOcupado(false);
    }
  }

  async function exportarCSV() {
    if (ocupado) return;
    setOcupado(true);
    try {
      const [transacoes, contas, categorias] = await Promise.all([db.transacoes.toArray(), db.contas.toArray(), db.categorias.toArray()]);
      await entregarArquivo(nomeArquivo('lancamentos', new Date(), 'csv'), gerarCSV(transacoes, contas, categorias), 'text/csv');
    } finally {
      setOcupado(false);
    }
  }

  async function escolheuArquivo(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = ''; // o mesmo arquivo pode ser escolhido de novo
    if (!arquivo) return;
    const leitura = lerArquivoBackup(await arquivo.text(), VERSAO_BANCO);
    if (!leitura.ok) {
      setImportacao({ tipo: 'erro', texto: leitura.erro });
      return;
    }
    const atual = await contarDados(db);
    setImportacao({ tipo: 'previa', backup: leitura.backup, texto: textoPrevia(atual, leitura.resumo), substitui: atual.lancamentos > 0 });
  }

  async function importar(backup: ArquivoBackup) {
    setImportacao(null);
    await importarBackup(db, backup);
    navegar('/', { replace: true });
    mostrar({ mensagem: 'Backup importado' });
  }

  async function apagarDados() {
    setApagar(0);
    await apagarTudo(db);
    navegar('/', { replace: true });
  }

  const ultimo = config?.ultimoBackupEm;

  return (
    <Pagina titulo="Backup e dados" voltar>
      <p className="mb-5 px-4 text-subtitulo text-texto-suave">
        Seus dados ficam só neste aparelho. Se o app for apagado ou os dados do Safari forem limpos, eles somem. Faça um backup de vez em
        quando e guarde o arquivo no iCloud Drive ou em outro lugar seguro.
      </p>

      <div className="grupo">
        <div className={classeLinha}>
          <span className="flex-1 text-corpo">Último backup</span>
          <span className="text-corpo text-texto-suave">{ultimo === undefined ? 'Nunca' : textoQuando(ultimo, Date.now())}</span>
        </div>
        <div className={classeLinha}>
          <span className="flex-1 text-corpo">Armazenamento</span>
          <span className="text-corpo text-texto-suave">{persistente === undefined ? '' : persistente ? 'Protegido' : 'Não garantido'}</span>
        </div>
      </div>
      {persistente === false && (
        <p className="mt-2 px-4 text-nota text-texto-suave">
          O navegador pode apagar dados de sites pouco usados quando falta espaço. Com o app instalado na Tela de Início isso não acontece; o
          backup protege de qualquer jeito.
        </p>
      )}

      <div className="grupo mt-7 [--grupo-recuo:50px]">
        <LinhaAcao Icone={Download} onClick={() => void exportarJSON()}>
          Exportar backup
        </LinhaAcao>
        <LinhaAcao Icone={FileSpreadsheet} onClick={() => void exportarCSV()}>
          Exportar planilha (CSV)
        </LinhaAcao>
        <LinhaAcao Icone={Upload} onClick={() => entrada.current?.click()}>
          Importar backup
        </LinhaAcao>
      </div>
      <p className="mt-2 px-4 text-nota text-texto-suave">
        O backup é um arquivo .json com tudo do app, menos o PIN. A planilha tem os lançamentos e abre no Numbers ou no Excel.
      </p>
      <input ref={entrada} type="file" accept=".json,application/json" onChange={(e) => void escolheuArquivo(e)} className="hidden" />

      <div className="grupo mt-7 [--grupo-recuo:50px]">
        <LinhaAcao Icone={Trash2} perigo onClick={() => setApagar(1)}>
          Apagar todos os dados
        </LinhaAcao>
      </div>

      <Confirmacao
        aberto={importacao?.tipo === 'previa'}
        titulo="Importar backup?"
        mensagem={importacao?.texto ?? ''}
        rotuloConfirmar={importacao?.tipo === 'previa' && importacao.substitui ? 'Substituir os dados' : 'Importar'}
        destrutivo={importacao?.tipo === 'previa' && importacao.substitui}
        onConfirmar={() => {
          if (importacao?.tipo === 'previa') void importar(importacao.backup);
        }}
        onCancelar={() => setImportacao(null)}
      />
      <BottomSheet aberto={importacao?.tipo === 'erro'} onFechar={() => setImportacao(null)} titulo="Não deu para importar">
        <p className="mb-6 text-subtitulo text-texto-suave">{importacao?.texto}</p>
        <button
          type="button"
          onClick={() => setImportacao(null)}
          className="min-h-[54px] w-full rounded-full bg-superficie text-corpo font-semibold transition-opacity active:opacity-60"
        >
          OK
        </button>
      </BottomSheet>

      <Confirmacao
        aberto={apagar === 1}
        titulo="Apagar todos os dados?"
        mensagem="Lançamentos, contas, metas e ajustes deste aparelho serão apagados. Se quiser guardar, exporte um backup antes."
        rotuloConfirmar="Continuar"
        destrutivo
        onConfirmar={() => setApagar(2)}
        onCancelar={() => setApagar(0)}
      />
      <Confirmacao
        aberto={apagar === 2}
        titulo="Tem certeza?"
        mensagem="Isso não pode ser desfeito."
        rotuloConfirmar="Apagar tudo"
        destrutivo
        onConfirmar={() => void apagarDados()}
        onCancelar={() => setApagar(0)}
      />
    </Pagina>
  );
}
