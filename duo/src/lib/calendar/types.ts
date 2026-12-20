// Provider-agnostic calendar sync contracts. Google is implemented today;
// Apple (CalDAV), Outlook (Microsoft Graph) and Yahoo (CalDAV) slot in by
// implementing `CalendarAdapter` and registering it in ./registry.ts.
import type { CalendarAccount, CalendarProvider } from "@prisma/client";

export type NormalizedEvent = {
  externalId: string;
  title: string;
  notes?: string | null;
  location?: string | null;
  start: Date;
  end: Date;
  allDay: boolean;
};

export type SyncResult = {
  upserts: NormalizedEvent[];
  deletes: string[]; // externalIds
  nextSyncToken?: string | null;
  /** true when the provider invalidated the sync token and we re-listed everything */
  full: boolean;
};

export type TokenSet = { accessToken: string; refreshToken?: string | null; expiresAt: Date; email?: string | null };

export interface CalendarAdapter {
  provider: CalendarProvider;
  /** OAuth consent URL. `state` is an opaque CSRF token we verify on callback. */
  authUrl(state: string): string;
  exchangeCode(code: string): Promise<TokenSet>;
  /** Pull changes since `account.syncToken` (or a full window when null). */
  pull(account: CalendarAccount): Promise<SyncResult>;
  /** Optional: register a push webhook. */
  watch?(account: CalendarAccount): Promise<{ channelId: string; resourceId: string; token: string; expiresAt: Date } | null>;
  stopWatch?(account: CalendarAccount): Promise<void>;
  revoke?(account: CalendarAccount): Promise<void>;
}
