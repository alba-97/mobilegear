"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { isAxiosError } from "axios";
import AdminLayout from "../../components/AdminLayout";
import Spinner from "../../components/Spinner";
import { ProductVariant } from "../../interfaces/product";
import { variantService } from "../../services/variant.service";

const inputClass =
  "w-full bg-[#09090F] border border-[#252535] text-[#F0EEFF] rounded-lg px-4 py-2.5 font-body text-sm focus:outline-none focus:border-[#FF4500] transition-colors placeholder-[#3A3A4A]";
const labelClass =
  "block text-xs font-body font-medium text-[#9B9BAD] uppercase tracking-wider mb-1.5";

interface VariantForm {
  name: string;
  sku: string;
  price: string;
  stock: string;
  img: string;
  active: boolean;
}

const emptyForm: VariantForm = {
  name: "",
  sku: "",
  price: "",
  stock: "",
  img: "",
  active: true,
};

function errorMessage(error: unknown): string {
  return isAxiosError(error) ? error.response?.data?.message || "Request failed" : "Request failed";
}

const ProductVariants: React.FC<{ productId: string }> = ({ productId }) => {
  const id = Number(productId);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState<VariantForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await variantService.getAll(id);
      setVariants(data.variants);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const startEdit = (variant: ProductVariant) => {
    setEditingId(variant.id);
    setFormError(null);
    setForm({
      name: variant.name,
      sku: variant.sku,
      price: String(variant.price),
      stock: String(variant.stock),
      img: variant.img,
      active: variant.active,
    });
    setTimeout(() => {
      formRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      nameInputRef.current?.focus();
    }, 0);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setFormError(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    const payload = {
      name: form.name,
      sku: form.sku,
      price: Number(form.price),
      stock: Number(form.stock),
      img: form.img,
      active: form.active,
    };
    try {
      if (editingId === null) {
        await variantService.create(id, payload);
      } else {
        await variantService.update(id, editingId, payload);
      }
      cancelEdit();
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (variant: ProductVariant) => {
    if (variant.active && !window.confirm(`Deactivate ${variant.name}?`)) return;
    setFormError(null);
    try {
      await variantService.deactivate(id, variant.id);
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    }
  };

  const handleActivate = async (variant: ProductVariant) => {
    setFormError(null);
    try {
      await variantService.update(id, variant.id, { active: true });
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <Link
            href="/admin/products"
            className="text-[#9B9BAD] hover:text-[#F0EEFF] font-body text-sm transition-colors"
          >
            ← Products
          </Link>
          <h1
            data-test="variants-heading"
            className="font-display font-bold text-[#F0EEFF] text-2xl mt-1"
          >
            Product Variants
          </h1>
          <p className="text-[#9B9BAD] font-body text-sm mt-1">Product #{productId}</p>
        </div>
        <button
          type="button"
          onClick={load}
          className="bg-[#1E1E2C] border border-[#252535] text-[#F0EEFF] font-body text-xs px-4 py-2 rounded-lg"
        >
          Refresh
        </button>
      </div>

      {error && !loading && (
        <div
          data-test="variants-error"
          role="alert"
          className="mb-4 bg-[#FF4500]/10 border border-[#FF4500]/20 text-[#FF6B47] font-body text-sm rounded-lg px-4 py-3"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={load}
            className="mt-2 bg-[#C2410C] hover:bg-[#A9350A] text-white text-xs font-body px-4 py-2 rounded-lg"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <Spinner />
      ) : error ? null : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-[#252535] mb-8">
            <table data-test="variants-table" className="min-w-full">
              <thead>
                <tr className="bg-[#1E1E2C] border-b border-[#252535]">
                  {["Name", "SKU", "Price", "Stock", "Status", "Actions"].map((head) => (
                    <th
                      key={head}
                      className="py-3 px-4 text-left font-body text-xs text-[#9B9BAD] uppercase tracking-wider"
                    >
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-[#13131C] divide-y divide-[#252535]">
                {variants.map((variant) => (
                  <tr key={variant.id} data-test="variant-row">
                    <td
                      data-test="variant-name"
                      className="py-3 px-4 font-body text-sm text-[#F0EEFF]"
                    >
                      {variant.name}
                    </td>
                    <td
                      data-test="variant-sku"
                      className="py-3 px-4 font-body text-sm text-[#9B9BAD]"
                    >
                      {variant.sku}
                    </td>
                    <td className="py-3 px-4 font-display font-bold text-[#FF4500] text-sm">
                      ${variant.price.toFixed(2)}
                    </td>
                    <td
                      data-test="variant-stock"
                      className="py-3 px-4 font-body text-sm text-[#9B9BAD]"
                    >
                      {variant.stock}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-body ${variant.active ? "text-emerald-400" : "text-[#9B9BAD]"}`}
                      >
                        {variant.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-3">
                        <button
                          type="button"
                          data-test="edit-variant"
                          onClick={() => startEdit(variant)}
                          className="text-xs font-body text-[#F0EEFF] hover:text-[#FF4500]"
                        >
                          Edit
                        </button>
                        {variant.active ? (
                          <button
                            type="button"
                            data-test="deactivate-variant"
                            onClick={() => handleDeactivate(variant)}
                            className="text-xs font-body text-[#FF6B47] hover:text-[#FF4500]"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-test="activate-variant"
                            onClick={() => handleActivate(variant)}
                            className="text-xs font-body text-emerald-400 hover:text-emerald-300"
                          >
                            Activate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {variants.length === 1 && (
            <p data-test="variants-simple-note" className="text-[#9B9BAD] font-body text-sm mb-6">
              This product has a single variant. Editing it is equivalent to editing the product.
            </p>
          )}
          {variants.length > 1 && variants.some((variant) => variant.name === "Default") && (
            <p
              data-test="variants-rename-hint"
              role="status"
              className="text-amber-400 font-body text-sm mb-6"
            >
              This product now has several options, so &ldquo;Default&rdquo; is visible to
              customers. Rename it to a real option name (for example a colour or storage size).
            </p>
          )}

          <form
            ref={formRef}
            data-test="variant-form"
            onSubmit={handleSubmit}
            className="bg-[#13131C] border border-[#252535] rounded-2xl p-6"
          >
            <h2 className="font-display font-bold text-[#F0EEFF] text-lg mb-5">
              {editingId === null ? "Add Variant" : "Edit Variant"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label htmlFor="variant-name-input" className={labelClass}>
                  Name
                </label>
                <input
                  ref={nameInputRef}
                  id="variant-name-input"
                  data-test="variant-name-input"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label htmlFor="variant-sku-input" className={labelClass}>
                  SKU
                </label>
                <input
                  id="variant-sku-input"
                  data-test="variant-sku-input"
                  type="text"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label htmlFor="variant-price-input" className={labelClass}>
                  Price
                </label>
                <input
                  id="variant-price-input"
                  data-test="variant-price-input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label htmlFor="variant-stock-input" className={labelClass}>
                  Stock
                </label>
                <input
                  id="variant-stock-input"
                  data-test="variant-stock-input"
                  type="number"
                  min="0"
                  step="1"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label htmlFor="variant-img-input" className={labelClass}>
                  Image URL
                </label>
                <input
                  id="variant-img-input"
                  data-test="variant-img-input"
                  type="text"
                  value={form.img}
                  onChange={(e) => setForm({ ...form, img: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="flex items-center gap-2 mt-6">
                <input
                  data-test="variant-active-input"
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="accent-[#FF4500]"
                  id="variant-active"
                />
                <label htmlFor="variant-active" className="text-sm font-body text-[#9B9BAD]">
                  Active
                </label>
              </div>
            </div>
            {formError && (
              <p
                data-test="variant-form-error"
                role="alert"
                className="mb-4 bg-[#FF4500]/10 border border-[#FF4500]/20 text-[#FF6B47] font-body text-sm rounded-lg px-4 py-3"
              >
                {formError}
              </p>
            )}
            <div className="flex gap-3">
              <button
                data-test="save-variant"
                type="submit"
                disabled={saving}
                className="bg-[#C2410C] hover:bg-[#A9350A] disabled:opacity-50 text-white font-display font-bold text-sm tracking-widest uppercase px-6 py-3 rounded-lg transition-colors"
              >
                {editingId === null ? "Add Variant" : "Save Variant"}
              </button>
              {editingId !== null && (
                <button
                  data-test="cancel-variant-edit"
                  type="button"
                  onClick={cancelEdit}
                  className="bg-[#1E1E2C] border border-[#252535] text-[#9B9BAD] font-body text-sm px-6 py-3 rounded-lg"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </AdminLayout>
  );
};

export default ProductVariants;
