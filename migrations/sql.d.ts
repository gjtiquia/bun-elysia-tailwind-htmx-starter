// Bun text imports, e.g. import ddl from "./01-expand.sql" with { type: "text" }.
declare module "*.sql" {
    const sql: string;
    export default sql;
}
