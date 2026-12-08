"use client";

import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { RootState, AppDispatch } from "../store";
import { fetchWishlist, toggleWishlist } from "../store/slices/wishlistSlice";

const WishlistButton: React.FC<{ productId: number }> = ({ productId }) => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { ids } = useSelector((state: RootState) => state.wishlist);
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const active = ids.includes(productId);

  useEffect(() => {
    if (isAuthenticated) dispatch(fetchWishlist());
  }, [dispatch, isAuthenticated]);

  const handleClick = () => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    dispatch(toggleWishlist(productId));
  };

  return (
    <button
      data-test="wishlist-toggle"
      data-active={active}
      type="button"
      onClick={handleClick}
      aria-label={active ? "Saved to wishlist" : "Save to wishlist"}
      className={`font-body text-xs font-semibold px-3 py-2 rounded-lg border transition-colors ${
        active
          ? "bg-[#FF4500]/10 border-[#FF4500]/40 text-[#FF4500]"
          : "bg-[#1E1E2C] border-[#252535] text-[#9B9BAD] hover:border-[#FF4500]/40 hover:text-[#F0EEFF]"
      }`}
    >
      <span aria-hidden="true">{active ? "♥" : "♡"}</span> {active ? "Saved" : "Save"}
    </button>
  );
};

export default WishlistButton;
