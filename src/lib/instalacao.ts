// No iPhone, o app instalado na Tela de Início guarda os dados separado do Safari. Por isso,
// fora do app instalado, o primeiro uso começa ensinando a instalar.

/** iPhone/iPad. O iPad recente se diz "Macintosh"; o toque denuncia. */
export function ehIOS(userAgent: string, pontosDeToque: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && pontosDeToque > 1;
}

/** Aberto pelo ícone: `navigator.standalone` (Safari do iOS) ou `display-mode: standalone`. */
export function estaInstalado(standalone: boolean | undefined, displayModeStandalone: boolean): boolean {
  return standalone === true || displayModeStandalone;
}

export interface SituacaoInicial {
  ios: boolean;
  instalado: boolean;
  /** Tocou em "Continuar no Safari" nesta sessão. */
  dispensouInstalar: boolean;
  onboardingConcluido: boolean;
}

/** O que mostrar antes do app: ensinar a instalar, as boas-vindas ou nada. */
export function telaInicial(s: SituacaoInicial): 'instalar' | 'boasVindas' | undefined {
  if (s.onboardingConcluido) return undefined;
  if (s.ios && !s.instalado && !s.dispensouInstalar) return 'instalar';
  return 'boasVindas';
}

const CHAVE_CONTINUAR_NO_SAFARI = 'financy-continuar-no-safari';

/** Lê a situação do navegador de verdade (fora dos testes). */
export function situacaoDoNavegador(): Omit<SituacaoInicial, 'onboardingConcluido'> {
  const nav = navigator as Navigator & { standalone?: boolean };
  return {
    ios: ehIOS(nav.userAgent, nav.maxTouchPoints),
    instalado: estaInstalado(nav.standalone, matchMedia('(display-mode: standalone)').matches),
    dispensouInstalar: sessionStorage.getItem(CHAVE_CONTINUAR_NO_SAFARI) === '1',
  };
}

export function continuarNoSafari(): void {
  sessionStorage.setItem(CHAVE_CONTINUAR_NO_SAFARI, '1');
}
