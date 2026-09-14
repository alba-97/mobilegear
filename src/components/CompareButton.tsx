"use client";

import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { RootState, AppDispatch } from "../store";
import { addToCompare, removeFromCompare } from "../store/slices/compareSlice";
import { Product } from "../store/slices/productSlice";

const CompareButton: React.FC<{ product: Product }> = ({ product }) => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { productIds } = useSelector((state: RootState) => state.compare);
  const active = productIds.includes(product.id);
  const full = productIds.length >= 3 && !active;

  const handleClick = () => {
    if (active) {
      dispatch(removeFromCompare(product.id));
    } else if (!full) {
      dispatch(addToCompare(product));
    } else {
      router.push("/compare");
    }
  };

  return (
    <button
      data-test="compare-toggle"
      data-active={active}
      type="button"
      onClick={handleClick}
      title={full ? "Tray full - open compare" : active ? "Remove from compare" : "Add to compare"}
      className={`font-body text-xs font-semibold px-3 py-2 rounded-lg border transition-colors ${
        active
          ? "bg-[#FF4500]/10 border-[#FF4500]/40 text-[#FF4500]"
          : "bg-[#1E1E2C] border-[#252535] text-[#9B9BAD] hover:border-[#FF4500]/40 hover:text-[#F0EEFF]"
      }`}
    >
      {active ? "✓ Compare" : full ? "Compare →" : "+ Compare"}
    </button>
  );
};

export default CompareButton;
