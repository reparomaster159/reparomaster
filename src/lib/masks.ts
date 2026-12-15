import type { DocumentType } from '@/data/types';

export const onlyDigits = (value: string): string => value.replace(/\D/g, '');

// "0" no padrão = um dígito; qualquer outro caractere é separador
function applyPattern(digits: string, pattern: string): string {
  let i = 0;
  let out = '';
  for (const ch of pattern) {
    if (i >= digits.length) break;
    if (ch === '0') out += digits[i++];
    else out += ch;
  }
  return out;
}

export const DOCUMENT_INFO: Record<DocumentType, { label: string; digits: number; pattern: string; placeholder: string }> = {
  cpf: { label: 'CPF', digits: 11, pattern: '000.000.000-00', placeholder: '000.000.000-00' },
  cnpj: { label: 'CNPJ', digits: 14, pattern: '00.000.000/0000-00', placeholder: '00.000.000/0000-00' },
};

export function maskDocument(type: DocumentType, value: string): string {
  const info = DOCUMENT_INFO[type];
  return applyPattern(onlyDigits(value).slice(0, info.digits), info.pattern);
}

export function guessDocumentType(value: string): DocumentType {
  return onlyDigits(value).length > 11 ? 'cnpj' : 'cpf';
}
