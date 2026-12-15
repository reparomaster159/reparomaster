import type { jsPDF } from 'jspdf';

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 15;

// As fontes padrão do PDF só têm letras latinas: troca aspas/travessões e tira emojis
function clean(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\n\x20-\x7E\u00A0-\u00FF]/g, '');
}

export interface PdfFooterData {
  footerName: string;
  footerAddress: string;
  footerPhone: string;
}

// Rodapé de todas as páginas: nome, endereço e telefone da empresa no canto direito embaixo;
// data de geração e número da página no canto esquerdo.
export function drawPdfFooter(doc: jsPDF, data: PdfFooterData): void {
  const total = doc.getNumberOfPages();
  const stamp = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const right = PAGE_W - MARGIN;
  const lineH = 4.2;
  const lastY = PAGE_H - 7;

  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page);

    const lines: { text: string; bold: boolean; size: number }[] = [];
    if (data.footerName) lines.push({ text: clean(data.footerName), bold: true, size: 10 });
    if (data.footerAddress) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const wrapped = doc.splitTextToSize(clean(data.footerAddress), 95) as string[];
      wrapped.slice(0, 2).forEach((text) => lines.push({ text, bold: false, size: 9 }));
    }
    if (data.footerPhone) lines.push({ text: clean(`Tel.: ${data.footerPhone}`), bold: false, size: 9 });

    const startY = lastY - Math.max(lines.length - 1, 0) * lineH;
    doc.setDrawColor(203, 213, 225);
    doc.line(MARGIN, startY - 6, right, startY - 6);

    lines.forEach((line, index) => {
      doc.setFont('helvetica', line.bold ? 'bold' : 'normal');
      doc.setFontSize(line.size);
      doc.setTextColor(line.bold ? 20 : 70, line.bold ? 20 : 80, line.bold ? 20 : 90);
      doc.text(line.text, right, startY + index * lineH, { align: 'right' });
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 140);
    doc.text(clean(`Gerado em ${stamp}  |  Página ${page} de ${total}`), MARGIN, lastY);
  }
}
