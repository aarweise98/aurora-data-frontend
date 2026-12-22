// Unterstützte Datenbanken und die Felder ihrer Verbindung. Die Prüfung liegt im Java-Backend (DatabaseType).
const host = placeholder => ({ key: 'host', label: 'Host', placeholder })
const port = value => ({ key: 'port', label: 'Port', placeholder: value, optional: true, short: true })
const database = (label = 'Datenbank', placeholder) => ({ key: 'database', label, placeholder })
const user = (label = 'Benutzer', placeholder) => ({ key: 'user', label, placeholder })
const secret = (label = 'Passwort', hint) => ({ key: 'secret', label, hint, secret: true })

export const DATABASES = {
  postgresql: {
    label: 'PostgreSQL', logo: 'PostgreSQL',
    fields: [host('db.beispiel.de'), port('5432'), database(), user(), secret(),
      { key: 'ssl', label: 'Verschlüsselung', options: [['prefer', 'Wenn möglich'], ['require', 'Immer'], ['verify-full', 'Immer, mit Zertifikatsprüfung']] }],
  },
  azuresql: {
    label: 'Azure SQL', logo: 'Azure SQL',
    fields: [host('server.database.windows.net'), database(),
      { key: 'login', label: 'Anmeldung', options: [['sql', 'Benutzer und Passwort'], ['principal', 'Service Principal (Entra ID)']] },
      user('Benutzer oder Client-ID'), secret('Passwort oder Client Secret')],
  },
  sqlserver: {
    label: 'Microsoft SQL Server', logo: 'SQL Server',
    fields: [host('sql.beispiel.de'), port('1433'), database(), user(), secret(),
      { key: 'trustCertificate', label: 'Zertifikat', options: [['false', 'Prüfen'], ['true', 'Selbst signiertes erlauben']] }],
  },
  oracle: {
    label: 'Oracle', logo: 'Oracle',
    fields: [host('oracle.beispiel.de'), port('1521'), database('Service-Name', 'ORCLPDB1'), user(), secret()],
  },
  databricks: {
    label: 'Databricks', logo: 'Databricks',
    fields: [host('adb-1234567890123456.7.azuredatabricks.net'),
      { key: 'httpPath', label: 'HTTP-Pfad', placeholder: '/sql/1.0/warehouses/abc123', hint: 'Steht im SQL Warehouse unter „Connection details“.' },
      database('Catalog', 'main'), secret('Access Token')],
  },
  fabric: {
    label: 'Microsoft Fabric', logo: 'Microsoft Fabric',
    fields: [{ ...host('abc123.datawarehouse.fabric.microsoft.com'), label: 'SQL-Endpunkt', hint: 'Steht im Warehouse oder Lakehouse unter „SQL connection string“.' },
      database('Warehouse oder Lakehouse'), user('Client-ID'), secret('Client Secret', 'Fabric braucht einen Service Principal mit Zugriff auf den Workspace.')],
  },
  snowflake: {
    label: 'Snowflake', logo: 'Snowflake',
    fields: [{ ...host('meineorg-meinaccount'), label: 'Account' }, { key: 'warehouse', label: 'Warehouse', placeholder: 'COMPUTE_WH' },
      database(), { key: 'role', label: 'Rolle', optional: true }, user(), secret('Passwort oder Access Token', 'Ist für dich MFA Pflicht, lege in Snowflake einen Programmatic Access Token an.')],
  },
}

export const LOADABLE = /\.(csv|tsv|txt|xlsx|parquet|json|jsonl|ndjson)$/i
export const isText = name => /\.(csv|tsv|txt)$/i.test(name)

/** Vorschlag für den Tabellennamen: klein, ohne Sonderzeichen. */
export const tableName = name => name.replace(/\.\w{1,8}$/, '').toLowerCase()
  .replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss')
  .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 't_$1') || 'tabelle'
