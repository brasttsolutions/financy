import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { pedirArmazenamentoPersistente } from './lib/armazenamento';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Elemento #root não encontrado');

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Pede ao navegador para não apagar os dados do app. O status aparece em Configurações (Fase 9).
void pedirArmazenamentoPersistente();
