// Reads the pasted text of a financial aid letter and finds the grants, loans and
// costs in it. Runs in the browser only: the letter never leaves the device.
// No guessing beyond the words on each line: every line used is shown to the
// student, who can turn any of them off before the numbers are filled in.

export type Kind = "grant" | "loan" | "tuition" | "housing" | "other" | "skip";

export type Found = {
  id: number;
  label: string; // the words on the line, without the amounts
  amount: number; // per year
  kind: Kind;
  on: boolean; // counted unless the student turns it off
  note?: string; // why a line is left out by default
};

export type LetterResult = {
  items: Found[];
  renew: boolean | null; // null: the letter doesn't say
  perTerm: boolean; // amounts were given per term and added up
};

// Money: "$5,500", "$5,500.00", "5,500", "$750". A bare 4-6 digit number counts
// only when it isn't a year.
const MONEY = /\$\s?\d[\d,]*(?:\.\d{1,2})?|\b\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?\b|\b\d{4,6}(?:\.\d{2})?\b/g;

const RULES: { kind: Kind; re: RegExp; on?: boolean; note?: string }[] = [
  { kind: "skip", re: /\b(total|subtotal|net (price|cost)|balance|remaining|you owe|amount due|due by|estimated cost|bill)\b/i, note: "A total, not a single item" },
  { kind: "skip", re: /\b(expected family|efc|sai|student aid index|family contribution|parent contribution|income|agi|refund)\b/i, note: "Not aid" },
  { kind: "skip", re: /work[\s-]?study|\bfws\b|student employment/i, note: "Work-study is paid as you work, so it isn't counted as aid" },
  { kind: "loan", re: /parent\s*plus|\bplus loan|parent loan/i, on: false, note: "Parent PLUS is your parents' loan. Turn it on to count it" },
  { kind: "loan", re: /private|alternative loan|outside loan/i, on: false, note: "Private loans are suggested, not offered. Turn it on to count it" },
  { kind: "other", re: /loan fee|origination/i },
  { kind: "loan", re: /\bloans?\b|direct (sub|unsub)|\bsubsidized|\bunsubsidized|stafford|perkins/i },
  {
    kind: "grant",
    re: /grant|scholarship|award|fellowship|waiver|remission|\bpell\b|\bseog\b|gift aid|merit|need[\s-]based|tuition discount|institutional aid|cal grant|\btap\b|promise|opportunity|bursary/i,
  },
  { kind: "tuition", re: /tuition|\bfees?\b/i },
  { kind: "housing", re: /housing|\broom\b|board|meal|food|dining|rent|living|residence/i },
  { kind: "other", re: /books?|supplies|transport|travel|personal|misc|technology|computer|laptop|health|insurance|other/i },
];

const isYear = (raw: string) => /^(19|20)\d\d$/.test(raw.replace(/\.\d+$/, ""));

function amountsIn(line: string): { values: number[]; rest: string; strong: boolean } {
  const values: number[] = [];
  let strong = false; // at least one amount written like money ($ or 1,000)
  const rest = line.replace(MONEY, (m, offset: number) => {
    const raw = m.replace(/[$\s]/g, "");
    const bare = !m.includes("$") && !raw.includes(",");
    // "2026-27", "2026-2027", "Fall 2026": years, not money
    if (bare && (isYear(raw) || /[-–/]\s*$/.test(line.slice(0, offset)) || /^\s*[-–/]\s*\d/.test(line.slice(offset + m.length)))) return m;
    const v = Math.round(parseFloat(raw.replace(/,/g, "")));
    if (!Number.isFinite(v)) return m;
    values.push(v);
    if (!bare) strong = true;
    return " ";
  });
  return { values, rest, strong };
}

function clean(label: string) {
  return label
    .replace(/[\t|:]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s\-–•*.]+|[\s\-–•*.:]+$/g, "")
    .trim();
}

export function readLetter(text: string): LetterResult {
  const raw = text.replace(/\r/g, "").split("\n").map((l) => l.trim());

  // A PDF copy often puts the label and its amount on separate lines.
  const lines: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const l = raw[i];
    if (!l) continue;
    const next = raw[i + 1] ?? "";
    const hasLetters = /[a-z]{3}/i.test(l);
    if (hasLetters && amountsIn(l).values.length === 0 && next && !/[a-z]{3}/i.test(next) && amountsIn(next).values.length > 0) {
      lines.push(`${l} ${next}`);
      i++;
    } else lines.push(l);
  }

  // Amounts per term: a header or line naming both terms, or "per semester".
  const all = lines.join(" ").toLowerCase();
  const perTermWords = (/\bfall\b/.test(all) && /\bspring\b/.test(all)) || /per (semester|term|quarter)/.test(all);

  // A header row like "Award  Fall  Total" (words, no amounts) means a Total column.
  const totalColumn = lines.some((l) => amountsIn(l).values.length === 0 && /\btotal\b/i.test(l) && /\b(fall|spring|semester|term|year|annual)\b/i.test(l));

  const items: Found[] = [];
  let perTerm = false;
  for (const line of lines) {
    const { values, rest, strong } = amountsIn(line);
    const positive = values.filter((v) => v > 0);
    if (positive.length === 0) continue;
    const label = clean(rest);
    if (!/[a-z]{3}/i.test(label)) continue; // a row of numbers with no words

    // Several amounts on one line: Fall / Spring / Year columns.
    let amount = positive[0];
    if (positive.length > 1) {
      const last = positive[positive.length - 1];
      const sumBefore = positive.slice(0, -1).reduce((a, b) => a + b, 0);
      // The last column is the year total when it adds up the others, and with only
      // two amounts (Fall $X, Total $X) only if the table has a Total column.
      const isTotal = Math.abs(last - sumBefore) <= 1 && (positive.length > 2 || totalColumn);
      if (isTotal) amount = last;
      else if (perTermWords) {
        amount = positive.reduce((a, b) => a + b, 0);
        perTerm = true;
      }
    } else if (/per (semester|term)/i.test(line)) {
      amount = positive[0] * 2;
      perTerm = true;
    }

    const rule = RULES.find((r) => r.re.test(label));
    if (!rule) {
      if (!strong) continue; // zip codes, ID numbers and the like
      items.push({ id: items.length, label, amount, kind: "skip", on: false, note: "Not sure what this is" });
      continue;
    }
    items.push({ id: items.length, label, amount, kind: rule.kind, on: rule.kind !== "skip" && rule.on !== false, note: rule.note });
  }

  let renew: boolean | null = null;
  if (/non[\s-]?renewable|one[\s-]?time|first[\s-]year only|not renewable|this year only/i.test(all)) renew = false;
  else if (/renewable|renewed|each year|every year|for (four|4) years/i.test(all)) renew = true;

  return { items, renew, perTerm };
}

export type Fill = { grants?: number; loans?: number; tuition?: number; housing?: number; other?: number };

/** What the counted lines add up to. A field is left out when no line fed it. */
export function toFill(items: Found[]): Fill {
  const fill: Fill = {};
  for (const it of items) {
    if (!it.on || it.kind === "skip") continue;
    const key = it.kind === "grant" ? "grants" : it.kind === "loan" ? "loans" : it.kind;
    fill[key] = (fill[key] ?? 0) + it.amount;
  }
  return fill;
}
