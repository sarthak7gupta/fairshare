import { beforeEach, describe, expect, it, vi } from "vitest";
import { detectBrowserTimezone, getSavedTimezone, setSavedTimezone } from "./timezone";

describe("timezone", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("uses browser IANA zone for display (not manual storage)", () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone: "Asia/Kolkata",
    } as Intl.ResolvedDateTimeFormatOptions);

    expect(getSavedTimezone()).toBe("Asia/Kolkata");
    setSavedTimezone("America/New_York");
    expect(localStorage.getItem("fairshare_timezone")).toBeNull();
    expect(getSavedTimezone()).toBe("Asia/Kolkata");

    vi.restoreAllMocks();
  });

  it("detectBrowserTimezone falls back to UTC", () => {
    vi.spyOn(Intl, "DateTimeFormat").mockImplementation(
      () =>
        ({
          resolvedOptions: () => ({ timeZone: "" }),
        }) as Intl.DateTimeFormat,
    );
    expect(detectBrowserTimezone()).toBe("UTC");
    vi.restoreAllMocks();
  });
});
