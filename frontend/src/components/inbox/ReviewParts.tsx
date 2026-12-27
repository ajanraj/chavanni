import React, { useContext, useLayoutEffect, useRef } from "react";
import type { components } from "../../api/schema";
import { formatDayMonth } from "../../lib/istDate";
import { QualityUiContext } from "../common/QualityBadge";
import { Money } from "../money/Money";
import { ExternalLink, FileText, Layers, Pencil } from "../ui/icons";
import { cx } from "../ui/cx";
import { BeforeAfter, noneHeld } from "./HoldingImpactList";
import "./reviewGrid.css";

/*
 * The review screen has one reading order: what the request is, what it changes, what that does to
 * the portfolio, and the proof. Its type has four sizes and each has one job: the theme's page
 * heading for the request, md for a name and the figure that will be saved, sm for the words
 * around them, and xs for a label.
 */

/** The sizes a title may take, the first that has room. */
const TITLE_SIZES = ["xl", "lg", "md"] as const;

/*
 * The two headings size the text inside them. Some themes set every h2 and h3 to one size, which
 * would make the title no bigger than a row, or a label bigger than what it names.
 */
export const RequestTitle: React.FC<{
  /**
   * Keep to a slot of one height, so nothing under the title moves when another request is opened.
   * Without it a title has two big lines before it gets smaller, and then as many as it needs.
   */
  fit?: boolean;
  children: React.ReactNode;
}> = ({ fit = false, children }) => {
  const slot = useRef<HTMLHeadingElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  const choose = () => {
    const box = slot.current;
    const text = words.current;
    if (!box || !text) return;
    text.dataset.size = "xl";
    const room = fit
      ? parseFloat(getComputedStyle(box).minHeight)
      : parseFloat(getComputedStyle(text).lineHeight) * 2;
    if (!room) return;
    for (const size of fit ? TITLE_SIZES : TITLE_SIZES.slice(0, 2)) {
      text.dataset.size = size;
      if (text.offsetHeight <= room) break;
    }
  };
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  useLayoutEffect(() => chooseRef.current(), [fit, children]);
  // The width changes with the window, and the letters when the theme's own typeface arrives.
  useLayoutEffect(() => {
    if (!slot.current || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => chooseRef.current());
    watch.observe(slot.current);
    void document.fonts?.ready.then(() => chooseRef.current());
    return () => watch.disconnect();
  }, [fit]);
  return (
    <h2 ref={slot} className={cx(fit && "rv-title-slot")}>
      <span ref={words} className="rv-title block text-xl font-semibold text-balance wrap-anywhere">
        {children}
      </span>
    </h2>
  );
};

/** Names a part of the request. Quieter than what it names, unless it is the news itself (`lead`). */
export const PartHeading: React.FC<{ tone?: "loss" | "lead"; children: React.ReactNode }> = ({
  tone,
  children,
}) => (
  <h3>
    <span
      className={cx(
        "block",
        tone === "lead" ? "text-md text-ink" : "text-sm",
        tone === "loss" && "text-loss",
        !tone && "text-ink-muted"
      )}
    >
      {children}
    </span>
  </h3>
);

/**
 * Chavanni names its own corporate actions "Company: action (date)". Split that, so a list can lead
 * with the company. A title from a connected app is never taken apart: it may say anything.
 */
export function splitOwnTitle(item: { producer: string; title: string }) {
  if (!item.producer.startsWith("builtin:")) return null;
  const m = /^(.+): (.+?)( needs details)? \((record date )?(\d{4}-\d{2}-\d{2})\)$/.exec(item.title);
  if (!m) return null;
  return {
    company: m[1],
    action: m[2].replace("->", "→"),
    day: `${m[4] ?? ""}${formatDayMonth(m[5])}`,
  };
}

/** What kind of request it is, in the words the rest of the app uses. */
export function requestKind(item: { kind: string; change_set_kind?: string | null }): string {
  if (item.kind === "statement") return "Statement";
  if (item.change_set_kind === "transaction") return "Transaction changes";
  return item.change_set_kind === "corporate_action" ? "Corporate action" : "Change set";
}

const STATES: Record<string, string> = {
  applied: "Applied",
  rejected: "Rejected",
  undone: "Undone",
  failed: "Failed",
};

/** Where a request stands. */
export const stateWord = (item: { state: string; needs_details: boolean }): string =>
  item.state === "pending"
    ? item.needs_details
      ? "Needs details"
      : "Needs your approval"
    : STATES[item.state] ?? "Failed";

