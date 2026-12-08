export type ResultadoArquivo = 'compartilhado' | 'baixado' | 'cancelado';

/**
 * Entrega um arquivo gerado no aparelho: pela folha de compartilhar do iPhone (Salvar em Arquivos,
 * AirDrop…), quando existe; senão, como download. Nada passa por servidor.
 */
export async function entregarArquivo(nome: string, conteudo: string, tipo: string): Promise<ResultadoArquivo> {
  const arquivo = new File([conteudo], nome, { type: tipo });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo] });
      return 'compartilhado';
    } catch (erro) {
      if (erro instanceof DOMException && erro.name === 'AbortError') return 'cancelado';
      // NotAllowedError (o toque "expirou") e outros: cai no download.
    }
  }
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'baixado';
}
