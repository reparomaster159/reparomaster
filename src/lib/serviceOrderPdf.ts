import { drawPdfFooter } from '@/lib/pdfFooter';
import { formatBR } from '@/lib/dates';
import type { ServiceOrderReportData } from '@/lib/report';

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 15;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BOTTOM = PAGE_H - 30; // deixa espaço para o rodapé

// As fontes padrão do PDF só têm letras latinas: troca aspas/travessões e tira emojis
function clean(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\n\x20-\x7E\u00A0-\u00FF]/g, '');
}

// Gera o PDF (A4) da ordem de serviço. O jsPDF só é carregado quando o usuário pede o PDF.
export async function buildServiceOrderPdf(data: ServiceOrderReportData): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 0;

  const ensure = (height: number) => {
    if (y + height > BOTTOM) {
      doc.addPage();
      y = MARGIN;
    }
  };

  // Cabeçalho
  doc.setFillColor(11, 31, 42);
  doc.rect(0, 0, PAGE_W, 28, 'F');
  doc.setFillColor(255, 122, 26);
  doc.rect(0, 28, PAGE_W, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('ReparoMaster', MARGIN, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(clean('Ordem de serviço'), MARGIN, 21);
  if (data.code) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(clean(data.code), PAGE_W - MARGIN, 13, { align: 'right' });
  }
  y = 40;

  const label = (text: string) => {
    ensure(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(clean(text).toUpperCase(), MARGIN, y);
    y += 5.5;
  };

  const paragraph = (text: string, size = 11, bold = false, gap = 6) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(20, 20, 20);
    const lines = doc.splitTextToSize(clean(text), CONTENT_W) as string[];
    const lineHeight = size * 0.5;
    for (const line of lines) {
      ensure(lineHeight);
      doc.text(line, MARGIN, y);
      y += lineHeight;
    }
    y += gap;
  };

  const photos = (list: string[]) => {
    if (list.length === 0) {
      paragraph('Sem foto cadastrada.', 10, false, 6);
      return;
    }
    const gap = 5;
    const cellW = (CONTENT_W - gap) / 2;
    const maxH = 75;

    const fit = (src: string) => {
      try {
        const props = doc.getImageProperties(src);
        let w = cellW;
        let h = (w * props.height) / props.width;
        if (h > maxH) {
          h = maxH;
          w = (h * props.width) / props.height;
        }
        return { src, w, h, format: /^data:image\/png/i.test(src) ? 'PNG' : 'JPEG' };
      } catch {
        return null;
      }
    };
    const items = list.map(fit).filter((i): i is NonNullable<ReturnType<typeof fit>> => i !== null);

    for (let i = 0; i < items.length; i += 2) {
      const pair = items.slice(i, i + 2);
      const rowH = Math.max(...pair.map((p) => p.h));
      ensure(rowH + 4);
      pair.forEach((p, col) => {
        const x = MARGIN + col * (cellW + gap);
        doc.addImage(p.src, p.format, x, y, p.w, p.h);
        doc.setDrawColor(203, 213, 225);
        doc.rect(x, y, p.w, p.h);
      });
      y += rowH + 5;
    }
    y += 2;
  };

  // 1. Cliente (nome, endereço e cidade)
  label('Cliente');
  paragraph(data.clientName, 14, true, 2);
  if (data.clientAddress) paragraph(data.clientAddress, 11, false, 1);
  if (data.clientCity) paragraph(data.clientCity, 11, false, 1);
  y += 5;

  // 2. Data e hora
  label('Data e hora');
  paragraph(`${formatBR(data.date)}${data.time ? ` às ${data.time}` : ''}`, 12, true, 3);
  y += 3;

  // 3. Problema relatado
  label('Problema relatado pelo cliente');
  paragraph(data.reportedProblem || '-', 11, false, 6);

  // 4. Serviço executado
  label('Serviço executado');
  paragraph(data.service || '-', 11, false, 6);

  // 5. Fotos
  label('Fotos');
  photos(data.photos);

  // Rodapé de cada página: nome, endereço e telefone da empresa no canto direito
  drawPdfFooter(doc, data);

  return doc.output('blob');
}
