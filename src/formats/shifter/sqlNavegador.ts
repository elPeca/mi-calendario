import initSqlJs, { type SqlJsStatic } from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'

/** Carga sql.js (SQLite) en el navegador, una sola vez. El archivo .wasm va dentro de la app: funciona sin conexión. */
let promesa: Promise<SqlJsStatic> | null = null
export function cargarSql(): Promise<SqlJsStatic> {
  promesa ??= initSqlJs({ locateFile: () => wasmUrl })
  return promesa
}
