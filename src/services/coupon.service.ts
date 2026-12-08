import axios from "axios";
import { Coupon, CouponInput, DiscountQuote, PublicCoupon } from "../interfaces/coupon";

const API_URL = "/api";

export const couponService = {
  getPublic: async (): Promise<{ coupons: PublicCoupon[] }> => {
    const { data } = await axios.get<{ coupons: PublicCoupon[] }>(`${API_URL}/coupons/public`);
    return data;
  },

  getAll: async (): Promise<{ coupons: Coupon[] }> => {
    const { data } = await axios.get<{ coupons: Coupon[] }>(`${API_URL}/coupons`, {
      withCredentials: true,
    });
    return data;
  },

  create: async (payload: CouponInput): Promise<Coupon> => {
    const { data } = await axios.post<Coupon>(`${API_URL}/coupons`, payload, {
      withCredentials: true,
    });
    return data;
  },

  update: async (id: number, payload: Partial<CouponInput>): Promise<Coupon> => {
    const { data } = await axios.put<Coupon>(`${API_URL}/coupons/${id}`, payload, {
      withCredentials: true,
    });
    return data;
  },

  remove: async (id: number): Promise<number> => {
    await axios.delete(`${API_URL}/coupons/${id}`, { withCredentials: true });
    return id;
  },

  validate: async (code: string, subtotal: number): Promise<DiscountQuote> => {
    const { data } = await axios.post<DiscountQuote>(
      `${API_URL}/coupons/validate`,
      { code, subtotal },
      { withCredentials: true },
    );
    return data;
  },
};
