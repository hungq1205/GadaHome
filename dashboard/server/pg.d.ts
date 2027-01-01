/** The backend's listing code, which the website's files are made with, names types of `pg`. The dashboard has no database. */
declare module "pg" {
  namespace pg { type Pool = any; type ClientBase = any; }
  const pg: unknown;
  export default pg;
}
