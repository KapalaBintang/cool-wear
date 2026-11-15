export type ShippingQuote = { courier: string; service: string; cost: number; eta: string }
export type PaymentResult = { paymentId: string; status: "pending"; amount: number; checkoutUrl: string }
export type Order = { orderId: string; status: "pending" | "paid" | "processing" | "shipped" | "completed"; total: number; trackingNumber?: string }

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms))

export async function getShippingCost(destination: string, weightGrams = 500): Promise<ShippingQuote[]> {
  await delay()
  // TODO: Replace this placeholder with a RajaOngkir API integration.
  return [
    { courier: "JNE", service: "REG", cost: destination.toLowerCase().includes("jakarta") ? 12000 : 18000, eta: "2–4 hari" },
    { courier: "SiCepat", service: "REG", cost: weightGrams > 1000 ? 22000 : 16000, eta: "1–3 hari" },
  ]
}

export async function createPayment(amount: number): Promise<PaymentResult> {
  await delay()
  return { paymentId: `JPS-${Date.now()}`, status: "pending", amount, checkoutUrl: "https://example.com/pembayaran" }
}

export async function getOrder(orderId: string): Promise<Order> {
  await delay()
  return { orderId, status: "processing", total: 129000 }
}
