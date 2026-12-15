// Rodapé do documento impresso: nome, endereço e telefone da empresa, no canto direito de cada página
export default function PrintFooter({ name, address, phone }: { name: string; address: string; phone: string }) {
  if (!name && !address && !phone) return null;
  return (
    <footer className="print-footer border-t border-gray-300 pt-1 text-right">
      {name && <p className="text-sm font-bold">{name}</p>}
      {address && <p className="text-xs text-gray-700">{address}</p>}
      {phone && <p className="text-xs text-gray-700">Tel.: {phone}</p>}
    </footer>
  );
}
