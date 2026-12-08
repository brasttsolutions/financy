import { useState } from 'react';
import { Link } from 'react-router';
import type { Transacao } from '../../db/tipos';
import { useConfig } from '../../hooks/useConfig';
import { adiarLembreteBackup, lerAdiamentoBackup, precisaLembrarBackup, textoLembreteBackup } from '../../lib/lembretes';

/** "Hora do backup": com lançamentos e mais de 7 dias sem backup. "Depois" volta a lembrar amanhã. */
export function LembreteBackup({ transacoes }: { transacoes: Transacao[] }) {
  const config = useConfig();
  const [adiadoAte, setAdiadoAte] = useState(lerAdiamentoBackup);
  if (!config) return null;
  const agora = Date.now();
  const primeiro = transacoes.reduce<number | undefined>((menor, t) => (menor === undefined || t.criadoEm < menor ? t.criadoEm : menor), undefined);
  if (!precisaLembrarBackup(config.ultimoBackupEm, primeiro, agora, adiadoAte)) return null;

  const classeBotao = 'flex min-h-11 flex-1 items-center justify-center rounded-full px-4 text-subtitulo font-semibold active:opacity-80';
  return (
    <section aria-labelledby="titulo-lembrete-backup" className="rounded-2xl bg-superficie px-4 pt-3.5 pb-4">
      <h2 id="titulo-lembrete-backup" className="text-corpo font-semibold">
        Hora do backup
      </h2>
      <p className="mt-0.5 text-nota text-texto-suave">
        {textoLembreteBackup(config.ultimoBackupEm, agora)} Seus dados ficam só neste aparelho.
      </p>
      <div className="mt-3 flex gap-2">
        <Link to="/mais/ajustes/backup" className={`${classeBotao} bg-marca text-sobre-marca`}>
          Fazer backup
        </Link>
        <button
          type="button"
          onClick={() => {
            adiarLembreteBackup(agora);
            setAdiadoAte(lerAdiamentoBackup());
          }}
          className={`${classeBotao} bg-preenchimento`}
        >
          Depois
        </button>
      </div>
    </section>
  );
}
