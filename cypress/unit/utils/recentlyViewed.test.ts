import { describe, it, expect, beforeEach } from "vitest";
import { loadRecent, recordView, clearRecent } from "@/utils/recentlyViewed";

const product = {
  id: 1,
  name: "Phone",
  description: "desc",
  img: "/img.jpg",
  price: 999,
  category: "smartphone",
  stock: 10,
};

describe("recentlyViewed", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("starts empty", () => {
    expect(loadRecent()).toEqual([]);
  });

  it("records views most-recent-first without duplicates", () => {
    recordView(product);
    recordView({ ...product, id: 2, name: "Tablet" });
    recordView({ ...product, name: "Phone v2" });

    const recent = loadRecent();
    expect(recent.map((entry) => entry.id)).toEqual([1, 2]);
    expect(recent[0].name).toBe("Phone v2");
  });

  it("keeps at most 8 entries", () => {
    for (let i = 1; i <= 12; i++) recordView({ ...product, id: i, name: `P${i}` });

    const recent = loadRecent();
    expect(recent).toHaveLength(8);
    expect(recent[0].id).toBe(12);
  });

  it("clears the history", () => {
    recordView(product);
    clearRecent();

    expect(loadRecent()).toEqual([]);
  });
});
