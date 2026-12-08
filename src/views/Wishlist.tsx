"use client";

import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { RootState, AppDispatch } from "../store";
import { fetchWishlist, removeWishlistEntry } from "../store/slices/wishlistSlice";
import { addToCart, cartPayloadForProduct } from "../store/slices/cartSlice";
import { fetchProductById, Product } from "../store/slices/productSlice";
import Spinner from "../components/Spinner";

const Wishlist: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { items, loading, error } = useSelector((state: RootState) => state.wishlist);

  useEffect(() => {
    dispatch(fetchWishlist());
  }, [dispatch]);

  const handleMoveToCart = async (productId: number) => {
    try {
      const product = (await dispatch(fetchProductById(productId)).unwrap()) as Product;
      dispatch(addToCart(cartPayloadForProduct(product)));
      await dispatch(removeWishlistEntry(productId)).unwrap();
    } catch {
      return;
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="min-h-screen bg-[#09090F]">
      <div className="container mx-auto px-6 py-10">
        <h1
          data-test="wishlist-heading"
          className="font-display font-bold text-[#F0EEFF] text-3xl mb-8"
        >
          Wishlist
        </h1>

        {error && (
          <p
            data-test="wishlist-error"
            className="text-center text-[#FF4500] font-body text-sm mb-6"
          >
            {error}
          </p>
        )}

        {items.length === 0 ? (
          <div className="text-center py-16">
            <p data-test="wishlist-empty" className="text-[#9B9BAD] font-body text-lg mb-6">
              Nothing saved yet. Tap ♡ on anything you like.
            </p>
            <Link
              href="/products"
              data-test="wishlist-browse"
              className="inline-block bg-[#C2410C] hover:bg-[#A9350A] text-white font-display font-bold text-sm tracking-widest uppercase px-8 py-4 rounded-xl transition-colors"
            >
              Browse products
            </Link>
          </div>
        ) : (
          <div
            data-test="wishlist-list"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {items.map((item) => (
              <div
                key={item.id}
                data-test="wishlist-item"
                className="bg-[#13131C] border border-[#252535] rounded-2xl overflow-hidden flex flex-col"
              >
                {item.product?.img && (
                  <img
                    src={item.product.img}
                    alt={item.product?.name ?? ""}
                    className="w-full h-44 object-cover"
                  />
                )}
                <div className="p-4 flex flex-col flex-1">
                  <p
                    data-test="wishlist-item-name"
                    className="font-body font-medium text-[#F0EEFF] line-clamp-1"
                  >
                    {item.product?.name ?? `Product #${item.productId}`}
                  </p>
                  <p
                    data-test="wishlist-item-price"
                    className="font-display font-bold text-[#FF4500] text-lg mt-1"
                  >
                    ${item.product ? item.product.price.toFixed(2) : "-"}
                  </p>
                  <div className="flex gap-2 mt-4">
                    <button
                      data-test="wishlist-move-to-cart"
                      type="button"
                      onClick={() => handleMoveToCart(item.productId)}
                      disabled={!item.product || item.product.stock === 0}
                      className="flex-1 bg-[#C2410C] hover:bg-[#A9350A] disabled:opacity-40 disabled:cursor-not-allowed text-white font-body text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
                    >
                      Move to cart
                    </button>
                    <button
                      data-test="wishlist-remove"
                      type="button"
                      onClick={() => dispatch(removeWishlistEntry(item.productId))}
                      className="flex-1 bg-[#1E1E2C] hover:bg-[#252535] border border-[#252535] text-[#9B9BAD] font-body text-xs py-2 rounded-lg transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Wishlist;
