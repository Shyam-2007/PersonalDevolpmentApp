import type { Database, Enums, Tables, TablesInsert, TablesUpdate } from "./types";

type TableName = keyof Database["public"]["Tables"];
/** `Row<"books">` is one row of the books table. */
export type Row<T extends TableName> = Tables<T>;
export type NewRow<T extends TableName> = TablesInsert<T>;
export type RowChange<T extends TableName> = TablesUpdate<T>;
export type { Enums };
