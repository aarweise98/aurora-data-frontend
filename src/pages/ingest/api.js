import { call } from '../../lib/backend'

export const loadConnections = () => call('ingest/connections')
export const saveConnection = ({ id, ...rest }) => (id ? call(`ingest/connections/${id}`, 'PUT', rest) : call('ingest/connections', 'POST', rest))
export const deleteConnection = id => call(`ingest/connections/${id}`, 'DELETE')
export const testConnection = connection => call('ingest/connections/test', 'POST', connection)
export const loadSourceTables = id => call(`ingest/connections/${id}/tables`)
export const loadSheets = fileId => call(`ingest/files/${fileId}/sheets`)
export const previewSource = source => call('ingest/preview', 'POST', source)
export const startLoad = (source, target) => call('ingest/loads', 'POST', { source, target })
export const listLoads = () => call('ingest/loads')
export const cancelLoad = id => call(`ingest/loads/${id}`, 'DELETE')
