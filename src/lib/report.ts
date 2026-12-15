import type { Client, CompanyFooter, Maintenance, ServiceOrder } from '@/data/types';
import { formatCity } from '@/lib/format';

// Tudo o que aparece no relatório da corretiva (tela, impressão e PDF)
export interface ReportData {
  clientName: string;
  preventiveDate: string; // data de cadastro da preventiva (AAAA-MM-DD) ou ''
  preventivePhotos: string[];
  date: string; // data da corretiva (AAAA-MM-DD)
  time: string; // HH:MM
  service: string;
  photos: string[]; // fotos da corretiva
  createdByName: string;
  footerName: string; // nome fantasia do administrador
  footerAddress: string; // endereço da empresa
  footerPhone: string; // telefone da empresa
}

export function buildReportData(
  record: Maintenance,
  client: Client | undefined,
  preventive: Maintenance | undefined,
  footer: CompanyFooter,
): ReportData {
  return {
    clientName: client?.name ?? 'Cliente removido',
    preventiveDate: preventive?.date ?? '',
    preventivePhotos: preventive?.photos ?? [],
    date: record.date,
    time: record.time,
    service: record.service,
    photos: record.photos,
    createdByName: record.createdByName,
    footerName: footer.name,
    footerAddress: footer.address,
    footerPhone: footer.phone,
  };
}

export function reportFileName(data: ReportData): string {
  const slug = data.clientName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `corretiva-${slug || 'cliente'}-${data.date}.pdf`;
}

// Tudo o que aparece na ordem de serviço (tela, impressão e PDF)
export interface ServiceOrderReportData {
  code: string; // OS1, OS2...
  clientName: string;
  clientAddress: string; // rua, número e bairro
  clientCity: string; // cidade, UF
  date: string;
  time: string;
  reportedProblem: string;
  service: string;
  photos: string[];
  createdByName: string;
  footerName: string;
  footerAddress: string;
  footerPhone: string;
}

export function buildServiceOrderData(
  order: ServiceOrder,
  client: Client | undefined,
  footer: CompanyFooter,
): ServiceOrderReportData {
  return {
    code: order.code ?? '',
    clientName: client?.name ?? 'Cliente removido',
    clientAddress: client ? [client.address, client.number, client.district].filter(Boolean).join(', ') : '',
    clientCity: client ? formatCity(client) : '',
    date: order.date,
    time: order.time,
    reportedProblem: order.reportedProblem,
    service: order.service,
    photos: order.photos,
    createdByName: order.createdByName,
    footerName: order.footerName || footer.name,
    footerAddress: order.footerAddress || footer.address,
    footerPhone: footer.phone,
  };
}

export function serviceOrderFileName(data: ServiceOrderReportData): string {
  const slug = data.clientName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const code = data.code ? `${data.code.toLowerCase()}-` : '';
  return `ordem-de-servico-${code}${slug || 'cliente'}-${data.date}.pdf`;
}
