export interface StoredOrder {
  orderNumber: string
  orderId?: string
  phone: string
  name?: string
  email?: string | null
  total?: number
  createdAt?: string
  status?: string
}

export function saveOrderToStorage(order: StoredOrder): void {
  if (typeof window === 'undefined') return

  try {
    const payload = JSON.stringify(order)

    // 1. Keyed by order number
    if (order.orderNumber) {
      window.localStorage.setItem(`jpsco-order-${order.orderNumber}`, payload)
      window.sessionStorage.setItem(`jpsco-order-${order.orderNumber}`, payload)
    }

    // 2. Keyed by order id (UUID) if present
    if (order.orderId) {
      window.localStorage.setItem(`jpsco-order-${order.orderId}`, payload)
      window.sessionStorage.setItem(`jpsco-order-${order.orderId}`, payload)
    }

    // 3. Last order phone & number
    if (order.phone) {
      window.localStorage.setItem('jpsco-last-order-phone', order.phone)
      window.sessionStorage.setItem('jpsco-last-order-phone', order.phone)
    }
    if (order.orderNumber) {
      window.localStorage.setItem('jpsco-last-order-number', order.orderNumber)
      window.sessionStorage.setItem('jpsco-last-order-number', order.orderNumber)
    }

    // 4. Update recent orders list in localStorage (up to 10 latest)
    const existingRaw = window.localStorage.getItem('jpsco-recent-orders')
    let recent: StoredOrder[] = []
    if (existingRaw) {
      try {
        recent = JSON.parse(existingRaw)
      } catch {
        recent = []
      }
    }
    const filtered = recent.filter(
      (item) => item.orderNumber !== order.orderNumber && (!order.orderId || item.orderId !== order.orderId)
    )
    const updated = [
      {
        ...order,
        createdAt: order.createdAt || new Date().toISOString(),
      },
      ...filtered,
    ].slice(0, 10)

    window.localStorage.setItem('jpsco-recent-orders', JSON.stringify(updated))
  } catch (err) {
    console.error('Failed to save order to storage:', err)
  }
}

export function getOrderFromStorage(identifier: string): StoredOrder | null {
  if (typeof window === 'undefined' || !identifier) return null

  try {
    // 1. Direct key in sessionStorage
    const session = window.sessionStorage.getItem(`jpsco-order-${identifier}`)
    if (session) return JSON.parse(session)

    // 2. Direct key in localStorage
    const local = window.localStorage.getItem(`jpsco-order-${identifier}`)
    if (local) return JSON.parse(local)

    // 3. Search in recent orders list
    const recentRaw = window.localStorage.getItem('jpsco-recent-orders')
    if (recentRaw) {
      const recent: StoredOrder[] = JSON.parse(recentRaw)
      const found = recent.find(
        (o) => o.orderNumber === identifier || o.orderId === identifier
      )
      if (found) return found
    }
  } catch {
    return null
  }

  return null
}

export function getLastPhoneFromStorage(): string {
  if (typeof window === 'undefined') return ''
  try {
    return (
      window.sessionStorage.getItem('jpsco-last-order-phone') ||
      window.localStorage.getItem('jpsco-last-order-phone') ||
      ''
    )
  } catch {
    return ''
  }
}

export function getRecentOrdersFromStorage(): StoredOrder[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem('jpsco-recent-orders')
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}
