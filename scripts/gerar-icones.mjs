// Gera os ícones do app a partir de um SVG: `npm run icones`.
// Os PNGs gerados ficam versionados em public/icons; só é preciso rodar de novo se o desenho mudar.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const COR_FUNDO = '#4A6B57';
const COR_SIMBOLO = '#FFFFFF';
const FONTE = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pastaIcones = join(raiz, 'public', 'icons');

/**
 * @param {object} opcoes
 * @param {number} opcoes.raioCanto raio do canto (0 = quadrado inteiro, para iOS e maskable)
 * @param {number} opcoes.tamanhoFonte tamanho do "R$" num quadro de 512
 */
function svgIcone({ raioCanto, tamanhoFonte }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="${raioCanto}" fill="${COR_FUNDO}"/>
  <text x="256" y="256" dy="0.35em" text-anchor="middle" font-family="${FONTE}" font-weight="700"
        font-size="${tamanhoFonte}" letter-spacing="-6" fill="${COR_SIMBOLO}">R$</text>
</svg>`;
}

function salvarPng(svg, tamanho, nome) {
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: tamanho },
    font: { loadSystemFonts: true, defaultFontFamily: 'Arial' },
  })
    .render()
    .asPng();
  writeFileSync(join(pastaIcones, nome), png);
  console.log(`✓ public/icons/${nome} (${tamanho}×${tamanho})`);
}

mkdirSync(pastaIcones, { recursive: true });

// iOS aplica a própria máscara arredondada: quadrado inteiro, sem transparência.
const quadrado = svgIcone({ raioCanto: 0, tamanhoFonte: 250 });
// Android/desktop: cantos arredondados.
const arredondado = svgIcone({ raioCanto: 112, tamanhoFonte: 250 });
// Maskable: símbolo dentro da zona segura (círculo central de 80%).
const maskable = svgIcone({ raioCanto: 0, tamanhoFonte: 200 });

salvarPng(quadrado, 180, 'apple-touch-icon-180.png');
salvarPng(arredondado, 192, 'icon-192.png');
salvarPng(arredondado, 512, 'icon-512.png');
salvarPng(maskable, 512, 'icon-512-maskable.png');

writeFileSync(join(raiz, 'public', 'favicon.svg'), arredondado);
console.log('✓ public/favicon.svg');
