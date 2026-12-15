import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  onBack?: () => void;
  action?: ReactNode;
}

export default function PageHeader({ eyebrow, title, onBack, action }: PageHeaderProps) {
  return (
    <section className="space-y-3">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="-ml-1 flex min-h-10 items-center gap-1 rounded-lg pr-3 text-sm font-semibold text-accent"
        >
          <ChevronLeft className="h-4 w-4" />
          Voltar
        </button>
      )}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-400">{eyebrow}</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">{title}</h2>
        </div>
        {action}
      </div>
    </section>
  );
}