/** A page, a pencil or a pile of units, to find a kind of request by. The words beside it say it too. */
export const RequestIcon: React.FC<{ item: { kind: string; change_set_kind?: string | null } }> = ({
  item,
}) => {
  const Icon =
    item.kind === "statement" ? FileText : item.change_set_kind === "transaction" ? Pencil : Layers;
  return <Icon className="size-5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />;
};

const REFERENCE = "underline decoration-rule-strong decoration-1 underline-offset-4 hover:decoration-current";

/**
 * A holding, or one transaction in it, that the request is about. A plain click goes there inside the
 * app, so the request is still open on the way back. It is a real link, so it opens in a new tab too.
 */
export const HoldingLink: React.FC<{
  instrumentId: number | null | undefined;
  eventId?: number | null;
  className?: string;
  children: React.ReactNode;
}> = ({ instrumentId, eventId, className = REFERENCE, children }) => {
  const { navigate } = useContext(QualityUiContext);
  if (instrumentId == null) return <>{children}</>;
  const path = `/holdings?instrument=${instrumentId}${eventId == null ? "" : `&edit_event=${eventId}`}`;
  return (
    <a
      href={path}
      title={eventId == null ? "Open this holding" : "Open this transaction"}
      className={className}
      onClick={(e) => {
        if (!navigate || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(path);
      }}
    >
      {children}
    </a>
  );
};

/** A page outside the app. It opens in a new tab and learns nothing about where it was opened from. */
export const WebLink: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a
    href={href}
    title={href}
    target="_blank"
    rel="noopener noreferrer"
    className="text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-current [&_svg]:ml-1.5 [&_svg]:inline [&_svg]:size-3 [&_svg]:align-baseline"
  >
    {children}
    <ExternalLink aria-hidden="true" />
  </a>
);

/** Words an app wrote, with any web address in them made into a link. */
export const TextWithLinks: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/(https?:\/\/[^\s<>"“”]*[^\s<>"“”.,;:!?)\]])/).map((part, i) =>
      i % 2 === 1 ? (
        <WebLink key={i} href={part}>
          {part}
        </WebLink>
      ) : (
        part
      )
    )}
  </>
);

/**
 * One request in the list. A waiting one is a name with a line under it. A finished one is a single
 * small line, so that what still needs you is what stands out.
 */
export const RequestRow: React.FC<{
  icon: React.ReactNode;
  name: string;
  /** Everything the name says, unshortened. */
  fullName: string;
  selected: boolean;
  onSelect: () => void;
  /** The line under a waiting request. */
  meta?: React.ReactNode;
  /** What became of a finished request, and the day. It makes the row a finished one. */
  settled?: string;
}> = ({ icon, name, fullName, selected, onSelect, meta, settled }) => (
  <li>
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? "true" : undefined}
      className={cx(
        "items-center rounded-r-item px-3 text-left motion-colors focus-visible:-outline-offset-2",
        settled ? "py-1.5 text-ink-muted" : "py-2.5",
        selected ? "bg-surface-hover shadow-mark" : "hover:bg-surface-hover"
      )}
    >
      <span className="flex justify-center">{icon}</span>
      <span className={cx("min-w-0", !settled && "col-span-2")}>
        <span
          title={fullName}
          className={cx("block truncate", settled ? "text-sm" : "text-md font-semibold", selected && "text-ink")}
        >
          {name}
        </span>
        {meta && <span className="block truncate text-sm text-ink-muted">{meta}</span>}
      </span>
      {settled && <span className="text-xs">{settled}</span>}
    </button>
  </li>
);

/**
 * A thing on the left with a line under it, and its figures on the right: either fields that change,
 * which use the sheet's own columns, or a block of their own.
 */
export const FigureRow: React.FC<{
  name: React.ReactNode;
  meta?: React.ReactNode;
  changes?: FieldChange[];
  figures?: React.ReactNode;
  /** A tick box in front, which the name also presses. */
  tick?: React.ReactNode;
  /** Ticked off: still readable, no longer the point. */
  off?: boolean;
  /** Below the row: a reason, or what stops it. */
  children?: React.ReactNode;
}> = ({ name, meta, changes = [], figures, tick, off = false, children }) => {
  const Words = tick ? "label" : "div";
  return (
    <li
      className="rv-part rv-row"
      style={{ "--rv-lines": Math.max(changes.length, 1) } as React.CSSProperties}
    >
      <Words className={cx("rv-words", Boolean(tick) && "cursor-pointer")}>
        {/* Centred on the name's line, not on the two lines together. */}
        {tick && <span className="rv-tick flex h-[1.375rem] items-center">{tick}</span>}
        <span className="block min-w-0">
          <span className={cx("block text-md font-semibold wrap-anywhere", off && "text-ink-muted")}>
            {name}
          </span>
          {meta && <span className="block text-sm text-ink-muted">{meta}</span>}
        </span>
      </Words>
      {changes.length > 0 && <FieldChanges changes={changes} off={off} />}
      {figures && <div className={cx("rv-block", off && "opacity-60")}>{figures}</div>}
      {children && <div className="space-y-1 pt-0.5 text-sm">{children}</div>}
    </li>
  );
};

