import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { components } from "../api/schema";
import { OverlapRiskPage } from "./OverlapRiskPage";

vi.mock("../charts/LedgerChart", () => ({ LedgerChart: () => null }));

type LookThroughResponse = components["schemas"]["LookThroughResponse"];
type PlanAuditRowDto = components["schemas"]["PlanAuditRowDto"];

const fund = (instrument_id: number, plan_type: string, market_value: string | null): PlanAuditRowDto => ({
  instrument_id,
  scheme_name: `Sample Fund ${instrument_id}`,
  isin: null,
  plan_type,
  market_value,
  ter: null,
  regular_ter: null,
  direct_ter: null,
  ter_date: null,
  estimated_annual_drag: null,
  cost_note: null,
});

function lookThrough(plan: Partial<LookThroughResponse>): LookThroughResponse {
  return {
    base_description: "",
    coverage_description: "",
    stock_pct_base: "",
    total_value: "1000.00",
    covered_value: "0.00",
    uncovered_value: "1000.00",
    coverage_pct: "0.0",
    not_in_shares_value: "0.00",
    coverage_quality: { state: "exact", label: "Exact", note: null, link_path: null, reasons: [] },
    effective_stocks: null,
    top_10_concentration_pct: null,
    underlying_stocks: [],
    funds: [],
    uncovered_holdings: [],
    overlap_matrix: [],
    asset_allocation: [],
    sector_allocation: [],
    market_cap_allocation: [],
    plan_audit: [],
    regular_plan_value: "0.00",
    estimated_annual_commission_drag: null,
    all_direct: false,
    plan_audit_notes: [],
    expense_ratio_source: null,
    ...plan,
  };
}

const page = (plan: Partial<LookThroughResponse>) =>
  render(<OverlapRiskPage data={lookThrough(plan)} privacy={false} themeKey="light" />);

describe("OverlapRiskPage plan audit", () => {
  it("shows no yearly cost, what is unknown and which funds have no price", () => {
    page({
      plan_audit: [fund(1, "regular", null), fund(2, "unknown", "1000.00")],
      regular_plan_value: null,
      plan_audit_notes: ["Expense ratios are missing.", "1 fund has no price."],
    });

    expect(screen.queryByText(/All Direct|Switching|10-yr/)).toBeNull();
    expect(screen.getAllByText("Expense ratios are missing.")).toHaveLength(2);
    expect(screen.getByText("1 fund has no price.")).toBeTruthy();
    const unpriced = screen.getByRole("row", { name: /Sample Fund 1/ });
    expect(unpriced.textContent).toContain("Regular");
    expect(unpriced.textContent).not.toContain("₹");
    expect(screen.getByRole("row", { name: /Sample Fund 2/ }).textContent).toContain("Unknown");
  });

  it("shows a partial yearly cost with each fund's ratios, date, reason and the source", () => {
    page({
      plan_audit: [
        {
          ...fund(1, "regular", "100000.00"),
          ter: "1.2",
          regular_ter: "1.2",
          direct_ter: "0.6",
          ter_date: "2000-12-24",
          estimated_annual_drag: "600.00",
        },
        { ...fund(2, "regular", "5000.00"), cost_note: "No published expense ratio." },
      ],
      estimated_annual_commission_drag: "600.00",
      plan_audit_notes: ["The yearly extra cost leaves out 1 Regular fund. The table says why."],
      expense_ratio_source: {
        name: "Sample source",
        url: "https://example.com/ratios",
        oldest_date: "2000-12-24",
        newest_date: "2000-12-24",
      },
    });

    const known = screen.getByRole("row", { name: /Sample Fund 1/ });
    expect(known.textContent).toContain("1.2%");
    expect(known.textContent).toContain("0.6%");
    expect(known.textContent).toContain("24 Dec 2000");
    expect(known.textContent).toContain("₹600");
    const unknown = screen.getByRole("row", { name: /Sample Fund 2/ });
    expect(unknown.textContent).toContain("—");
    expect(unknown.textContent).toContain("No published expense ratio.");
    expect(screen.getAllByText(/leaves out 1 Regular fund/)).toHaveLength(2);
    const link = screen.getByRole("link", { name: "Sample source" });
    expect(link.getAttribute("href")).toBe("https://example.com/ratios");
    expect(link.getAttribute("rel")).toBe("noreferrer");
    expect(screen.queryByText(/All Direct/)).toBeNull();
  });

  it("says All Direct only when the figures say every fund is Direct", () => {
    page({
      plan_audit: [fund(1, "direct", "1000.00")],
      all_direct: true,
      estimated_annual_commission_drag: "0.00",
    });

    expect(screen.getByText(/All Direct/)).toBeTruthy();
  });

  it("shows a zero cost of equal ratios without calling the funds Direct", () => {
    page({
      plan_audit: [
        { ...fund(1, "regular", "1000.00"), regular_ter: "0.5", direct_ter: "0.5", estimated_annual_drag: "0.00" },
      ],
      estimated_annual_commission_drag: "0.00",
    });

    expect(screen.getByRole("row", { name: /Sample Fund 1/ }).textContent).toContain("₹0");
    expect(screen.queryByText(/All Direct/)).toBeNull();
  });

  it("has no plan table or All Direct claim without mutual funds", () => {
    page({});

    expect(screen.getByText("No mutual funds")).toBeTruthy();
    expect(screen.queryByText(/All Direct/)).toBeNull();
    expect(screen.queryByText("Direct vs Regular Plan Audit")).toBeNull();
  });
});

