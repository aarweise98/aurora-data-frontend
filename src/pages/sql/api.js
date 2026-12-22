import { call } from '../../lib/backend'

export const runQuery = (id, sql) => call('sql/query', 'POST', { id, sql })
export const cancelQuery = id => call(`sql/query/${id}`, 'DELETE')
export const loadCatalogs = () => call('sql/catalogs')
export const loadHistory = () => call('sql/history')
export const loadInfo = () => call('sql/info')
