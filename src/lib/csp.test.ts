import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import html from '../../index.html?raw';
import mercado from './mercado.ts?raw';

// Política de segurança de conteúdo (meta no index.html): mesmo que algum código malicioso entre na página,
// o navegador só deixa conectar no próprio app e nas 3 APIs do Investir (docs/decisoes.md, Fase 8).

function politica(): Map<string, string[]> {
  const meta = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"\s*\/?>/.exec(html);
  if (!meta?.[1]) return new Map();
  return new Map(
    meta[1]
      .split(';')
      .map((diretiva) => diretiva.trim().split(/\s+/))
      .filter((partes) => partes[0])
      .map(([nome = '', ...valores]) => [nome, valores]),
  );
}

const ordenado = (lista: readonly string[] | undefined) => [...(lista ?? [])].sort();

describe('política de segurança de conteúdo', () => {
  it('o index.html declara a política', () => {
    expect(politica().size).toBeGreaterThan(0);
  });

  it('só conecta no próprio app e nas origens usadas em src/lib/mercado.ts', () => {
    const origens = new Set(mercado.match(/https:\/\/[a-z0-9.-]+/g));
    expect(origens.size).toBe(3);
    expect(ordenado(politica().get('connect-src'))).toEqual(ordenado(["'self'", ...origens]));
  });

  it('scripts só do próprio app e o script do tema, pelo hash', () => {
    const embutidos = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? '');
    expect(embutidos.length).toBeGreaterThan(0);
    const hashes = embutidos.map((codigo) => `'sha256-${createHash('sha256').update(codigo).digest('base64')}'`);
    expect(ordenado(politica().get('script-src'))).toEqual(ordenado(["'self'", ...hashes]));
  });

  it('o resto fica fechado: nada embutido sem hash, sem eval, sem plugins', () => {
    const p = politica();
    expect(p.get('default-src')).toEqual(["'self'"]);
    expect(p.get('object-src')).toEqual(["'none'"]);
    expect(p.get('base-uri')).toEqual(["'none'"]);
    const tudo = [...p.values()].flat();
    expect(tudo).not.toContain("'unsafe-inline'");
    expect(tudo).not.toContain("'unsafe-eval'");
  });
});
