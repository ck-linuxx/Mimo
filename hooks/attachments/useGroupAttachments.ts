import { useState } from 'react';
import { db } from 'db/client';
import { and, eq, inArray } from 'drizzle-orm';
import { attachments, transactions } from 'db/schema';
import type { Attachment } from 'types';



/**
 * Fetches all attachments (isReceipt=false) for all transactions in a group.
 * Receipts (isReceipt=true) remain individual — use useAttachments() for those.
 */
export function useGroupAttachments(transactionGroupId?: string | null) {
  const [loading] = useState(false);
  const [error] = useState<string | null>(null);

  if (!transactionGroupId) {
    return { data: [] as Attachment[], loading: false, error: null, refetch: () => {} };
  }

  const txIds = db
    .select({ id: transactions.id })
    .from(transactions)
    .where(eq(transactions.transactionGroupId, transactionGroupId));

  const rows = db
    .select()
    .from(attachments)
    .where(
      and(
        inArray(attachments.transactionId, txIds),
        eq(attachments.isReceipt, false),
      ),
    )
    .all();

  return { data: rows as Attachment[], loading, error, refetch: () => {} };
}
