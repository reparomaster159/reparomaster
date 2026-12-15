// Códigos automáticos: CL1, CL2... (cliente), PR1, PR2... (preventiva), OS1, OS2... (ordem de serviço)
// O código é guardado no banco quando a migração v2 já foi rodada. Para registros
// antigos sem código guardado, o app calcula um código pela ordem de cadastro,
// então eles também aparecem numerados e o próximo número não repete.

export function codeNumber(code: string | undefined | null, prefix: string): number {
  if (!code) return 0;
  const m = code.trim().toUpperCase().match(new RegExp(`^${prefix}(\\d+)$`));
  return m ? parseInt(m[1], 10) : 0;
}

export function nextCode(existingCodes: (string | undefined | null)[], prefix: string): string {
  const max = existingCodes.reduce((acc, c) => Math.max(acc, codeNumber(c, prefix)), 0);
  return `${prefix}${max + 1}`;
}

// Código que aparece na tela: o guardado, ou um calculado pela posição na lista
// ordenada por data de cadastro (a mais antiga é a 1). A lista precisa vir
// ordenada da mais antiga para a mais nova.
export function displayCode(
  storedCode: string | undefined | null,
  orderedItems: { id: string; code?: string }[],
  id: string,
  prefix: string,
): string {
  if (storedCode) return storedCode;
  const index = orderedItems.findIndex((i) => i.id === id);
  if (index < 0) return '';
  // Se já existem códigos guardados, o calculado começa depois do maior deles,
  // para não repetir um número que já existe.
  const maxStored = orderedItems.reduce((acc, i) => Math.max(acc, codeNumber(i.code, prefix)), 0);
  const base = Math.max(maxStored, 0);
  // Conta quantos itens sem código vêm antes deste (incluindo ele)
  const unnumberedBefore = orderedItems.slice(0, index + 1).filter((i) => !i.code).length;
  return `${prefix}${base + unnumberedBefore}`;
}

export function effectiveCodes<T extends { code?: string }>(items: T[], prefix: string): string[] {
  return items.map((i) => i.code ?? '');
}

export function sortByDateAsc<T extends { date?: string; registeredAt?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const da = a.date ?? a.registeredAt ?? '';
    const db = b.date ?? b.registeredAt ?? '';
    if (da === db) return 0;
    return da < db ? -1 : 1;
  });
}
