import { and, eq, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import type { Database } from "./index";

export type TenantOwnedTable = PgTable & {
  organizationId: PgColumn;
};

/**
 * Builds a SQL condition that always enforces `organizationId = tenantId`.
 */
export function withTenantFilter<T extends TenantOwnedTable>(
  table: T,
  organizationId: string,
  extraWhere?: SQL
): SQL {
  if (!organizationId) {
    throw new Error("Tenant-scoped query requires a non-empty organizationId");
  }

  const tenantEq = eq(table.organizationId, organizationId);
  return extraWhere ? (and(tenantEq, extraWhere) ?? tenantEq) : tenantEq;
}

/**
 * Returns a tenant-scoped database wrapper where every read and write
 * automatically enforces `organizationId` filtering.
 */
export function createTenantDb(db: Database, organizationId: string) {
  if (!organizationId) {
    throw new Error("createTenantDb requires a server-verified organizationId");
  }

  return {
    organizationId,

    /**
     * Selects rows from a tenant-owned table scoped to `organizationId`.
     */
    async findMany<T extends TenantOwnedTable>(table: T, extraWhere?: SQL) {
      return db
        .select()
        .from(table as PgTable)
        .where(withTenantFilter(table, organizationId, extraWhere));
    },

    /**
     * Selects the first matching row scoped to `organizationId`.
     */
    async findFirst<T extends TenantOwnedTable>(table: T, extraWhere?: SQL) {
      const rows = await db
        .select()
        .from(table as PgTable)
        .where(withTenantFilter(table, organizationId, extraWhere))
        .limit(1);
      return rows[0] ?? null;
    },

    /**
     * Inserts a row into a tenant-owned table, forcing `organizationId`.
     */
    async insert<T extends TenantOwnedTable>(
      table: T,
      values: Omit<T["$inferInsert"], "organizationId">
    ) {
      const row = {
        ...values,
        organizationId,
      } as T["$inferInsert"];

      return db.insert(table).values(row).returning();
    },

    /**
     * Updates rows in a tenant-owned table, always scoped by `organizationId`.
     */
    async update<T extends TenantOwnedTable>(
      table: T,
      values: Partial<Omit<T["$inferInsert"], "organizationId">>,
      extraWhere?: SQL
    ) {
      return db
        .update(table)
        .set(values as Partial<T["$inferInsert"]>)
        .where(withTenantFilter(table, organizationId, extraWhere))
        .returning();
    },

    /**
     * Deletes rows from a tenant-owned table, always scoped by `organizationId`.
     */
    async delete<T extends TenantOwnedTable>(table: T, extraWhere?: SQL) {
      return db
        .delete(table)
        .where(withTenantFilter(table, organizationId, extraWhere))
        .returning();
    },
  };
}
