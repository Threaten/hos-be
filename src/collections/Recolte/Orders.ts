import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  APIError,
  addDataAndFileToRequest,
  type CollectionAfterChangeHook,
  type CollectionBeforeChangeHook,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
  type Endpoint,
  type PayloadRequest,
} from "payload";
import { sendTelegramMessage } from "@/utilities/telegram";
import type { RecolteOrder, RecolteProduct } from "@/payload-types";
import { RECOLTE_GROUP, hideRecolte, recolteCan } from "./access";
import { PAYMENT_METHODS, availableMethods, isMethod, isOnline, nextStep, sandboxOn, type PaymentMethod, type PaymentSettings } from "./payments";

/**
 * Orders from bonnesaison.houseofsenses.vn. While the shop is open (Site & checkout → Shop open) anyone
 * may place one; while it is closed only signed-in staff can. Only Bonne Saison staff can see them.
 * The site sends only the products, how many, and the buyer's details: names, prices, delivery and
 * the total are worked out here from the CMS, so nobody can change a price from the browser.
 * A new order is sent to the team's Telegram, and so is a payment.
 *
 * The buyer gets a private token with the order (payToken): with it, or with the order number and
 * their phone number, the site shows the order's progress (GET /api/recolte-orders/lookup) and, for
 * an unpaid order, lets them pay it or change how to pay (payments.ts).
 */

const MAX_QTY = 50;

const vnd = (n: number) => `${new Intl.NumberFormat("vi-VN").format(Math.round(n))} ₫`;

const newCode = () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `BS-${s}`; // Bonne Saison; orders placed before the rename keep RS-
};

const idOf = (v: unknown): string | null =>
  v && typeof v === "object" ? String((v as { id: unknown }).id) : v ? String(v) : null;

/**
 * While the shop is closed, only signed-in staff may add an order. The website shows this message as
 * it is, so it is in the buyer's language. Runs first, so nothing is checked, saved or sent to Telegram.
 */
const refuseWhileClosed: CollectionBeforeValidateHook<RecolteOrder> = async ({ data, operation, req }) => {
  if (operation !== "create" || req.user) return data;
  const site = await req.payload.findGlobal({ slug: "recolte-site", depth: 0, overrideAccess: true, req });
  if (!site.shopOpen)
    throw new APIError(data?.lang === "en" ? "We are not taking orders yet." : "Bonne Saison chưa nhận đặt hàng.", 403, null, true);
  return data;
};

