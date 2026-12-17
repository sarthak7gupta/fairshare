import { beforeEach, describe, expect, it } from "vitest";
import { readThemeMode, THEME_STORAGE_KEY, writeThemeMode } from "./theme";

describe("theme", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("defaults to light", () => {
    expect(readThemeMode()).toBe("light");
  });

  it("persists dark mode", () => {
    writeThemeMode("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(readThemeMode()).toBe("dark");
  });
});
