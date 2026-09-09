import type { Category } from "./types";

export interface SeedProduct {
  name: string;
  brand: string;
  description: string;
  price: number;
  category: Category;
  stock: number;
  img: string;
  rating: number;
}

export const SEED_PRODUCTS: SeedProduct[] = [
  { name: "Nova X1 Phone", brand: "Nova", description: "Flagship phone with 120Hz OLED display, 256GB storage and all-day battery.", price: 899, category: "smartphone", stock: 24, img: "/img/nova-x1.svg", rating: 4.8 },
  { name: "Nova Lite 5G", brand: "Nova", description: "Lightweight 5G phone with dual camera and fast charging.", price: 449, category: "smartphone", stock: 40, img: "/img/nova-lite.svg", rating: 4.5 },
  { name: "Pulse Pro Max", brand: "Pulse", description: "Pro camera system, titanium frame and 512GB storage.", price: 1099, category: "smartphone", stock: 12, img: "/img/pulse-pro.svg", rating: 4.9 },
  { name: "Orbit Mini", brand: "Orbit", description: "Compact phone for one-hand use with eSIM and wireless charging.", price: 599, category: "smartphone", stock: 30, img: "/img/orbit-mini.svg", rating: 4.4 },
  { name: "Slate Tab 11", brand: "Slate", description: "11 inch tablet with stylus support, ideal for notes and sketching.", price: 529, category: "tablets", stock: 18, img: "/img/slate-11.svg", rating: 4.6 },
  { name: "Slate Tab Pro 13", brand: "Slate", description: "13 inch pro tablet with keyboard cover and desktop mode.", price: 949, category: "tablets", stock: 9, img: "/img/slate-pro.svg", rating: 4.7 },
  { name: "Volt 65W Charger", brand: "Volt", description: "GaN 65W dual-port charger for phone, tablet and laptop.", price: 49, category: "accessories", stock: 120, img: "/img/volt-65.svg", rating: 4.8 },
  { name: "Volt MagDock", brand: "Volt", description: "Magnetic wireless dock with 15W fast charge and cable included.", price: 39, category: "accessories", stock: 85, img: "/img/volt-dock.svg", rating: 4.5 },
  { name: "Armor Clear Case", brand: "Armor", description: "Military-grade clear case with raised camera protection.", price: 29, category: "accessories", stock: 200, img: "/img/armor-case.svg", rating: 4.3 },
  { name: "Bass Buds 2", brand: "Bass", description: "Noise-cancelling earbuds with 32h case battery and multipoint.", price: 129, category: "accessories", stock: 64, img: "/img/bass-buds.svg", rating: 4.6 },
  { name: "Bass Over-Ear", brand: "Bass", description: "Studio over-ear headphones with LDAC and comfort fit.", price: 249, category: "accessories", stock: 27, img: "/img/bass-over.svg", rating: 4.7 },
  { name: "Grip Stand Pro", brand: "Grip", description: "Aluminum phone stand with adjustable angle for desk and video.", price: 25, category: "accessories", stock: 150, img: "/img/grip-stand.svg", rating: 4.4 },
  { name: "Orbit Watch S", brand: "Orbit", description: "AMOLED smartwatch with GPS, heart-rate and 10-day battery.", price: 199, category: "wearables", stock: 33, img: "/img/orbit-watch.svg", rating: 4.5 },
  { name: "Pulse Band 6", brand: "Pulse", description: "Fitness band with sleep tracking and 50m water resistance.", price: 59, category: "wearables", stock: 90, img: "/img/pulse-band.svg", rating: 4.2 },
  { name: "Slate Pencil 2", brand: "Slate", description: "Pressure-sensitive stylus with magnetic attach and palm rejection.", price: 79, category: "accessories", stock: 45, img: "/img/slate-pencil.svg", rating: 4.6 },
  { name: "Volt PowerBank 20K", brand: "Volt", description: "20000mAh power bank with 65W output and flight-safe design.", price: 69, category: "accessories", stock: 70, img: "/img/volt-bank.svg", rating: 4.7 }
];