const FIELD_NAMES: Record<string, string> = {
  quantity: "Units",
  trade_date: "Date",
  employer_tax_inr_per_share: "Employer tax per share",
};
const fieldName = (field: string) => {
  const words = field.replace(/_/g, " ");
  return FIELD_NAMES[field] ?? words.charAt(0).toUpperCase() + words.slice(1);
};

interface FieldChange {
  field: string;
  before: string;
  after: string;
  derived?: boolean;
}

/** What each field says now and what it will say. Its cells sit in the sheet's columns. */
const FieldChanges: React.FC<{ changes: FieldChange[]; off: boolean }> = ({ changes, off }) => (
  <dl className="rv-changes tabular-nums">
    {changes.map((c, i) => (
      <div key={i}>
        <dt className={cx("pr-2 text-xs text-ink-muted", off && "opacity-60")}>
          {fieldName(c.field)}
          {c.derived && <span className="ml-1.5">(derived)</span>}
        </dt>
        <dd className="rv-was text-sm text-ink-muted">{c.before}</dd>
        <dd className="rv-arrow text-sm text-ink-muted">
          <span role="img" aria-label="becomes">
            →
          </span>
        </dd>
        <dd className={cx("rv-now text-md font-semibold", off && "opacity-60")}>{c.after}</dd>
      </div>
    ))}
  </dl>
);

type Impact = components["schemas"]["ReviewOverallImpactDto"];
type AccountImpact = components["schemas"]["ReviewAccountImpactDto"];

/** What the request does to the totals. A total that moves is a figure; the rest are one sentence. */
export const TotalsImpact: React.FC<{
  impact: Impact;
  accounts: AccountImpact[] | undefined;
  privacy: boolean;
}> = ({ impact, accounts, privacy }) => {
  const totals = [
    {
      label: "Cost basis",
      word: "cost",
      before: impact.before_cost,
      after: impact.after_cost,
      delta: impact.delta_cost,
      noneBefore: noneHeld(accounts, "before_units"),
      noneAfter: noneHeld(accounts, "after_units"),
    },
    {
      label: "Realized gains",
      word: "realized gains",
      before: impact.before_realized_gain,
      after: impact.after_realized_gain,
      delta: impact.delta_realized_gain,
    },
    {
      label: "Estimated tax",
      word: "estimated tax",
      before: impact.before_estimated_tax,
      after: impact.after_estimated_tax,
      delta: impact.delta_estimated_tax,
    },
  ];
  // An unknown total can't be called unchanged, so it stays a figure and says that it isn't known.
  const same = (t: (typeof totals)[number]) =>
    t.before != null && t.after != null && Number(t.before) === Number(t.after);
  const moved = totals.filter((t) => !same(t));
  const still: { word: string; value?: string | null }[] = totals
    .filter(same)
    .map((t) => ({ word: t.word, value: Number(t.after) === 0 ? null : t.after }));
  if (impact.holdings_affected === 0) still.unshift({ word: "holdings" });
  const one = still.length === 1 && !["holdings", "realized gains"].includes(still[0].word);
  return (
    <div className="space-y-3">
      {impact.holdings_affected > 0 && !accounts?.length && (
        <p className="text-sm">
          Changes {impact.holdings_affected} holding{impact.holdings_affected === 1 ? "" : "s"}.
        </p>
      )}
      {moved.length > 0 && (
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          {moved.map(({ label, word, ...figures }) => (
            <div key={word}>
              <dt className="text-xs text-ink-muted">{label}</dt>
              <dd className="text-md tabular-nums">
                <BeforeAfter money privacy={privacy} {...figures} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {still.length > 0 && (
        <p className="text-sm text-ink-muted">
          {still.map(({ word, value }, i) => (
            <React.Fragment key={word}>
              {i > 0 && (i === still.length - 1 ? " and " : ", ")}
              {i === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word}
              {value && (
                <>
                  {" "}
                  (<Money value={value} privacy={privacy} />)
                </>
              )}
            </React.Fragment>
          ))}{" "}
          {one ? "stays" : "stay"} the same.
        </p>
      )}
      {impact.has_incomplete_gains && (
        <p className="text-sm text-warning">
          Some disposals in affected FYs are incomplete (missing cost, purchase date, or unmatched
          units), so realized gain and tax totals are partial estimates.
        </p>
      )}
    </div>
  );
};
