import { useRegisterSW } from 'virtual:pwa-register/react';
import { deveProcurarAtualizacao } from '../lib/atualizacao';

let procurandoAoVoltar = false;

/** Ao voltar para o app (ele fica suspenso, sem recarregar), procura versão nova. Uma vez só, mesmo que a tela remonte. */
function procurarAoVoltar(registro: ServiceWorkerRegistration | undefined) {
  if (!registro || procurandoAoVoltar) return;
  procurandoAoVoltar = true;
  let ultima = Date.now(); // o registro acabou de procurar
  document.addEventListener('visibilitychange', () => {
    const agora = Date.now();
    if (document.visibilityState !== 'visible' || !deveProcurarAtualizacao(ultima, agora, navigator.onLine)) return;
    ultima = agora;
    // Sem internet ou servidor fora do ar: tenta de novo na próxima volta.
    registro.update().catch(() => undefined);
  });
}

/** Aviso "Nova versão disponível", exibido quando o service worker encontra uma atualização. */
export function AvisoAtualizacao() {
  const {
    needRefresh: [temAtualizacao, setTemAtualizacao],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, registro) => procurarAoVoltar(registro) });

  if (!temAtualizacao) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-5 bottom-[calc(var(--abas-topo)+0.75rem)] z-50 mx-auto flex max-w-lg items-center gap-1 rounded-2xl bg-texto py-1.5 pr-1.5 pl-4 text-fundo shadow-flutuante"
    >
      <span className="flex-1 py-2 text-subtitulo font-medium">Nova versão disponível</span>
      <button
        type="button"
        onClick={() => setTemAtualizacao(false)}
        className="min-h-11 rounded-full px-3 text-subtitulo opacity-70"
      >
        Depois
      </button>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="min-h-11 rounded-full px-3 text-subtitulo font-semibold text-marca-inversa"
      >
        Atualizar
      </button>
    </div>
  );
}
