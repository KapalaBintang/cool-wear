import type {
  WebhookEventRecord,
  WebhookEventRepository,
} from '@/modules/payments/application/ports'

export class InMemoryWebhookEventRepository implements WebhookEventRepository {
  events: WebhookEventRecord[] = []

  async recordEvent(
    eventId: string,
    provider: string,
    payload: unknown,
  ): Promise<{ isDuplicate: boolean; event: WebhookEventRecord }> {
    const existing = this.events.find((e) => e.eventId === eventId)
    if (existing) {
      return { isDuplicate: true, event: existing }
    }

    const event: WebhookEventRecord = {
      id: this.events.length + 1,
      eventId,
      provider,
      payload,
      receivedAt: new Date().toISOString(),
      processedAt: null,
      error: null,
    }

    this.events.push(event)
    return { isDuplicate: false, event }
  }

  async markProcessed(eventId: string): Promise<void> {
    const found = this.events.find((e) => e.eventId === eventId)
    if (found) {
      found.processedAt = new Date().toISOString()
    }
  }

  async markError(eventId: string, error: string): Promise<void> {
    const found = this.events.find((e) => e.eventId === eventId)
    if (found) {
      found.error = error
    }
  }
}
