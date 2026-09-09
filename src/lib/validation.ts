import { z } from "zod";

export const registerSchema = z.object({
  firstName: z.string().min(2, "First name is too short").max(40),
  lastName: z.string().min(2, "Last name is too short").max(40),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Minimum 6 characters").max(72)
});

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required")
});

export const addressSchema = z.object({
  street: z.string().min(3, "Street is required").max(120),
  city: z.string().min(2, "City is required").max(80),
  state: z.string().min(2, "State is required").max(80),
  zipCode: z.string().min(3, "ZIP is required").max(20),
  country: z.string().min(2, "Country is required").max(80)
});

export const productSchema = z.object({
  name: z.string().min(3).max(120),
  brand: z.string().min(2).max(60),
  description: z.string().min(10).max(2000),
  price: z.number().positive().max(100000),
  category: z.enum(["smartphone", "tablets", "accessories", "wearables"]),
  stock: z.number().int().min(0).max(100000),
  img: z.string().min(1).max(400)
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().min(3).max(120),
  body: z.string().min(4).max(1000)
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
