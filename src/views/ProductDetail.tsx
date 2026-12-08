"use client";

import React, { useEffect, useState } from "react";

import { useDispatch, useSelector } from "react-redux";
import { motion } from "framer-motion";
import { AppDispatch, RootState } from "../store";
import { fetchProductById } from "../store/slices/productSlice";
import { addToCart } from "../store/slices/cartSlice";
import Spinner from "../components/Spinner";
import Reviews from "../components/Reviews";
import WishlistButton from "../components/WishlistButton";
import { recordView } from "../utils/recentlyViewed";

const ProductDetail: React.FC<{ productId: string }> = ({ productId }) => {
  const id = productId;
  const dispatch = useDispatch<AppDispatch>();
  const { selectedProduct, loading, error } = useSelector((state: RootState) => state.products);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);

  useEffect(() => {
    if (id) dispatch(fetchProductById(parseInt(id)));
  }, [dispatch, id]);

  useEffect(() => {
    if (selectedProduct) {
      recordView({
        id: selectedProduct.id,
        name: selectedProduct.name,
        description: selectedProduct.description,
        img: selectedProduct.img,
        price: selectedProduct.price,
        category: selectedProduct.category,
        stock: selectedProduct.stock,
      });
    }
  }, [selectedProduct]);

  if (loading) return <Spinner />;
  if (error)
    return (
      <p data-test="product-error" className="text-center text-[#FF4500] font-body mt-12">
        {error}
      </p>
    );
  if (!selectedProduct)
    return (
      <p data-test="product-not-found" className="text-center text-[#9B9BAD] font-body mt-12">
        Product not found.
      </p>
    );

  const variantData = Array.isArray(selectedProduct.variants)
    ? selectedProduct.variants
    : undefined;
  const activeVariants = (variantData ?? []).filter((variant) => variant.active);
  const inStockVariants = activeVariants.filter((variant) => variant.stock > 0);
  const defaultChoice = activeVariants.find(
    (variant) => variant.id === selectedProduct.defaultVariantId && variant.stock > 0,
  );
  const selectedVariant =
    activeVariants.find((variant) => variant.id === selectedVariantId) ??
    defaultChoice ??
    inStockVariants[0] ??
    activeVariants[0] ??
    null;
  const hasVariants = variantData !== undefined;
  const unavailable = hasVariants && !selectedVariant;

  const displayPrice = selectedVariant ? selectedVariant.price : selectedProduct.price;
  const displayStock = selectedVariant ? selectedVariant.stock : selectedProduct.stock;
  const displayImg =
    selectedVariant && selectedVariant.img ? selectedVariant.img : selectedProduct.img;

  const chooseVariant = (variantId: number) => {
    setSelectedVariantId(variantId);
    setQuantity(1);
  };

  const handleAddToCart = () => {
    if (unavailable) return;
    const payload = selectedVariant
      ? {
          ...selectedProduct,
          price: selectedVariant.price,
          stock: selectedVariant.stock,
          img: selectedVariant.img || selectedProduct.img,
          variantId: selectedVariant.id,
          variantLabel: activeVariants.length > 1 ? selectedVariant.name : "",
        }
      : selectedProduct;
    for (let i = 0; i < quantity; i++) dispatch(addToCart(payload));
  };

  const stockStatus = unavailable
    ? { label: "Unavailable", color: "text-[#FF4500]" }
    : displayStock > 10
      ? {
          label: `${displayStock} in stock`,
          color: "text-emerald-400",
        }
      : displayStock > 0
        ? {
            label: `Only ${displayStock} left`,
            color: "text-amber-400",
          }
        : { label: "Out of stock", color: "text-[#FF4500]" };

  return (
    <div className="min-h-screen bg-[#09090F]">
      <div className="container mx-auto px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto"
        >
          <div className="bg-[#13131C] border border-[#252535] rounded-2xl overflow-hidden flex items-center justify-center p-6">
            <img
              src={displayImg}
              alt={selectedProduct.name}
              className="w-full max-h-96 object-contain"
            />
          </div>

          <div className="flex flex-col justify-center gap-5">
            <div>
              <span
                data-test="product-category"
                className="inline-block bg-[#FF4500]/10 border border-[#FF4500]/20 text-[#FF4500] text-xs font-body font-semibold tracking-widest uppercase px-3 py-1 rounded-full mb-3"
              >
                {selectedProduct.category}
              </span>
              <h1
                data-test="product-name"
                className="font-display font-bold text-[#F0EEFF] text-3xl leading-tight"
              >
                {selectedProduct.name}
              </h1>
            </div>

            <p className="text-[#9B9BAD] font-body text-sm leading-relaxed">
              {selectedProduct.description}
            </p>

            {activeVariants.length > 1 && (
              <div data-test="variant-selector" className="space-y-2">
                <p
                  id="variant-options-label"
                  className="font-body text-xs font-medium text-[#9B9BAD] uppercase tracking-wider"
                >
                  Options
                </p>
                <div
                  role="group"
                  aria-labelledby="variant-options-label"
                  className="flex flex-wrap gap-2"
                >
                  {activeVariants.map((variant) => {
                    const isSelected = selectedVariant?.id === variant.id;
                    const isOutOfStock = variant.stock === 0;
                    return (
                      <button
                        key={variant.id}
                        data-test={`variant-option-${variant.id}`}
                        type="button"
                        aria-pressed={isSelected}
                        aria-disabled={isOutOfStock}
                        onClick={() => {
                          if (!isOutOfStock) chooseVariant(variant.id);
                        }}
                        className={`px-4 py-2 rounded-lg border font-body text-sm transition-colors ${
                          isSelected
                            ? "border-[#FF4500] bg-[#FF4500]/10 text-[#F0EEFF]"
                            : "border-[#252535] text-[#9B9BAD] hover:border-[#FF4500]/40"
                        } ${isOutOfStock ? "cursor-not-allowed" : ""}`}
                      >
                        {variant.name}
                        {isOutOfStock && (
                          <span className="ml-2 text-[#FF4500] text-xs">out of stock</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-baseline gap-3">
              <span
                data-test="product-price"
                className="font-display font-bold text-[#FF4500] text-4xl"
              >
                ${displayPrice.toFixed(2)}
              </span>
            </div>

            <p
              data-test="stock-status"
              className={`font-body text-sm font-medium ${stockStatus.color}`}
            >
              {stockStatus.label}
            </p>

            {!unavailable && displayStock > 0 && (
              <div className="flex items-center gap-3">
                <label htmlFor="quantity" className="text-[#9B9BAD] font-body text-sm">
                  Quantity
                </label>
                <div className="flex items-center bg-[#13131C] border border-[#252535] rounded-lg overflow-hidden">
                  <button
                    data-test="qty-decrement"
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3 py-2 text-[#9B9BAD] hover:text-[#F0EEFF] hover:bg-[#1E1E2C] transition-colors font-body text-lg"
                  >
                    −
                  </button>
                  <input
                    data-test="quantity-input"
                    type="number"
                    id="quantity"
                    min="1"
                    max={displayStock}
                    value={quantity}
                    onChange={(e) => {
                      const parsed = parseInt(e.target.value, 10);
                      const next = Number.isFinite(parsed) ? parsed : 1;
                      setQuantity(Math.min(Math.max(1, next), selectedProduct.stock));
                    }}
                    className="w-12 text-center bg-transparent text-[#F0EEFF] font-body text-sm focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    data-test="qty-increment"
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(displayStock, q + 1))}
                    className="px-3 py-2 text-[#9B9BAD] hover:text-[#F0EEFF] hover:bg-[#1E1E2C] transition-colors font-body text-lg"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <motion.button
              data-test="add-to-cart"
              whileTap={{ scale: 0.98 }}
              onClick={handleAddToCart}
              disabled={unavailable || displayStock === 0}
              className="w-full bg-[#C2410C] hover:bg-[#A9350A] disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-bold text-sm tracking-widest uppercase py-4 rounded-xl transition-colors"
            >
              {unavailable ? "Unavailable" : displayStock > 0 ? "Add to Cart" : "Out of Stock"}
            </motion.button>
            <WishlistButton productId={selectedProduct.id} />
          </div>
        </motion.div>
        <Reviews productId={selectedProduct.id} />
      </div>
    </div>
  );
};

export default ProductDetail;
