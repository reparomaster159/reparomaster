import { Capacitor } from '@capacitor/core';

export type ShareResult = 'shared' | 'downloaded' | 'cancelled';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('Não foi possível ler o PDF.'));
    reader.readAsDataURL(blob);
  });
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// Abre a lista de destinos do celular (WhatsApp, e-mail, Drive, Bluetooth...) com o PDF anexado.
// No navegador sem essa lista, o PDF é baixado.
export async function sharePdf(blob: Blob, fileName: string, title: string): Promise<ShareResult> {
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);
    const data = await blobToBase64(blob);
    const { uri } = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
    try {
      await Share.share({ title, text: title, url: uri, dialogTitle: 'Exportar PDF' });
      return 'shared';
    } catch (e) {
      if (/cancel/i.test(String((e as Error)?.message ?? ''))) return 'cancelled';
      throw e;
    }
  }

  const file = new File([blob], fileName, { type: 'application/pdf' });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
      throw e;
    }
  }

  download(blob, fileName);
  return 'downloaded';
}

// Imprime só o relatório (o resto da tela some pelo CSS de impressão).
// No app Android a impressão é feita pela ponte nativa do MainActivity.
export function printReport(): void {
  const bridge = (window as unknown as { AndroidPrint?: { print: () => void } }).AndroidPrint;
  if (bridge) {
    bridge.print();
    return;
  }
  window.print();
}
