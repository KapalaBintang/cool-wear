/**
 * Shipping Domain Types & Value Objects
 */

export interface ShippingOption {
  courier: string // e.g. 'jne', 'jnt', 'sicepat'
  courierName: string // e.g. 'JNE', 'J&T Express', 'SiCepat'
  service: string // e.g. 'REG', 'OKE'
  description: string
  cost: number // Integer Rupiah
  etd: string // e.g. '2-3 hari'
}

export interface Destination {
  id: number
  label: string
  province: string
  city: string
  district: string
  subdistrict: string
  zipCode: string
}

/**
 * Weight Value Object.
 * Enforces integer grams and a floor minimum of 100 grams.
 * Immutable.
 */
export class Weight {
  readonly grams: number

  private constructor(grams: number) {
    if (!Number.isFinite(grams) || grams < 0) {
      throw new Error(`Invalid weight: ${grams}. Must be a non-negative number.`)
    }
    // Floor is minimum 100 grams (per business rules)
    this.grams = Math.max(100, Math.round(grams))
  }

  static fromGrams(grams: number): Weight {
    return new Weight(grams)
  }

  add(other: Weight | number): Weight {
    const additional = typeof other === 'number' ? other : other.grams
    return new Weight(this.grams + additional)
  }

  toKilograms(): number {
    return Math.max(1, Math.ceil(this.grams / 1000))
  }
}
