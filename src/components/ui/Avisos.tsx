import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

interface AcaoAviso {
  rotulo: string;
  executar: () => void | Promise<void>;
}

export interface NovoAviso {
  mensagem: string;
  /** Segunda linha, menor (ex.: alerta de limite da categoria). */
  detalhe?: string;
  acao?: AcaoAviso;
  /** Padrão: 2 s (pedido da especificação para o aviso pós-lançamento). */
  duracaoMs?: number;
}

interface Aviso {
  id: number;
  mensagem: string;
  detalhe?: string;
  duracaoMs: number;
  acao?: AcaoAviso;
}

interface ContextoAvisos {
  mostrar: (aviso: NovoAviso) => void;
}

const Contexto = createContext<ContextoAvisos | null>(null);

export function useAvisos(): ContextoAvisos {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('useAvisos precisa estar dentro de <AvisosProvider>');
  return contexto;
}

/** Avisos curtos ("toasts") acima da tab bar, anunciados pelo VoiceOver. */
export function AvisosProvider({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const mostrar = useCallback((novo: NovoAviso) => {
    setAviso({ id: Date.now(), mensagem: novo.mensagem, detalhe: novo.detalhe, acao: novo.acao, duracaoMs: novo.duracaoMs ?? 2000 });
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const timer = setTimeout(() => setAviso(null), aviso.duracaoMs);
    return () => clearTimeout(timer);
  }, [aviso]);

  const valor = useMemo(() => ({ mostrar }), [mostrar]);

  return (
    <Contexto.Provider value={valor}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-5 bottom-[calc(var(--abas-topo)+0.75rem)] z-50 mx-auto flex max-w-lg justify-center"
      >
        {aviso && (
          <div
            key={aviso.id}
            className="aviso pointer-events-auto flex w-full items-center gap-3 rounded-2xl bg-texto py-1.5 pr-1.5 pl-4 text-fundo shadow-flutuante"
          >
            <span className="flex-1 py-2">
              <span className="block text-subtitulo font-medium">{aviso.mensagem}</span>
              {aviso.detalhe && <span className="mt-0.5 block text-nota opacity-80">{aviso.detalhe}</span>}
            </span>
            {aviso.acao && (
              <button
                type="button"
                onClick={() => {
                  const acao = aviso.acao;
                  setAviso(null);
                  void acao?.executar();
                }}
                className="min-h-11 rounded-full px-3 text-subtitulo font-semibold text-marca-inversa"
              >
                {aviso.acao.rotulo}
              </button>
            )}
          </div>
        )}
      </div>
    </Contexto.Provider>
  );
}
