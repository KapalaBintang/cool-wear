export type ShippingQuote = { courier: string; service: string; cost: number; eta: string }
export type PaymentResult = { paymentId: string; status: "pending"; amount: number; checkoutUrl: string }
export type Order = { orderId: string; status: "pending" | "paid" | "processing" | "shipped" | "completed"; total: number; trackingNumber?: string }
export type DestinationResult = { id: string; label: string }

const destinations: DestinationResult[] = [
  { id: 'dki-jakarta-selong', label: 'Selong, Kebayoran Baru, Kota Jakarta Selatan, DKI Jakarta' },
  { id: 'dki-jakarta-tebet-timur', label: 'Tebet Timur, Tebet, Kota Jakarta Selatan, DKI Jakarta' },
  { id: 'dki-jakarta-cilandak-barat', label: 'Cilandak Barat, Cilandak, Kota Jakarta Selatan, DKI Jakarta' },
  { id: 'dki-jakarta-menteng', label: 'Menteng, Menteng, Kota Jakarta Pusat, DKI Jakarta' },
  { id: 'dki-jakarta-kebon-kacang', label: 'Kebon Kacang, Tanah Abang, Kota Jakarta Pusat, DKI Jakarta' },
  { id: 'dki-jakarta-gambir', label: 'Gambir, Gambir, Kota Jakarta Pusat, DKI Jakarta' },
  { id: 'jawa-barat-lebakgede', label: 'Lebakgede, Coblong, Kota Bandung, Jawa Barat' },
  { id: 'jawa-barat-sukagalih', label: 'Sukagalih, Sukajadi, Kota Bandung, Jawa Barat' },
  { id: 'jawa-barat-lengkong', label: 'Cikawao, Lengkong, Kota Bandung, Jawa Barat' },
  { id: 'jawa-barat-jakamulya', label: 'Jakamulya, Bekasi Selatan, Kota Bekasi, Jawa Barat' },
  { id: 'jawa-barat-rawalumbu', label: 'Bojong Rawalumbu, Rawalumbu, Kota Bekasi, Jawa Barat' },
  { id: 'jawa-barat-jatiasih', label: 'Jatiasih, Jatiasih, Kota Bekasi, Jawa Barat' },
  { id: 'jawa-timur-genteng', label: 'Ketabang, Genteng, Kota Surabaya, Jawa Timur' },
  { id: 'jawa-timur-wonokromo', label: 'Jagir, Wonokromo, Kota Surabaya, Jawa Timur' },
  { id: 'jawa-timur-gubeng', label: 'Airlangga, Gubeng, Kota Surabaya, Jawa Timur' },
  { id: 'jawa-timur-klojen', label: 'Klojen, Klojen, Kota Malang, Jawa Timur' },
  { id: 'jawa-timur-lowokwaru', label: 'Tulusrejo, Lowokwaru, Kota Malang, Jawa Timur' },
  { id: 'jawa-timur-blimbing', label: 'Blimbing, Blimbing, Kota Malang, Jawa Timur' },
  { id: 'yogyakarta-gondokusuman', label: 'Demangan, Gondokusuman, Kota Yogyakarta, DI Yogyakarta' },
  { id: 'yogyakarta-jetis', label: 'Cokrodiningratan, Jetis, Kota Yogyakarta, DI Yogyakarta' },
  { id: 'yogyakarta-umbulharjo', label: 'Warungboto, Umbulharjo, Kota Yogyakarta, DI Yogyakarta' },
  { id: 'sleman-depok', label: 'Caturtunggal, Depok, Kabupaten Sleman, DI Yogyakarta' },
  { id: 'sleman-gamping', label: 'Banyuraden, Gamping, Kabupaten Sleman, DI Yogyakarta' },
  { id: 'sleman-mlati', label: 'Tlogoadi, Mlati, Kabupaten Sleman, DI Yogyakarta' },
]

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms))

export async function searchDestination(query: string): Promise<DestinationResult[]> {
  await delay(180)
  const normalizedQuery = query.trim().toLocaleLowerCase('id-ID')
  if (normalizedQuery.length < 3) return []
  return destinations.filter(destination => destination.label.toLocaleLowerCase('id-ID').includes(normalizedQuery))
}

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
