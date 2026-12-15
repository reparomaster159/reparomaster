import type { LucideIcon } from 'lucide-react';

export default function EmptyState({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-petrol-line px-6 py-10 text-center">
      <Icon className="h-8 w-8 text-slate-500" />
      <p className="text-sm text-slate-400">{text}</p>
    </div>
  );
}
