import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** Volta para a tela anterior; se o app abriu direto nesta tela (ex.: atalho #/novo), vai para o Início. */
export function useVoltar(): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return useCallback(() => {
    if (location.key === 'default') void navigate('/', { replace: true });
    else void navigate(-1);
  }, [location.key, navigate]);
}
