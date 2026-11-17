import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '@/shared/infra/supabase/types'
import type { WebhookEventRecord, WebhookEventRepository } from '../application/ports'

type WebhookEventRow = Database['public']['Tables']['webhook_events']['Row']

function toRecord(row: WebhookEventRow): WebhookEventRecord {
  return {
    id: row.id,
    provider: row.provider,
    eventId: row.event_id,
    payload: row.payload,
    receivedAt: row.received_at,
    processedAt: row.processed_at,
    error: row.error,
  }
}

export class SupabaseWebhookEventRepository implements WebhookEventRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  private async findByEventId(eventId: string): Promise<WebhookEventRecord | null> {
    const { data, error } = await this.supabase
      .from('webhook_events')
      .select('*')
      .eq('event_id', eventId)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to find webhook event ${eventId}: ${error.message}`)
    }

    return data ? toRecord(data as WebhookEventRow) : null
  }

  async recordEvent(
    eventId: string,
    provider: string,
    payload: unknown,
  ): Promise<{ isDuplicate: boolean; event: WebhookEventRecord }> {
    const { data, error } = await this.supabase
      .from('webhook_events')
      .insert({
        event_id: eventId,
        provider,
        payload: (payload ?? {}) as Json,
        received_at: new Date().toISOString(),
      })
      .select('*')
      .maybeSingle()

    if (error) {
      // Check for unique violation (Postgres code 23505)
      const isUniqueViolation =
        error.code === '23505' ||
        error.message.includes('unique') ||
        error.message.includes('duplicate')

      if (isUniqueViolation) {
        const existing = await this.findByEventId(eventId)
        if (existing) {
          return { isDuplicate: true, event: existing }
        }
      }

      throw new Error(`Failed to record webhook event: ${error.message}`)
    }

    if (!data) {
      const existing = await this.findByEventId(eventId)
      if (existing) {
        return { isDuplicate: true, event: existing }
      }
      throw new Error('Failed to record webhook event: no data returned')
    }

    return { isDuplicate: false, event: toRecord(data as WebhookEventRow) }
  }

  async markProcessed(eventId: string): Promise<void> {
    const { error } = await this.supabase
      .from('webhook_events')
      .update({
        processed_at: new Date().toISOString(),
        error: null,
      })
      .eq('event_id', eventId)

    if (error) {
      throw new Error(`Failed to mark webhook event processed for ${eventId}: ${error.message}`)
    }
  }

  async markError(eventId: string, errorMessage: string): Promise<void> {
    const { error } = await this.supabase
      .from('webhook_events')
      .update({
        error: errorMessage,
      })
      .eq('event_id', eventId)

    if (error) {
      throw new Error(`Failed to mark webhook event error for ${eventId}: ${error.message}`)
    }
  }
}
