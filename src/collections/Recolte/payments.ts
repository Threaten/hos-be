/**
 * How a Récolte de Saison order is paid.
 *
 * - cod: cash (or a transfer) to the courier. Nothing to do online.
 * - bank: a transfer to the shop's account; the order page shows a VietQR code. Staff tick Paid
 *   when the money arrives.
 * - momo, zalopay, vnpay, card: an online gateway. No gateway is connected yet. While the site's
 *   "Simulated payments" is ticked, the buyer goes through a practice payment page on the site
 *   (/thanh-toan/<code>) and chooses the outcome; the order records it as simulated.
 *
 * Connecting a real gateway later: add it to GATEWAYS below. `start` asks the gateway for a payment
 * and returns the address to send the buyer to; the gateway's callback (IPN/webhook) then needs its
 * own endpoint that checks the gateway's signature and calls `recordPayment` in Orders.ts. Until a
 * method has a gateway, it is offered only in simulated mode.
 */

export const PAYMENT_METHODS = [
  { value: "cod", label: "Cash on delivery" },
  { value: "bank", label: "Bank transfer" },
  { value: "momo", label: "MoMo" },
  { value: "zalopay", label: "ZaloPay" },
  { value: "vnpay", label: "VNPay" },
  { value: "card", label: "Card (Visa, Mastercard, JCB)" },
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];
export type OnlineMethod = Exclude<PaymentMethod, "cod" | "bank">;

export const ONLINE_METHODS = PAYMENT_METHODS.filter((m) => m.value !== "cod" && m.value !== "bank") as {
  value: OnlineMethod;
  label: string;
}[];

export const isOnline = (m: unknown): m is OnlineMethod => ONLINE_METHODS.some((o) => o.value === m);
export const isMethod = (m: unknown): m is PaymentMethod => PAYMENT_METHODS.some((o) => o.value === m);

export type PaymentSettings = {
  cod?: boolean | null;
  bank?: { accountNumber?: string | null } | null;
  online?: ({ sandbox?: boolean | null } & Partial<Record<OnlineMethod, boolean | null>>) | null;
};

/** A real gateway for an online method (none yet) */
export interface Gateway {
  /** Ask the gateway for a payment of `amount` ₫ for order `code`; the buyer is sent to the address returned */
  start(order: { code: string; amount: number; returnUrl: string }): Promise<{ redirectUrl: string }>;
}
export const GATEWAYS: Partial<Record<OnlineMethod, Gateway>> = {};

export const sandboxOn = (site: PaymentSettings) => site.online?.sandbox !== false;

/** The ways to pay the checkout offers, in order */
export function availableMethods(site: PaymentSettings): PaymentMethod[] {
  const out: PaymentMethod[] = [];
  if (site.cod !== false) out.push("cod");
  if (site.bank?.accountNumber || sandboxOn(site)) out.push("bank");
  for (const m of ONLINE_METHODS) {
    if (site.online?.[m.value] === false) continue;
    if (GATEWAYS[m.value] || sandboxOn(site)) out.push(m.value);
  }
  return out;
}

/** What the buyer does after placing the order */
export function nextStep(method: PaymentMethod, site: PaymentSettings): "none" | "transfer" | "gateway" | "simulate" {
  if (method === "cod") return "none";
  if (method === "bank") return "transfer";
  return GATEWAYS[method] ? "gateway" : "simulate";
}
