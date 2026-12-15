import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ChevronRight, ImagePlus, Package, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '@/data/auth';
import { useApp } from '@/data/store';
import { PRODUCT_CATEGORIES, PRODUCT_META, isProductCategory } from '@/data/categories';
import type { Product, ProductCategory } from '@/data/types';
import { fileToDataUrl } from '@/lib/image';
import { formatBR, todayISO } from '@/lib/dates';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import TextField, { TextAreaField } from '@/components/TextField';
import { errorClass, primaryButtonClass, secondaryButtonClass } from '@/components/formStyles';

interface ProductForm {
  name: string;
  description: string;
  notes: string;
  image: string;
  registeredAt: string;
}

const newForm = (): ProductForm => ({
  name: '',
  description: '',
  notes: '',
  image: '',
  registeredAt: todayISO(),
});

export default function ProductsScreen() {
  const { sub } = useApp();
  return isProductCategory(sub) ? <ProductList category={sub} /> : <ProductChooser />;
}

function ProductChooser() {
  const { products, goTo, goBack } = useApp();

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Cadastro" title="Produtos" onBack={goBack} />
      <ul className="space-y-3">
        {PRODUCT_CATEGORIES.map((id) => {
          const meta = PRODUCT_META[id];
          const Icon = meta.icon;
          const count = products.filter((p) => p.category === id).length;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => goTo('produtos', id)}
                className="flex w-full items-center gap-4 rounded-2xl bg-petrol-card p-5 text-left ring-1 ring-petrol-line transition-colors duration-200 hover:bg-petrol-soft active:scale-[0.99]"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-petrol text-accent ring-1 ring-petrol-line">
                  <Icon className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-white">{meta.label}</span>
                  <span className="block text-sm text-slate-400">
                    {count} {count === 1 ? 'produto' : 'produtos'}
                  </span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ProductList({ category }: { category: ProductCategory }) {
  const { products, addProduct, updateProduct, deleteProduct, goBack } = useApp();
  const { isAdmin } = useAuth();
  const [saving, setSaving] = useState(false);
  const meta = PRODUCT_META[category];
  const list = products.filter((p) => p.category === category);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductForm>(newForm);
  const [imageBusy, setImageBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const set = (key: keyof ProductForm) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  function openNew() {
    setEditingId(null);
    setForm(newForm());
    setError('');
    setNotice('');
    setShowForm(true);
  }

  function openEdit(product: Product) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      description: product.description,
      notes: product.notes,
      image: product.image,
      registeredAt: product.registeredAt || todayISO(),
    });
    setError('');
    setShowForm(true);
    window.scrollTo(0, 0);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setError('');
  }

  function handleImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageBusy(true);
    fileToDataUrl(file)
      .then((url) => setForm((prev) => ({ ...prev, image: url })))
      .catch(() => setError('Não foi possível usar essa imagem. Tente outra foto.'))
      .finally(() => setImageBusy(false));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Informe o nome do produto.');
      return;
    }
    if (!form.registeredAt) {
      setError('Informe a data de cadastro.');
      return;
    }
    const input = {
      category,
      name: form.name.trim(),
      description: form.description.trim(),
      notes: form.notes.trim(),
      image: form.image,
      registeredAt: form.registeredAt,
    };
    setSaving(true);
    const result = editingId ? await updateProduct(editingId, input) : await addProduct(input);
    setSaving(false);
    if (result) {
      setError(result);
      return;
    }
    closeForm();
  }

  async function handleDelete(product: Product) {
    if (!window.confirm(`Excluir o produto "${product.name}"?`)) return;
    setNotice((await deleteProduct(product.id)) ?? '');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Produtos"
        title={meta.label}
        onBack={goBack}
        action={
          <button type="button" onClick={showForm ? closeForm : openNew} className={secondaryButtonClass}>
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? 'Fechar' : 'Novo'}
          </button>
        }
      />

      {notice && (
        <p className="rounded-xl bg-green-500/15 px-4 py-3 text-sm text-green-200 ring-1 ring-green-500/40">{notice}</p>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl bg-petrol-card p-5 ring-1 ring-petrol-line">
          <h3 className="font-semibold text-white">{editingId ? 'Editar produto' : `Novo produto · ${meta.label}`}</h3>
          <TextField id="prod-data" label="Data de cadastro *" value={form.registeredAt} onChange={set('registeredAt')} type="date" />
          <TextField id="prod-nome" label="Nome *" value={form.name} onChange={set('name')} />
          <TextAreaField id="prod-desc" label="Descrição" value={form.description} onChange={set('description')} />
          <TextAreaField id="prod-obs" label="Observação" value={form.notes} onChange={set('notes')} />

          <div>
            <span className="block text-sm font-semibold text-slate-200">Imagem</span>
            <div className="mt-2 flex items-center gap-4">
              <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-petrol ring-1 ring-petrol-line">
                {form.image ? (
                  <img src={form.image} alt="Pré-visualização" className="h-full w-full object-cover" />
                ) : (
                  <Package className="h-7 w-7 text-slate-500" />
                )}
              </span>
              <div className="flex flex-col gap-2">
                <label className={`${secondaryButtonClass} cursor-pointer`}>
                  <ImagePlus className="h-4 w-4" />
                  {imageBusy ? 'Processando...' : form.image ? 'Trocar imagem' : 'Escolher imagem'}
                  <input type="file" accept="image/*" onChange={handleImage} className="sr-only" />
                </label>
                {form.image && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, image: '' }))}
                    className="text-left text-xs font-semibold text-red-300"
                  >
                    Remover imagem
                  </button>
                )}
              </div>
            </div>
          </div>

          {error && <p className={errorClass}>{error}</p>}
          <button type="submit" disabled={imageBusy || saving} className={`${primaryButtonClass} disabled:opacity-60`}>
            {editingId ? 'Salvar alterações' : 'Salvar produto'}
          </button>
        </form>
      )}

      {list.length === 0 ? (
        <EmptyState icon={meta.icon} text={`Nenhum produto em ${meta.label}. Toque em “Novo produto” para cadastrar.`} />
      ) : (
        <ul className="space-y-3">
          {list.map((product) => (
            <li key={product.id} className="rounded-2xl bg-petrol-card p-4 ring-1 ring-petrol-line">
              <div className="flex items-start gap-4">
                <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-petrol ring-1 ring-petrol-line">
                  {product.image ? (
                    <img src={product.image} alt={product.name} className="h-full w-full object-cover" />
                  ) : (
                    <Package className="h-7 w-7 text-slate-500" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug text-white">{product.name}</p>
                  {product.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-slate-300">{product.description}</p>
                  )}
                  {product.notes && <p className="mt-1 line-clamp-2 text-xs italic text-slate-400">{product.notes}</p>}
                  {product.registeredAt && (
                    <p className="mt-1 text-xs text-slate-400">Cadastrado em {formatBR(product.registeredAt)}</p>
                  )}
                </div>
              </div>
              <div className="mt-4 flex gap-2 border-t border-petrol-line pt-3">
                <button type="button" onClick={() => openEdit(product)} className={`${secondaryButtonClass} flex-1`}>
                  <Pencil className="h-4 w-4" />
                  Editar
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(product)}
                    aria-label={`Excluir ${product.name}`}
                    className={`${secondaryButtonClass} text-red-300`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
