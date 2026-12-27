import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { components } from "../../api/schema";
import { formatDayMonth } from "../../lib/istDate";
import { FigureRow, splitOwnTitle, stateWord, TextWithLinks, TotalsImpact } from "./ReviewParts";

type Impact = components["schemas"]["ReviewOverallImpactDto"];

const impact = (changes: Partial<Impact>): Impact => ({
  holdings_affected: 1,
  before_cost: "1000.00",
  after_cost: "1000.00",
  delta_cost: "0.00",
  before_realized_gain: "0.00",
  after_realized_gain: "0.00",
  delta_realized_gain: "0.00",
  before_estimated_tax: "0.00",
  after_estimated_tax: "0.00",
  delta_estimated_tax: "0.00",
  affected_fys: [],
  has_incomplete_gains: false,
  ...changes,
});

const totals = (changes: Partial<Impact>) =>
  render(<TotalsImpact impact={impact(changes)} accounts={undefined} privacy={false} />).container
    .textContent;

describe("TotalsImpact", () => {
  it("says in a sentence which totals stay the same", () => {
    expect(totals({})).toContain("Cost (₹1,000), realized gains and estimated tax stay the same.");
  });

  it("never calls a total it doesn't know unchanged, or ₹0", () => {
    const shown = totals({ before_cost: null, after_cost: null, delta_cost: null });
    expect(shown).toContain("Cost basis");
    expect(shown).toContain("—");
    expect(shown).toContain("Realized gains and estimated tax stay the same.");
    expect(shown).not.toContain("₹0");
  });

  it("shows a total that becomes known or unknown as a change", () => {
    expect(totals({ before_cost: null, delta_cost: null })).toContain("Now known");
    expect(totals({ after_cost: null, delta_cost: null })).toContain("No longer known");
  });
});

describe("splitOwnTitle", () => {
  const title = "Sample Industries Ltd: Bonus 1:10 (2026-12-22)";

  it("takes Chavanni's own title apart", () => {
    expect(splitOwnTitle({ producer: "builtin:corporate_actions", title })).toEqual({
      company: "Sample Industries Ltd",
      action: "Bonus 1:10",
      day: formatDayMonth("2026-12-22"),
    });
  });

  it("leaves a title that an app or plugin wrote as it is", () => {
    expect(splitOwnTitle({ producer: "mcp_token:1", title })).toBeNull();
    expect(splitOwnTitle({ producer: "plugin:sample", title })).toBeNull();
  });
});

describe("stateWord", () => {
  it.each([
    ["pending", false, "Needs your approval"],
    ["pending", true, "Needs details"],
    ["applied", true, "Applied"],
    ["undone", false, "Undone"],
  ])("says how a request that is %s stands (needs details: %s)", (state, needs_details, word) => {
    expect(stateWord({ state, needs_details })).toBe(word);
  });
});

describe("TextWithLinks", () => {
  it("links a web address without the full stop after it, and changes no words", () => {
    const text = "See https://example.org/filing/88. Then approve.";
    const { container } = render(<TextWithLinks text={text} />);
    expect(container.textContent).toBe(text);
    expect(screen.getByRole("link").getAttribute("href")).toBe("https://example.org/filing/88");
  });

  it("doesn't link anything but http and https", () => {
    render(<TextWithLinks text="javascript:alert(1) file:///etc/hosts" />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("FigureRow", () => {
  it("names each changed field and keeps a value that isn't known apart from zero", () => {
    render(
      <ul>
        <FigureRow
          name="Sample Industries"
          changes={[
            { field: "employer_tax_inr_per_share", before: "—", after: "5,732.75" },
            { field: "fees", before: "0", after: "25", derived: true },
          ]}
        />
      </ul>
    );
    expect(screen.getByText("Employer tax per share").parentElement!.textContent).toBe(
      "Employer tax per share—→5,732.75"
    );
    expect(screen.getByText("(derived)")).toBeTruthy();
  });
});
