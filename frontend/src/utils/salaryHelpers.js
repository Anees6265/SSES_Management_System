/**
 * Helpers to parse, normalize, and format placement salary packages consistently.
 *
 * Canonical DB storage unit for placedInfo.salary is annual INR (e.g. 600000 for 6 LPA).
 * Legacy or LPA-entered values (e.g. 6, 6.5, "6.5 LPA") are safely detected and handled
 * so UI screens never render "₹0.0 LPA" or "600000 LPA".
 */

const LPA_THRESHOLD = 1000;
const INR_PER_LAKH = 100000;

export const parseSalaryNumber = (value) => {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : 0;

  const cleaned = String(value)
    .replace(/,/g, "")
    .replace(/₹/g, "")
    .replace(/rs\.?/gi, "")
    .replace(/inr/gi, "")
    .replace(/lpa/gi, "")
    .replace(/per\s*annum/gi, "")
    .replace(/\/\s*year/gi, "")
    .trim();

  const match = cleaned.match(/-?\d+(\.\d+)?/);
  if (!match) return 0;
  const num = Number(match[0]);
  return Number.isFinite(num) && num > 0 ? num : 0;
};

export const getSalaryInLPA = (value) => {
  const num = parseSalaryNumber(value);
  if (num <= 0) return 0;
  return num < LPA_THRESHOLD ? num : num / INR_PER_LAKH;
};

export const normalizeSalaryToAnnualINR = (value) => {
  const num = parseSalaryNumber(value);
  if (num <= 0) return 0;
  return num < LPA_THRESHOLD ? Math.round(num * INR_PER_LAKH) : num;
};

export const formatSalaryLPA = (value, { decimals = 1, fallback = "—" } = {}) => {
  const lpa = getSalaryInLPA(value);
  if (lpa <= 0) return fallback;
  return `₹${lpa.toFixed(decimals)} LPA`;
};
