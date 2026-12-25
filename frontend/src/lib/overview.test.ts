import { describe, expect, it } from "vitest";
import { fmtCompactInr, PERIODS } from "./overview";

describe("overview periods", () => {
  it("offers a five-year TWR window", () => {
    expect(PERIODS).toContain("5Y");
    expect(PERIODS.indexOf("5Y")).toBe(PERIODS.indexOf("1Y") + 1);
  });
});

describe("fmtCompactInr", () => {
  it("uses exact whole rupees below ₹1 L and promotes rounding boundaries", () => {
    expect(fmtCompactInr(999.5, false)).toBe("₹1,000");
    expect(fmtCompactInr(45230, false)).toBe("₹45,230");
    expect(fmtCompactInr(99949, false)).toBe("₹99,949");
    expect(fmtCompactInr(99999.49, false)).toBe("₹99,999");
    expect(fmtCompactInr(99999.5, false)).toBe("₹1.00 L");
    expect(fmtCompactInr(9999499, false)).toBe("₹99.99 L");
    expect(fmtCompactInr(9999500, false)).toBe("₹1.00 Cr");
    expect(fmtCompactInr(9999999, false)).toBe("₹1.00 Cr");
  });

  it("handles zero, negatives, and privacy mode", () => {
    expect(fmtCompactInr(0, false)).toBe("₹0");
    expect(fmtCompactInr(-0.4, false)).toBe("₹0");
    expect(fmtCompactInr(-45230, false)).toBe("−₹45,230");
    expect(fmtCompactInr(-99999.5, false)).toBe("−₹1.00 L");
    expect(fmtCompactInr(-150000, false)).toBe("−₹1.50 L");
    expect(fmtCompactInr(-9999999, false)).toBe("−₹1.00 Cr");
    expect(fmtCompactInr(9999999, true)).toBe("₹••••");
  });
});
