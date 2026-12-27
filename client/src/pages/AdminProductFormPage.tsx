import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Image as ImageIcon,
  ListPlus,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { api, errorMessage, uploadProductImage } from '../lib/api';
import type { Category, Product } from '../lib/types';
import { useToast } from '../context/ToastContext';
import { ProductImage } from '../components/ProductImage';
import { PageLoader, Spinner } from '../components/Spinner';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

interface SpecRow {
  key: string;
  value: string;
}

export function AdminProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [specs, setSpecs] = useState<SpecRow[]>([{ key: '', value: '' }]);
  const [featured, setFeatured] = useState(false);
  const [active, setActive] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      api<{ categories: Category[] }>('/categories'),
      isEdit ? api<{ product: Product }>(`/admin/products/${id}`) : Promise.resolve(null),
    ])
      .then(([catRes, productRes]) => {
        if (cancelled) return;
        setCategories(catRes.categories);

        if (productRes) {
          const p = productRes.product;
          setName(p.name);
          setSlug(p.slug);
          setCategoryId(String(p.category.id));
          setPrice(String(p.priceCents / 100));
          setStock(String(p.stock));
          setDescription(p.description);
          setImage(p.image);
          setSpecs(p.specs.length > 0 ? p.specs.map((s) => ({ key: s.key, value: s.value })) : [{ key: '', value: '' }]);
          setFeatured(p.featured);
          setActive(p.active);
        } else {
          // New product defaults: first category, no image until the admin uploads one.
          setCategoryId(catRes.categories[0] ? String(catRes.categories[0].id) : '');
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  const handleImageFile = async (file: File | undefined) => {
    setImageError(null);
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setImageError('Choose a PNG, JPG, WebP or GIF image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('That image is larger than 5 MB. Choose a smaller file.');
      return;
    }

    setUploading(true);
    try {
      const result = await uploadProductImage(file);
      setImage(result.image);
      toast.success('Image uploaded. Save the product to apply it.');
    } catch (err) {
      setImageError(errorMessage(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const updateSpec = (index: number, field: keyof SpecRow, value: string) => {
    setSpecs((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const removeSpec = (index: number) => {
    setSpecs((rows) => (rows.length === 1 ? [{ key: '', value: '' }] : rows.filter((_, i) => i !== index)));
  };

  const addSpec = () => {
    setSpecs((rows) => [...rows, { key: '', value: '' }]);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const problems: string[] = [];
    if (name.trim().length < 3) problems.push('Name must be at least 3 characters.');
    if (!categoryId) problems.push('Choose a category.');
    if (description.trim().length < 20) problems.push('Description must be at least 20 characters.');
    if (price.trim() === '' || !Number.isFinite(Number(price)) || Number(price) < 0) {
      problems.push('Enter a valid price of ₹0 or more.');
    }
    if (stock.trim() === '' || !Number.isInteger(Number(stock)) || Number(stock) < 0) {
      problems.push('Stock must be a whole number of 0 or more.');
    }
    if (uploading) {
      problems.push('Wait for the image upload to finish.');
    }

    // Drop completely empty spec rows; partial rows are an error.
    const cleanedSpecs = specs
      .map((row) => ({ key: row.key.trim(), value: row.value.trim() }))
      .filter((row) => row.key.length > 0 || row.value.length > 0);
    if (cleanedSpecs.some((row) => !row.key || !row.value)) {
      problems.push('Each specification needs both a name and a value (or remove the empty row).');
    }

    if (problems.length > 0) {
      setFormError(problems.join(' '));
      return;
    }

    const payload = {
      name: name.trim(),
      slug: slug.trim(),
      categoryId: Number(categoryId),
      priceCents: Math.round(Number(price) * 100),
      stock: Math.round(Number(stock)),
      description: description.trim(),
      image,
      specs: cleanedSpecs,
      featured,
      active,
    };

    setSubmitting(true);
    try {
      if (isEdit) {
        await api<{ product: Product }>(`/admin/products/${id}`, { method: 'PATCH', body: payload });
        toast.success(`Saved changes to ${payload.name}.`);
      } else {
        await api<{ product: Product }>('/admin/products', { method: 'POST', body: payload });
        toast.success(`${payload.name} was created.`);
      }
      navigate('/admin/products');
    } catch (err) {
      setFormError(errorMessage(err));
      setSubmitting(false);
    }
  };

  if (loading) return <PageLoader label={isEdit ? 'Loading product…' : 'Preparing the form…'} />;

  const selectedCategorySlug = categories.find((c) => String(c.id) === categoryId)?.slug;

  if (loadError) {
    return (
      <div className="card p-8 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-rose-50 text-rose-600">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">Couldn't load this product</h2>
        <p className="mt-1.5 text-sm text-slate-500">{loadError}</p>
        <Link to="/admin/products" className="btn btn-primary mt-5">
          Back to products
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin/products" className="link inline-flex items-center gap-1.5 text-sm">
            <ArrowLeft className="h-3.5 w-3.5" /> All products
          </Link>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-900">
            {isEdit ? `Edit product` : 'New product'}
          </h2>
          {isEdit && <p className="mt-1 font-mono text-xs text-slate-400">{slug || '—'}</p>}
        </div>
      </div>

      {formError && (
        <div className="alert-error" role="alert">
          <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* Basic info */}
      <section className="card p-5 sm:p-6">
        <h3 className="text-base font-semibold text-slate-900">Basic information</h3>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="product-name" className="label">
              Product name
            </label>
            <input
              id="product-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
              placeholder="Aurora Pro ANC Headphones"
              maxLength={120}
              required
            />
          </div>
          <div>
            <label htmlFor="product-slug" className="label">
              URL slug <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="product-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="input font-mono text-xs"
              placeholder={isEdit ? slug : 'auto-generated from the name'}
              maxLength={80}
            />
            <p className="field-hint">Leave as-is to keep the current URL; new products auto-generate one.</p>
          </div>
          <div>
            <label htmlFor="product-category" className="label">
              Category
            </label>
            <select
              id="product-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="input cursor-pointer"
              required
            >
              <option value="" disabled>
                Choose a category
              </option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="product-description" className="label">
              Description
            </label>
            <textarea
              id="product-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={4000}
              className="input resize-y"
              placeholder="Describe what makes this product great (at least 20 characters)."
              required
            />
            <p className="field-hint">{description.trim().length}/4000 characters (minimum 20)</p>
          </div>
        </div>
      </section>

      {/* Pricing & visibility */}
      <section className="card p-5 sm:p-6">
        <h3 className="text-base font-semibold text-slate-900">Pricing, stock & visibility</h3>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="product-price" className="label">
              Price (INR)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-slate-400">₹</span>
              <input
                id="product-price"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="input pl-7"
                placeholder="24900.00"
                required
              />
            </div>
            <p className="field-hint">Stored in paise; 2 decimal places supported.</p>
          </div>
          <div>
            <label htmlFor="product-stock" className="label">
              Stock on hand
            </label>
            <input
              id="product-stock"
              type="number"
              inputMode="numeric"
              min={0}
              step="1"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="input"
              placeholder="25"
              required
            />
            <p className="field-hint">Products with 5 or fewer units appear in the low-stock list.</p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:gap-8">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm select-none">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="mt-0.5 h-4 w-4 cursor-pointer accent-indigo-600"
            />
            <span>
              <span className="font-medium text-slate-800">Active</span>
              <span className="block text-xs text-slate-500">Visible in the shop and available to purchase.</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm select-none">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="mt-0.5 h-4 w-4 cursor-pointer accent-indigo-600"
            />
            <span>
              <span className="font-medium text-slate-800">Featured</span>
              <span className="block text-xs text-slate-500">Shown in the Featured picks section on the home page.</span>
            </span>
          </label>
        </div>
      </section>

      {/* Image upload */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4.5 w-4.5 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">Product image</h3>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Upload a photo of the product from your computer to replace the default stock image. PNG, JPG, WebP or GIF
          up to 5 MB. Square images look best.
        </p>

        {imageError && (
          <div className="alert-error mt-4" role="alert">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" />
            <span>{imageError}</span>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="h-32 w-32 shrink-0 overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-200">
            <ProductImage
              src={image}
              alt="Product image preview"
              slug={slug.trim() || undefined}
              category={selectedCategorySlug}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            <input
              ref={fileInputRef}
              id="product-image-upload"
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(',')}
              className="sr-only"
              aria-label="Upload product image"
              onChange={(e) => void handleImageFile(e.target.files?.[0])}
              disabled={uploading}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="btn btn-secondary btn-sm"
              >
                {uploading ? <Spinner className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
                {uploading ? 'Uploading…' : image ? 'Replace image' : 'Upload image'}
              </button>
              {image && !uploading && (
                <button
                  type="button"
                  onClick={() => {
                    setImage('');
                    setImageError(null);
                  }}
                  className="btn btn-ghost btn-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove image
                </button>
              )}
            </div>
            <p className="mt-2 text-sm font-medium text-slate-700">
              {uploading ? 'Uploading image…' : image ? 'Custom image uploaded' : 'Using the default stock photo'}
            </p>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-400">
              {image || 'Upload a photo to replace the stock image shown in the store.'}
            </p>
            {image && !uploading && (
              <p className="mt-1 text-xs text-slate-500">Remember to save the product to keep this image.</p>
            )}
          </div>
        </div>
      </section>

      {/* Specs */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <ListPlus className="h-4.5 w-4.5 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">Specifications</h3>
        </div>
        <p className="mt-1 text-xs text-slate-500">Key/value rows shown on the product page. Optional — empty rows are ignored.</p>

        <div className="mt-4 space-y-2.5">
          {specs.map((row, index) => (
            <div key={index} className="flex items-start gap-2">
              <input
                value={row.key}
                onChange={(e) => updateSpec(index, 'key', e.target.value)}
                placeholder="e.g. Battery"
                aria-label={`Specification ${index + 1} name`}
                maxLength={50}
                className="input w-1/3"
              />
              <input
                value={row.value}
                onChange={(e) => updateSpec(index, 'value', e.target.value)}
                placeholder="e.g. Up to 40 hours"
                aria-label={`Specification ${index + 1} value`}
                maxLength={200}
                className="input flex-1"
              />
              <button
                type="button"
                onClick={() => removeSpec(index)}
                className="grid h-10.5 w-10.5 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                aria-label={`Remove specification ${index + 1}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <button type="button" onClick={addSpec} disabled={specs.length >= 20} className="btn btn-secondary btn-sm mt-3">
          <Plus className="h-3.5 w-3.5" /> Add specification
        </button>
      </section>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Link to="/admin/products" className="btn btn-secondary">
          Cancel
        </Link>
        <button type="submit" disabled={submitting || uploading} className="btn btn-primary">
          {submitting ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create product'}
        </button>
      </div>
    </form>
  );
}