describe("OverlapRiskPage holdings without a value", () => {
  it("counts a missing price apart from a missing exchange rate", () => {
    const uncovered = (instrument_id: number, reason_code: string) =>
      ({
        instrument_id,
        name: `Sample Share ${instrument_id}`,
        kind: "equity",
        value: null,
        reason_code,
      }) as unknown as LookThroughResponse["uncovered_holdings"][number];
    const { container } = page({
      uncovered_holdings: [
        uncovered(1, "price_missing"),
        uncovered(2, "price_missing"),
        uncovered(3, "fx_rate_missing"),
      ],
    });

    expect(container.textContent).toContain("+ 2 with no price (value unknown)");
    expect(container.textContent).toContain("+ 1 with no exchange rate (value unknown)");
  });
});

describe("OverlapRiskPage compact formatting", () => {
  it("compacts coverage headline, strip, and KPIs while keeping tables exact", () => {
    const data = lookThrough({
      total_value: "38369815.20",
      covered_value: "35201215.20",
      not_in_shares_value: "45230.40",
      uncovered_value: "3168600.00",
      coverage_pct: "91.7",
      effective_stocks: "18.4",
      top_10_concentration_pct: "54.2",
      estimated_annual_commission_drag: "13536.00",
      uncovered_holdings: [
        {
          instrument_id: 10,
          name: "Sample Bond Fund",
          isin: "INF000000010",
          kind: "mutual_fund",
          asset_class: "Debt",
          value: "3168600.00",
          reason_code: "not_equity",
          reason_label: "Not equity",
          reason_detail: null,
          disclosure_month: null,
        },
      ],
      underlying_stocks: [
        {
          isin: "INE000000001",
          name: "Sample Bank Ltd",
          sector: "Financial Services",
          market_cap: "Large Cap",
          direct_value: "1760000.00",
          fund_value: "3625000.00",
          direct_pct: "5.0",
          fund_pct: "10.3",
          total_pct: "15.3",
          total_value: "5385000.00",
          via_names: ["Sample Flexi Cap"],
          no_isin: false,
          note: null,
        },
      ],
      plan_audit: [
        {
          ...fund(20, "regular", "1805000.00"),
          scheme_name: "Sample Regular ELSS",
          regular_ter: "1.80",
          direct_ter: "1.05",
          estimated_annual_drag: "13536.00",
        },
      ],
    });

    const { rerender } = render(
      <OverlapRiskPage data={data} privacy={false} themeKey="light" />
    );

    const coveredEls = screen.getAllByText("₹3.52 Cr");
    expect(coveredEls.length).toBe(3);
    for (const el of coveredEls) {
      expect(el.getAttribute("title")).toBe("₹3,52,01,215");
    }

    expect(screen.getByText("₹3.84 Cr").getAttribute("title")).toBe("₹3,83,69,815");
    expect(screen.getByText("₹45,230").getAttribute("title")).toBeNull();
    expect(screen.getByText("₹31.69 L").getAttribute("title")).toBe("₹31,68,600");
    expect(screen.getAllByText("₹13,536").every((el) => el.getAttribute("title") === null)).toBe(
      true
    );

    // Table rows and phone cards remain exact.
    expect(screen.getAllByText("₹31,68,600.00").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("₹53,85,000").length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText("₹18,05,000").every((el) => el.getAttribute("title") === null)
    ).toBe(true);

    // Annual extra cost >= ₹1 L compacts with an exact hover tooltip.
    rerender(
      <OverlapRiskPage
        data={{ ...data, estimated_annual_commission_drag: "150000" }}
        privacy={false}
        themeKey="light"
      />
    );
    expect(screen.getByText("₹1.50 L").getAttribute("title")).toBe("₹1,50,000");
  });
});
