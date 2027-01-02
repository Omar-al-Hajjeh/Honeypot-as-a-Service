import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma-client/client';
import { positiveIntegerSetting } from '../flood-protection/config';

@Injectable()
export class IngestRateLimiter {
  private readonly limit = positiveIntegerSetting('INGEST_RATE_LIMIT', 120);
  private readonly windowSeconds = positiveIntegerSetting('INGEST_RATE_WINDOW_SECONDS', 60);

  async consume(tx: Prisma.TransactionClient, keyId: string): Promise<void> {
    // The conflict update locks the key's bucket across application instances.
    const accepted = await tx.$queryRaw<Array<{ key_id: string }>>`
      INSERT INTO ingest_rate_buckets (key_id, window_started_at, request_count)
      VALUES (${keyId}::uuid, statement_timestamp(), 1)
      ON CONFLICT (key_id) DO UPDATE SET
        window_started_at = CASE
          WHEN ingest_rate_buckets.window_started_at <= statement_timestamp() - (${this.windowSeconds}::double precision * interval '1 second')
          THEN statement_timestamp() ELSE ingest_rate_buckets.window_started_at END,
        request_count = CASE
          WHEN ingest_rate_buckets.window_started_at <= statement_timestamp() - (${this.windowSeconds}::double precision * interval '1 second')
          THEN 1 ELSE ingest_rate_buckets.request_count + 1 END
      WHERE ingest_rate_buckets.window_started_at <= statement_timestamp() - (${this.windowSeconds}::double precision * interval '1 second')
        OR ingest_rate_buckets.request_count < ${this.limit}
      RETURNING key_id
    `;
    if (!accepted.length) {
      throw new HttpException('Ingest rate limit exceeded', HttpStatus.TOO_MANY_REQUESTS);
    }
  }
}
