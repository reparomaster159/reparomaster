import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, Share2 } from 'lucide-react';
import PrintFooter from '@/components/PrintFooter';
import Section from '@/components/Section';
import { errorClass, secondaryButtonClass } from '@/components/formStyles';
import { buildCorretivaPdf } from '@/lib/corretivaPdf';
import { formatBR } from '@/lib/dates';
import { printReport, sharePdf } from '@/lib/exportPdf';
import { reportFileName, type ReportData } from '@/lib/report';

function PhotoGrid({ photos, empty, onPhoto }: { photos: string[]; empty: string; onPhoto: (src: string) => void }) {
  if (photos.length === 0) return <p className="text-slate-400">{empty}</p>;
  return (
    <ul className="grid grid-cols-2 gap-3">
      {photos.map((src, index) => (
        <li key={index}>
          <button
            type="button"
            onClick={() => onPhoto(src)}
            aria-label={`Ampliar foto ${index + 1}`}
            className="block aspect-[4/3] w-full overflow-hidden rounded-xl ring-1 ring-petrol-line"
          >
            <img src={src} alt={`Foto ${index + 1}`} className="h-full w-full object-cover" />
          </button>
        </li>
      ))}
    </ul>
  );
}

// Resultado da corretiva: o que aparece depois de GERAR e ao abrir um cadastro pronto
export default function CorretivaReport({ data, onPhoto }: { data: ReportData; onPhoto: (src: string) => void }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    setError('');
    setMessage('');
    setExporting(true);
    try {
      const blob = await buildCorretivaPdf(data);
      const result = await sharePdf(blob, reportFileName(data), `Corretiva - ${data.clientName}`);
      if (result === 'downloaded') setMessage('PDF salvo no aparelho.');
    } catch {
      setError('Não foi possível gerar ou enviar o PDF. Tente de novo.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <Section title="Cliente">
        <p className="text-base font-semibold text-white">{data.clientName}</p>
      </Section>

      <Section title={data.preventiveDate ? `Foto da preventiva (cadastro em ${formatBR(data.preventiveDate)})` : 'Foto da preventiva'}>
        <PhotoGrid photos={data.preventivePhotos} empty="Sem foto cadastrada na preventiva." onPhoto={onPhoto} />
      </Section>

      <Section title="Data">
        <p className="text-base font-semibold text-white">
          {formatBR(data.date)}
          {data.time ? ` às ${data.time}` : ''}
        </p>
      </Section>

      <Section title="Serviço executado">
        <p className="whitespace-pre-wrap break-words text-base text-white">{data.service}</p>
      </Section>

      <Section title="Foto da corretiva">
        <PhotoGrid photos={data.photos} empty="Sem foto cadastrada na corretiva." onPhoto={onPhoto} />
      </Section>

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={printReport} className={secondaryButtonClass}>
          <Printer className="h-4 w-4" />
          Imprimir
        </button>
        <button type="button" onClick={() => void handleExport()} disabled={exporting} className={`${secondaryButtonClass} disabled:opacity-60`}>
          <Share2 className="h-4 w-4" />
          {exporting ? 'Gerando PDF...' : 'Exportar PDF'}
        </button>
      </div>
      {message && <p className="text-center text-xs text-green-200">{message}</p>}
      {error && <p className={errorClass}>{error}</p>}

      <PrintSheet data={data} />
    </>
  );
}

// Versão para papel: fundo branco, escondida na tela e mostrada só na impressão (ver index.css)
function PrintSheet({ data }: { data: ReportData }) {
  const block = 'mb-5 break-inside-avoid';
  const heading = 'mb-1 text-[10px] font-bold uppercase tracking-wider text-gray-500';

  const photos = (list: string[], empty: string) =>
    list.length === 0 ? (
      <p className="text-sm text-gray-500">{empty}</p>
    ) : (
      <div className="grid grid-cols-2 gap-3">
        {list.map((src, index) => (
          <img key={index} src={src} alt={`Foto ${index + 1}`} className="max-h-[70mm] w-full break-inside-avoid rounded border border-gray-300 object-contain" />
        ))}
      </div>
    );

  return createPortal(
    <div id="print-root" className="bg-white text-black">
      <header className="mb-6 border-b-4 border-[#FF7A1A] pb-3">
        <h1 className="text-2xl font-bold">ReparoMaster</h1>
        <p className="text-sm text-gray-700">Relatório de manutenção corretiva</p>
      </header>

      <section className={block}>
        <h2 className={heading}>Cliente</h2>
        <p className="text-lg font-bold">{data.clientName}</p>
      </section>

      <section className={block}>
        <h2 className={heading}>
          {data.preventiveDate ? `Foto da preventiva (cadastro em ${formatBR(data.preventiveDate)})` : 'Foto da preventiva'}
        </h2>
        {photos(data.preventivePhotos, 'Sem foto cadastrada.')}
      </section>

      <section className={block}>
        <h2 className={heading}>Data</h2>
        <p className="text-base font-bold">
          {formatBR(data.date)}
          {data.time ? ` às ${data.time}` : ''}
        </p>
      </section>

      <section className={block}>
        <h2 className={heading}>Serviço executado</h2>
        <p className="whitespace-pre-wrap break-words text-base">{data.service}</p>
      </section>

      <section className={block}>
        <h2 className={heading}>Foto da corretiva</h2>
        {photos(data.photos, 'Sem foto cadastrada.')}
      </section>

      <PrintFooter name={data.footerName} address={data.footerAddress} phone={data.footerPhone} />
    </div>,
    document.body,
  );
}
