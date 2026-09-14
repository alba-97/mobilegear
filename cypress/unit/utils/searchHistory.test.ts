import { describe, it, expect, beforeEach } from "vitest";
import { loadHistory, saveSearch, clearHistory } from "@/utils/searchHistory";

describe("searchHistory", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("starts empty", () => {
    expect(loadHistory()).toEqual([]);
  });

  it("saves searches most-recent-first", () => {
    saveSearch("buds");
    saveSearch("charger");

    expect(loadHistory()).toEqual(["charger", "buds"]);
  });

  it("dedupes case-insensitively and moves to front", () => {
    saveSearch("buds");
    saveSearch("charger");
    saveSearch("BUDS");

    expect(loadHistory()).toEqual(["BUDS", "charger"]);
  });

  it("ignores blank terms", () => {
    saveSearch("   ");

    expect(loadHistory()).toEqual([]);
  });

  it("keeps at most 8 entries", () => {
    for (let i = 0; i < 12; i++) saveSearch(`term-${i}`);

    const history = loadHistory();
    expect(history).toHaveLength(8);
    expect(history[0]).toBe("term-11");
  });

  it("clears the history", () => {
    saveSearch("buds");
    clearHistory();

    expect(loadHistory()).toEqual([]);
  });
});
