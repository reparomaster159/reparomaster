import { useState } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, Printer, Share2 } from 'lucide-react';
import PrintFooter from '@/components/PrintFooter';
import Section from '@/components/Section';
import { errorClass, secondaryButtonClass } from '@/components/formStyles';
import { formatBR } from '@/lib/dates';
import { printReport, sharePdf } from '@/lib/exportPdf';
import { serviceOrderFileName, type ServiceOrderReportData } from '@/lib/report';
import { buildServiceOrderPdf } from '@/lib/serviceOrderPdf';

// Resultado da ordem de serviço: aparece depois de GERAR e ao abrir uma ordem pronta
export default function ServiceOrderReport({
  data,
  onPhoto,
}: {
  data: ServiceOrderReportData;
  onPhoto: (src: string) => void;
}) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    setError('');
    setMessage('');
    setExporting(true);
    try {
      const blob = await buildServiceOrderPdf(data);
      const result = await sharePdf(blob, serviceOrderFileName(data), `Ordem de serviço - ${data.clientName}`);
      if (result === 'downloaded') setMessage('PDF salvo no aparelho.');
    } catch {
      setError('Não foi possível gerar ou enviar o PDF. Tente de novo.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      {data.code && (
        <p className="rounded-xl bg-petrol px-4 py-3 text-sm text-slate-200 ring-1 ring-petrol-line">
          Número da ordem: <span className="font-bold text-white">{data.code}</span>
        </p>
      )}
      <Section title="Cliente">
        <p className="text-base font-semibold text-white">{data.clientName}</p>
        {(data.clientAddress || data.clientCity) && (
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>
              {data.clientAddress && <span className="block">{data.clientAddress}</span>}
              {data.clientCity && <span className="block">{data.clientCity}</span>}
            </span>
          </p>
        )}
      </Section>

      <Section title="Data e hora">
        <p className="text-base font-semibold text-white">
          {formatBR(data.date)}
          {data.time ? ` às ${data.time}` : ''}
        </p>
      </Section>

      <Section title="Problema relatado pelo cliente">
        <p className="whitespace-pre-wrap break-words text-base text-white">{data.reportedProblem}</p>
      </Section>

      <Section title="Serviço executado">
        <p className="whitespace-pre-wrap break-words text-base text-white">{data.service}</p>
      </Section>

      <Section title="Fotos">
        {data.photos.length === 0 ? (
          <p className="text-slate-400">Sem foto cadastrada.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3">
            {data.photos.map((src, index) => (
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
        )}
      </Section>

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={printReport} className={secondaryButtonClass}>
          <Printer className="h-4 w-4" />
          Imprimir
        </button>
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={exporting}
          className={`${secondaryButtonClass} disabled:opacity-60`}
        >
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
function PrintSheet({ data }: { data: ServiceOrderReportData }) {
  const block = 'mb-5 break-inside-avoid';
  const heading = 'mb-1 text-[10px] font-bold uppercase tracking-wider text-gray-500';

  return createPortal(
    <div id="print-root" className="bg-white text-black">
      <header className="mb-6 border-b-4 border-[#FF7A1A] pb-3">
        <h1 className="text-2xl font-bold">ReparoMaster</h1>
        <p className="text-sm text-gray-700">
          Ordem de serviço{data.code ? ` ${data.code}` : ''}
        </p>
      </header>

      <section className={block}>
        <h2 className={heading}>Cliente</h2>
        <p className="text-lg font-bold">{data.clientName}</p>
        {data.clientAddress && <p className="text-sm">{data.clientAddress}</p>}
        {data.clientCity && <p className="text-sm">{data.clientCity}</p>}
      </section>

      <section className={block}>
        <h2 className={heading}>Data e hora</h2>
        <p className="text-base font-bold">
          {formatBR(data.date)}
          {data.time ? ` às ${data.time}` : ''}
        </p>
      </section>

      <section className={block}>
        <h2 className={heading}>Problema relatado pelo cliente</h2>
        <p className="whitespace-pre-wrap break-words text-base">{data.reportedProblem}</p>
      </section>

      <section className={block}>
        <h2 className={heading}>Serviço executado</h2>
        <p className="whitespace-pre-wrap break-words text-base">{data.service}</p>
      </section>

      <section className={block}>
        <h2 className={heading}>Fotos</h2>
        {data.photos.length === 0 ? (
          <p className="text-sm text-gray-500">Sem foto cadastrada.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {data.photos.map((src, index) => (
              <img
                key={index}
                src={src}
                alt={`Foto ${index + 1}`}
                className="max-h-[70mm] w-full break-inside-avoid rounded border border-gray-300 object-contain"
              />
            ))}
          </div>
        )}
      </section>

      <PrintFooter name={data.footerName} address={data.footerAddress} phone={data.footerPhone} />
    </div>,
    document.body,
  );
}