/** On a new order: real prices, delivery and total; a fresh order number; status New */
const priceOrder: CollectionBeforeChangeHook<RecolteOrder> = async ({ data, operation, req }) => {
  if (operation !== "create") return data;
  const staff = Boolean(req.user);
  // The website shows these messages as they are, so they are in the buyer's language
  const say = (vi: string, en: string) => (data.lang === "en" ? en : vi);

  const rows = (data.items ?? []).filter((r) => /^[a-f0-9]{24}$/i.test(idOf(r?.product) ?? "") && Number(r?.quantity) > 0);
  if (!rows.length) throw new APIError(say("Đơn hàng chưa có sản phẩm.", "Your order has no products."), 400, null, true);

  const ids = [...new Set(rows.map((r) => idOf(r.product)!))];
  const { docs } = await req.payload.find({
    collection: "recolte-products",
    where: { id: { in: ids } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  });
  const byId = new Map(docs.map((p) => [p.id, p as RecolteProduct]));

  const items = rows.map((r) => {
    const product = byId.get(idOf(r.product)!);
    if (!product || (!product.published && !staff)) throw new APIError(say("Một sản phẩm trong đơn hàng không còn được bán.", "A product in your order is no longer sold."), 400, null, true);
    if (product.stock === "out" && !staff) throw new APIError(say(`${product.name} đã hết hàng.`, `${product.nameEn || product.name} is sold out.`), 400, null, true);
    const quantity = Math.min(MAX_QTY, Math.max(1, Math.floor(Number(r.quantity))));
    return {
      product: product.id,
      name: product.name,
      nameEn: product.nameEn ?? undefined,
      size: product.size ?? undefined,
      unitPrice: product.price,
      quantity,
      lineTotal: product.price * quantity,
    };
  });

  const site = await req.payload.findGlobal({ slug: "recolte-site", depth: 0, overrideAccess: true, req });
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const free = (site.freeShippingFrom ?? 0) > 0 && subtotal >= (site.freeShippingFrom ?? 0);
  const delivery = data.deliveryMethod === "pickup" && site.pickupAddress ? "pickup" : "delivery";
  const shipping = delivery === "pickup" || free ? 0 : (site.shippingFee ?? 0);

  if (delivery === "delivery" && !data.address?.trim()) throw new APIError(say("Vui lòng nhập địa chỉ giao hàng.", "Please enter a delivery address."), 400, null, true);
  const methods = availableMethods(site as PaymentSettings);
  const payment: PaymentMethod = isMethod(data.paymentMethod) && methods.includes(data.paymentMethod) ? data.paymentMethod : (methods[0] ?? "cod");

  return {
    ...data,
    code: newCode(),
    payToken: randomBytes(18).toString("base64url"),
    items,
    subtotal,
    shipping,
    total: subtotal + shipping,
    deliveryMethod: delivery,
    paymentMethod: payment,
    lang: data.lang === "en" ? "en" : "vi",
    ...(staff ? {} : { status: "new", paid: false, staffNote: undefined, payments: [] }),
    paymentStatus: staff && data.paid ? "paid" : payment === "cod" ? "unpaid" : "pending",
  };
};

/** Paid and Payment status move together, whichever of them staff change */
const syncPaid: CollectionBeforeChangeHook<RecolteOrder> = ({ data, originalDoc, operation }) => {
  if (operation !== "update" || !originalDoc) return data;
  if (data.paid !== undefined && data.paid !== originalDoc.paid) data.paymentStatus = data.paid ? "paid" : originalDoc.paymentMethod === "cod" ? "unpaid" : "pending";
  else if (data.paymentStatus && data.paymentStatus !== originalDoc.paymentStatus) data.paid = data.paymentStatus === "paid";
  return data;
};

const methodLabel = (m: unknown) => PAYMENT_METHODS.find((p) => p.value === m)?.label ?? String(m ?? "");

const notify: CollectionAfterChangeHook<RecolteOrder> = async ({ doc, operation, req }) => {
  if (operation !== "create") return doc;
  const lines = [
    `🍓 Bonne Saison: new order ${doc.code}`,
    "",
    `${doc.customerName} · ${doc.phone}${doc.email ? ` · ${doc.email}` : ""}`,
    doc.deliveryMethod === "pickup" ? "Pick up" : `Deliver to: ${doc.address}${doc.city ? `, ${doc.city}` : ""}`,
    doc.deliveryDate ? `Wanted on: ${doc.deliveryDate}` : "",
    "",
    ...(doc.items ?? []).map((i) => `• ${i.quantity} × ${i.name}${i.size ? ` (${i.size})` : ""}: ${vnd(i.lineTotal ?? 0)}`),
    "",
    `Delivery: ${vnd(doc.shipping ?? 0)}`,
    `Total: ${vnd(doc.total ?? 0)} · ${methodLabel(doc.paymentMethod)}${doc.lang === "en" ? " · ordered in English" : ""}`,
    doc.gift ? `Gift note: ${doc.giftMessage || "(gift wrap, no note)"}` : "",
    doc.note ? `Note: ${doc.note}` : "",
  ].filter((l, i, all) => l !== "" || all[i - 1] !== "");
  try {
    await sendTelegramMessage(lines.join("\n"));
  } catch (err) {
    req.payload.logger.error({ err }, "Could not send the Bonne Saison order to Telegram");
  }
  return doc;
};

/* ── What the buyer may see of their order ───────────────────────────────── */

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");

const sameToken = (a: string, b: string | null | undefined) => {
  if (!a || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

async function findOrder(req: PayloadRequest, code: string): Promise<RecolteOrder | null> {
  if (!/^(BS|RS)-[A-Z0-9]{6}$/.test(code)) return null;
  const { docs } = await req.payload.find({ collection: "recolte-orders", where: { code: { equals: code } }, limit: 1, depth: 0, overrideAccess: true, req });
  return (docs[0] as RecolteOrder) ?? null;
}

/** The order, if the token (or the phone number) given matches it */
async function orderFor(req: PayloadRequest, input: { code?: unknown; token?: unknown; phone?: unknown }) {
  const order = await findOrder(req, String(input.code ?? "").trim().toUpperCase().slice(0, 12));
  if (!order) return null;
  const byToken = sameToken(String(input.token ?? "").slice(0, 64), order.payToken);
  const phone = digits(input.phone);
  const byPhone = phone.length >= 8 && phone.slice(-9) === digits(order.phone).slice(-9);
  return byToken || byPhone ? { order, owner: byToken } : null;
}

const canPay = (o: RecolteOrder) => o.status !== "cancelled" && o.paymentStatus !== "paid" && o.paymentMethod !== "cod";

/** The order as the buyer sees it: no address, no team note, no token */
function publicView(o: RecolteOrder, site: PaymentSettings, owner: boolean) {
  return {
    code: o.code,
    createdAt: o.createdAt,
    status: o.status,
    paymentStatus: o.paymentStatus ?? (o.paid ? "paid" : "unpaid"),
    paymentMethod: o.paymentMethod,
    deliveryMethod: o.deliveryMethod,
    firstName: String(o.customerName ?? "").trim().split(/\s+/).slice(-1)[0] ?? "",
    gift: Boolean(o.gift),
    items: (o.items ?? []).map((i) => ({ name: i.name, nameEn: i.nameEn ?? null, size: i.size ?? null, quantity: i.quantity, lineTotal: i.lineTotal })),
    subtotal: o.subtotal,
    shipping: o.shipping,
    total: o.total,
    simulated: sandboxOn(site),
    // only the buyer holding the token may pay or change how to pay
    ...(owner
      ? {
          canPay: canPay(o),
          next: canPay(o) ? nextStep(o.paymentMethod as PaymentMethod, site) : "none",
          methods: canPay(o) ? availableMethods(site) : [],
          lastPayment: (o.payments ?? []).slice(-1)[0]?.result ?? null,
        }
      : {}),
  };
}

const siteOf = async (req: PayloadRequest) =>
  (await req.payload.findGlobal({ slug: "recolte-site", depth: 0, overrideAccess: true, req })) as unknown as PaymentSettings;

/** Writes a payment attempt on the order (from the practice page now, from a gateway's callback later) */
export async function recordPayment(
  req: PayloadRequest,
  order: RecolteOrder,
  attempt: { result: "paid" | "failed" | "cancelled"; method: PaymentMethod; reference?: string; simulated: boolean },
) {
  const paid = attempt.result === "paid";
  const updated = (await req.payload.update({
    collection: "recolte-orders",
    id: order.id,
    data: {
      paymentStatus: paid ? "paid" : "failed",
      paid,
      payments: [
        ...(order.payments ?? []),
        { at: new Date().toISOString(), method: attempt.method, result: attempt.result, amount: order.total, reference: attempt.reference, simulated: attempt.simulated },
      ],
    },
    overrideAccess: true,
    depth: 0,
    req,
  })) as RecolteOrder;
  if (paid) {
    try {
      await sendTelegramMessage(
        `💳 Bonne Saison: ${order.code} paid ${vnd(order.total ?? 0)} by ${methodLabel(attempt.method)}${attempt.simulated ? " (SIMULATED, no money moved)" : ""}`,
      );
    } catch (err) {
      req.payload.logger.error({ err }, "Could not send the Bonne Saison payment to Telegram");
    }
  }
  return updated;
}

/** GET /api/recolte-orders/lookup?code=BS-…&token=… (or &phone=…) */
const lookupEndpoint: Endpoint = {
  path: "/lookup",
  method: "get",
  handler: async (req) => {
    const q = req.searchParams;
    const found = await orderFor(req, { code: q.get("code"), token: q.get("token"), phone: q.get("phone") });
    if (!found) return json({ error: "not-found" }, 404);
    return json(publicView(found.order, await siteOf(req), found.owner));
  },
};

/** POST /api/recolte-orders/pay {code, token, method?, result?}
 *  - method: change how to pay an unpaid order (e.g. back to cash on delivery after a failed payment)
 *  - result: the outcome chosen on the practice payment page; only while Simulated payments is on */
const payEndpoint: Endpoint = {
  path: "/pay",
  method: "post",
  handler: async (req) => {
    await addDataAndFileToRequest(req);
    const body = (req.data ?? {}) as Record<string, unknown>;
    const found = await orderFor(req, { code: body.code, token: body.token });
    if (!found?.owner) return json({ error: "not-found" }, 404);
    const site = await siteOf(req);
    let order = found.order;
    if (!canPay(order)) return json({ error: "not-payable", order: publicView(order, site, true) }, 409);

    if (body.method !== undefined) {
      const method = body.method;
      if (!isMethod(method) || !availableMethods(site).includes(method)) return json({ error: "method" }, 400);
      order = (await req.payload.update({
        collection: "recolte-orders",
        id: order.id,
        data: { paymentMethod: method, paymentStatus: method === "cod" ? "unpaid" : "pending" },
        overrideAccess: true,
        depth: 0,
        req,
      })) as RecolteOrder;
    }

    if (body.result !== undefined) {
      const result = body.result;
      if (result !== "paid" && result !== "failed" && result !== "cancelled") return json({ error: "result" }, 400);
      const method = order.paymentMethod as PaymentMethod;
      if (!sandboxOn(site) || !(isOnline(method) || method === "bank")) return json({ error: "not-simulated" }, 403);
      order = await recordPayment(req, order, { result, method, reference: `SIM-${Date.now().toString(36).toUpperCase()}`, simulated: true });
    }
    return json(publicView(order, site, true));
  },
};

export const RecolteOrders: CollectionConfig = {
  slug: "recolte-orders",
  labels: { singular: "Order", plural: "Orders" },
  defaultSort: "-createdAt",
  access: {
    create: () => true, // the public only while the shop is open: refuseWhileClosed
    read: recolteCan("read"),
    update: recolteCan("update"),
    delete: recolteCan("delete"),
  },
  admin: {
    group: RECOLTE_GROUP,
    useAsTitle: "code",
    defaultColumns: ["code", "customerName", "phone", "total", "status", "paymentMethod", "paymentStatus", "createdAt"],
    hidden: hideRecolte,
    description: "Orders from the Bonne Saison site. Each new one also goes to Telegram.",
  },
  hooks: { beforeValidate: [refuseWhileClosed], beforeChange: [priceOrder, syncPaid], afterChange: [notify] },
  endpoints: [lookupEndpoint, payEndpoint],
  fields: [
    { name: "code", type: "text", label: "Order no.", unique: true, index: true, admin: { readOnly: true, position: "sidebar" } },
    {
      name: "status",
      type: "select",
      defaultValue: "new",
      index: true,
      options: [
        { label: "New", value: "new" },
        { label: "Confirmed", value: "confirmed" },
        { label: "Shipping", value: "shipping" },
        { label: "Done", value: "done" },
        { label: "Cancelled", value: "cancelled" },
      ],
      admin: { position: "sidebar" },
    },
    { name: "paid", type: "checkbox", defaultValue: false, admin: { position: "sidebar" } },
    {
      name: "paymentStatus",
      type: "select",
      defaultValue: "unpaid",
      index: true,
      options: [
        { label: "Unpaid (pays on delivery)", value: "unpaid" },
        { label: "Waiting for payment", value: "pending" },
        { label: "Paid", value: "paid" },
        { label: "Payment failed", value: "failed" },
        { label: "Refunded", value: "refunded" },
      ],
      admin: { position: "sidebar" },
    },
    {
      name: "lang",
      type: "select",
      label: "Ordered in",
      defaultValue: "vi",
      options: [
        { label: "Vietnamese", value: "vi" },
        { label: "English", value: "en" },
      ],
      admin: { position: "sidebar", readOnly: true },
    },
    { name: "payToken", type: "text", admin: { hidden: true }, access: { update: () => false } },
    { name: "staffNote", type: "textarea", label: "Team note", admin: { position: "sidebar", description: "Only the team sees this." } },
    {
      type: "row",
      fields: [
        { name: "customerName", type: "text", label: "Name", required: true, maxLength: 120, admin: { width: "34%" } },
        {
          name: "phone",
          type: "text",
          required: true,
          admin: { width: "33%" },
          validate: (v: unknown) => (/^\+?[0-9 .-]{8,20}$/.test(String(v ?? "").trim()) && digits(v).length >= 8 && digits(v).length <= 15) || "Please give a phone number.",
        },
        { name: "email", type: "email", admin: { width: "33%" } },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "deliveryMethod",
          type: "select",
          defaultValue: "delivery",
          options: [
            { label: "Delivery", value: "delivery" },
            { label: "Pick up", value: "pickup" },
          ],
          admin: { width: "34%" },
        },
        { name: "deliveryDate", type: "text", label: "Wanted on", maxLength: 60, admin: { width: "33%" } },
        {
          name: "paymentMethod",
          type: "select",
          defaultValue: "cod",
          options: PAYMENT_METHODS.map((m) => ({ label: m.label, value: m.value })),
          admin: { width: "33%" },
        },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "address", type: "text", maxLength: 300, admin: { width: "66%" } },
        { name: "city", type: "text", label: "City / province", maxLength: 80, admin: { width: "34%" } },
      ],
    },
    {
      name: "items",
      type: "array",
      required: true,
      minRows: 1,
      maxRows: 30,
      fields: [
        {
          type: "row",
          fields: [
            { name: "product", type: "relationship", relationTo: "recolte-products", required: true, admin: { width: "40%" } },
            { name: "quantity", type: "number", required: true, min: 1, max: MAX_QTY, admin: { width: "15%" } },
            { name: "unitPrice", type: "number", label: "Price", admin: { width: "20%", readOnly: true } },
            { name: "lineTotal", type: "number", label: "Line total", admin: { width: "25%", readOnly: true } },
          ],
        },
        { name: "name", type: "text", admin: { readOnly: true, description: "The product's name when ordered." } },
        { name: "nameEn", type: "text", admin: { readOnly: true, hidden: true } },
        { name: "size", type: "text", admin: { readOnly: true, hidden: true } },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "subtotal", type: "number", admin: { width: "33%", readOnly: true } },
        { name: "shipping", type: "number", label: "Delivery", admin: { width: "33%", readOnly: true } },
        { name: "total", type: "number", admin: { width: "34%", readOnly: true } },
      ],
    },
    { name: "gift", type: "checkbox", label: "It's a gift (wrap it, no prices inside)", defaultValue: false },
    { name: "giftMessage", type: "textarea", label: "Card message", maxLength: 300, admin: { rows: 2, condition: (_, s) => Boolean(s?.gift) } },
    { name: "note", type: "textarea", label: "Buyer's note", maxLength: 500, admin: { rows: 2 } },
    {
      name: "payments",
      type: "array",
      label: "Payment attempts",
      admin: { readOnly: true, description: "Each online payment tried for this order. Simulated: from the practice page, no money moved." },
      fields: [
        {
          type: "row",
          fields: [
            { name: "at", type: "date", admin: { width: "25%", date: { pickerAppearance: "dayAndTime" } } },
            { name: "method", type: "select", options: PAYMENT_METHODS.map((m) => ({ label: m.label, value: m.value })), admin: { width: "20%" } },
            {
              name: "result",
              type: "select",
              options: [
                { label: "Paid", value: "paid" },
                { label: "Failed", value: "failed" },
                { label: "Cancelled", value: "cancelled" },
              ],
              admin: { width: "15%" },
            },
            { name: "amount", type: "number", admin: { width: "15%" } },
            { name: "reference", type: "text", admin: { width: "15%" } },
            { name: "simulated", type: "checkbox", admin: { width: "10%" } },
          ],
        },
      ],
    },
  ],
};
