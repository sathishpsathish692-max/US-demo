export function formatTime12h(hhmm?: string | null): string {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm).trim())) return String(hhmm || "");
  const [hStr, mStr] = String(hhmm).trim().split(":");
  const h = Number(hStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function formatUsd(amount?: number | null): string {
  if (amount == null || Number.isNaN(Number(amount))) return "$—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

export const QUICK_TEST_PROMPTS = [
  "My AC is blowing warm air",
  "How much is a tune-up?",
  "Book a technician tomorrow",
  "What are your hours & service area?",
];
