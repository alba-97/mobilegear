export interface MigrateOptions {
  /** Path to the source SQLite database. Defaults to `data/mobilegear.db`. */
  sqlitePath?: string;
  /** MongoDB connection string; defaults to `MONGODB_URI`. */
  uri?: string;
  /** Target database name; defaults to `MONGODB_DB` or `mobilegear`. */
  dbName?: string;
  /** Clear the target collections (including counters) before importing. */
  wipe?: boolean;
}

export interface MigrateCollectionSummary {
  read: number;
  imported: number;
  mongo: number;
}

export type MigrateSummary = Record<string, MigrateCollectionSummary>;

export function migrateSqliteToMongo(options: MigrateOptions): Promise<MigrateSummary>;
