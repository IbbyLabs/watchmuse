import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import type { SecretBox } from '@watchmuse/core';
import type { ProviderId } from '@watchmuse/core';
import type { Db } from '../db/client.js';
import {
  candidatePools,
  catalogs,
  connections,
  historyRows,
  nlCatalogCache,
  type Connection,
} from '../db/schema.js';

export interface TraktCreds {
  kind: 'trakt';
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}
export interface SimklCreds {
  kind: 'simkl';
  accessToken: string;
}
export interface PmdbCreds {
  kind: 'pmdb';
  apiKey: string;
}
export interface MdblistCreds {
  kind: 'mdblist';
  apiKey: string;
}
/** Letterboxd needs no secret: the diary feed is public, keyed by username. */
export interface LetterboxdCreds {
  kind: 'letterboxd';
  username: string;
}
/** Stremio issues one opaque session key through its link flow. */
export interface StremioCreds {
  kind: 'stremio';
  authKey: string;
}
export type Credentials =
  | StremioCreds
  | TraktCreds
  | SimklCreds
  | PmdbCreds
  | MdblistCreds
  | LetterboxdCreds;

/** Connection with no secret material — safe to return to the client. */
export interface PublicConnection {
  id: string;
  provider: ProviderId;
  label: string | null;
  status: string;
  createdAt: Date;
  lastValidatedAt: Date | null;
}

export function toPublic(c: Connection): PublicConnection {
  return {
    id: c.id,
    provider: c.provider as ProviderId,
    label: c.label,
    status: c.status,
    createdAt: c.createdAt,
    lastValidatedAt: c.lastValidatedAt,
  };
}

export class ConnectionStore {
  constructor(
    private readonly db: Db,
    private readonly box: SecretBox,
  ) {}

  async list(userId: string): Promise<PublicConnection[]> {
    const rows = await this.db.orm.select().from(connections).where(eq(connections.userId, userId));
    return rows.map(toPublic);
  }

  /** Create or replace the user's connection for a provider. */
  async upsert(
    userId: string,
    provider: ProviderId,
    label: string | null,
    creds: Credentials,
  ): Promise<PublicConnection> {
    const encrypted = this.box.encrypt(JSON.stringify(creds));
    const existing = await this.raw(userId, provider);
    if (existing) {
      await this.db.orm
        .update(connections)
        .set({
          credentials: encrypted,
          label,
          status: 'active',
          updatedAt: new Date(),
          lastValidatedAt: new Date(),
        })
        .where(eq(connections.id, existing.id));
      return toPublic({ ...existing, label, status: 'active', credentials: encrypted });
    }
    const id = randomUUID();
    const now = new Date();
    await this.db.orm.insert(connections).values({
      id,
      userId,
      provider,
      label,
      credentials: encrypted,
      status: 'active',
      lastValidatedAt: now,
    });
    return { id, provider, label, status: 'active', createdAt: now, lastValidatedAt: now };
  }

  private raw(userId: string, provider: ProviderId): Promise<Connection | undefined> {
    return this.db.orm
      .select()
      .from(connections)
      .where(and(eq(connections.userId, userId), eq(connections.provider, provider)))
      .limit(1)
      .then((r) => r[0]);
  }

  /** Load and decrypt a user's credentials for a provider. */
  async getCreds(
    userId: string,
    provider: ProviderId,
  ): Promise<{ id: string; creds: Credentials } | null> {
    const row = await this.raw(userId, provider);
    if (!row) return null;
    return { id: row.id, creds: JSON.parse(this.box.decrypt(row.credentials)) as Credentials };
  }

  async updateCreds(id: string, creds: Credentials): Promise<void> {
    await this.db.orm
      .update(connections)
      .set({ credentials: this.box.encrypt(JSON.stringify(creds)), updatedAt: new Date() })
      .where(eq(connections.id, id));
  }

  async setStatus(id: string, status: 'active' | 'reauth' | 'error'): Promise<void> {
    await this.db.orm
      .update(connections)
      .set({ status, updatedAt: new Date() })
      .where(eq(connections.id, id));
  }

  async remove(userId: string, id: string): Promise<boolean> {
    const [row] = await this.db.orm
      .select({ id: connections.id })
      .from(connections)
      .where(and(eq(connections.id, id), eq(connections.userId, userId)))
      .limit(1);
    if (!row) return false;
    await this.db.orm.delete(connections).where(eq(connections.id, id));
    await this.clearPicks(userId);
    return true;
  }

  /** Drops a user's cached picks so the next read rebuilds without the removed account. */
  private async clearPicks(userId: string): Promise<void> {
    await this.db.orm.delete(candidatePools).where(eq(candidatePools.userId, userId));
    await this.db.orm.delete(historyRows).where(eq(historyRows.userId, userId));
    const owned = this.db.orm
      .select({ id: catalogs.id })
      .from(catalogs)
      .where(eq(catalogs.userId, userId));
    await this.db.orm.delete(nlCatalogCache).where(inArray(nlCatalogCache.catalogId, owned));
  }
}
