import { useState, useRef, useMemo, useEffect } from 'react'

// ── Colors ────────────────────────────────────────────────────────────────────
const TYPE_COLORS = {
  source:     '#0EA5E9',
  transform:  '#8B5CF6',
  storage:    '#10B981',
  sink:       '#F97316',
  'and-gate': '#F59E0B',
  'or-gate':  '#3B82F6',
}

// ── Icons: existing ───────────────────────────────────────────────────────────
function PostgreSQLIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="12" fill="#336791" />
      <ellipse cx="20" cy="9" rx="3.2" ry="5" fill="#4a8fc0" transform="rotate(18 20 9)" />
      <circle cx="13.5" cy="14" r="6.5" fill="#4a8fc0" />
      <circle cx="11.5" cy="12" r="1.3" fill="#1e4f72" />
      <path d="M11 17 Q7.5 22 9.5 26" stroke="#4a8fc0" fill="none" strokeWidth="2.4" strokeLinecap="round" />
      <text x="15" y="20" textAnchor="middle" fill="white" fontSize="6.5" fontWeight="800" fontFamily="Georgia,serif">Pg</text>
    </svg>
  )
}

function MySQLIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="12" fill="#00618A" />
      <path d="M8 18 Q10 10 16 10 Q22 10 22 16 Q22 20 18 20 Q14 20 14 18" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M8 18 Q6 16 6 14" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" />
      <circle cx="19" cy="13" r="1" fill="white" />
      <text x="14" y="26" textAnchor="middle" fill="white" fontSize="5" fontWeight="800" fontFamily="Arial,sans-serif">MySQL</text>
    </svg>
  )
}

function KafkaIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <polygon points="14,2 25,8.5 25,19.5 14,26 3,19.5 3,8.5" fill="#231F20" />
      <circle cx="14" cy="14" r="2.5" fill="white" />
      <circle cx="8"  cy="9"  r="2" fill="white" />
      <circle cx="20" cy="9"  r="2" fill="white" />
      <circle cx="8"  cy="19" r="2" fill="white" />
      <circle cx="20" cy="19" r="2" fill="white" />
      <line x1="14" y1="14" x2="8"  y2="9"  stroke="white" strokeWidth="1.4" />
      <line x1="14" y1="14" x2="20" y2="9"  stroke="white" strokeWidth="1.4" />
      <line x1="14" y1="14" x2="8"  y2="19" stroke="white" strokeWidth="1.4" />
      <line x1="14" y1="14" x2="20" y2="19" stroke="white" strokeWidth="1.4" />
    </svg>
  )
}

function RestApiIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="5" fill="#22C55E" />
      <text x="14" y="12" textAnchor="middle" fill="white" fontSize="6.5" fontWeight="800" fontFamily="Consolas,monospace">{'</>'}</text>
      <text x="14" y="21" textAnchor="middle" fill="white" fontSize="5.5" fontWeight="700" fontFamily="Arial,sans-serif">REST</text>
    </svg>
  )
}

function SparkIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <path d="M14 27 C7 24 5 17 10 13 C9 18 14 16 12 10 C17 14 20 8 16 3 C23 7 26 17 21 23 C19 27 14 27 14 27Z" fill="#E25A1C" />
      <path d="M14 27 C11 24 11 20 13.5 17 C13 21 16 20 15 16 C18 19 18 24 14 27Z" fill="#FFC107" />
    </svg>
  )
}

function MLIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <circle cx="6"  cy="9"  r="3" fill="#8B5CF6" />
      <circle cx="6"  cy="19" r="3" fill="#8B5CF6" />
      <circle cx="14" cy="6"  r="3" fill="#A78BFA" />
      <circle cx="14" cy="14" r="3.5" fill="#7C3AED" />
      <circle cx="14" cy="22" r="3" fill="#A78BFA" />
      <circle cx="22" cy="9"  r="3" fill="#8B5CF6" />
      <circle cx="22" cy="19" r="3" fill="#8B5CF6" />
      <line x1="6" y1="9"  x2="14" y2="6"  stroke="#8B5CF6" strokeWidth="1.3" opacity="0.7" />
      <line x1="6" y1="9"  x2="14" y2="14" stroke="#8B5CF6" strokeWidth="1.3" opacity="0.7" />
      <line x1="6" y1="19" x2="14" y2="14" stroke="#8B5CF6" strokeWidth="1.3" opacity="0.7" />
      <line x1="6" y1="19" x2="14" y2="22" stroke="#8B5CF6" strokeWidth="1.3" opacity="0.7" />
      <line x1="14" y1="6"  x2="22" y2="9"  stroke="#8B5CF6" strokeWidth="1.3" opacity="0.7" />
      <line x1="14" y1="14" x2="22" y2="9"  stroke="#8B5CF6" strokeWidth="1.3" opacity="0.7" />
      <line x1="14" y1="14" x2="22" y2="19" stroke="#8B5CF6" strokeWidth="1.3" opacity="0.7" />
      <line x1="14" y1="22" x2="22" y2="19" stroke="#8B5CF6" strokeWidth="1.3" opacity="0.7" />
    </svg>
  )
}

function SQLQueryIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <ellipse cx="14" cy="7"  rx="9" ry="3.5" fill="#0EA5E9" />
      <rect x="5" y="7" width="18" height="6"  fill="#0EA5E9" opacity="0.85" />
      <ellipse cx="14" cy="13" rx="9" ry="3.5" fill="#0EA5E9" opacity="0.9" />
      <rect x="5" y="13" width="18" height="6" fill="#0EA5E9" opacity="0.65" />
      <ellipse cx="14" cy="19" rx="9" ry="3.5" fill="#0EA5E9" opacity="0.75" />
    </svg>
  )
}

function DeltaIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <path d="M14 3 L27 25 L1 25 Z" fill="#10B981" opacity="0.2" stroke="#10B981" strokeWidth="2" strokeLinejoin="round" />
      <path d="M14 10 L21 24 L7 24 Z" fill="#10B981" />
    </svg>
  )
}

function S3Icon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <polygon points="14,3 26,9 14,15 2,9" fill="#FF9900" />
      <polygon points="2,9 14,15 14,25 2,19" fill="#FF9900" opacity="0.65" />
      <polygon points="26,9 14,15 14,25 26,19" fill="#FF9900" opacity="0.45" />
      <text x="14" y="23" textAnchor="middle" fill="white" fontSize="6.5" fontWeight="900"
        fontFamily="'Arial Black',Arial,sans-serif" opacity="0.9">S3</text>
    </svg>
  )
}

function PowerBIIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="3"  y="18" width="5" height="8"  rx="1" fill="#F2C811" />
      <rect x="11" y="12" width="5" height="14" rx="1" fill="#F2C811" />
      <rect x="19" y="5"  width="5" height="21" rx="1" fill="#F2C811" />
      <rect x="3" y="3" width="4" height="4" rx="0.5" fill="#F2C811" opacity="0.5" />
      <rect x="8" y="3" width="4" height="4" rx="0.5" fill="#F2C811" opacity="0.3" />
    </svg>
  )
}

function WebhookIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <circle cx="7"  cy="10" r="4.5" fill="none" stroke="#A855F7" strokeWidth="2" />
      <circle cx="21" cy="18" r="4.5" fill="none" stroke="#A855F7" strokeWidth="2" />
      <path d="M11 12 Q14 12 14 15 Q14 18 17 18" stroke="#A855F7" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M5 7 L7 10 L10 8"   fill="none" stroke="#A855F7" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M23 21 L21 18 L18 20" fill="none" stroke="#A855F7" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// ── Icons: new ────────────────────────────────────────────────────────────────
function FabricIcon({ s = 28 }) {
  // Microsoft Fabric logo: "F" lettermark on teal-to-blue gradient
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <defs>
        <linearGradient id="fabricGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0091C7" />
          <stop offset="100%" stopColor="#0040A0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="24" height="24" rx="5" fill="url(#fabricGrad)" />
      {/* "F" lettermark — vertical bar */}
      <rect x="7"  y="7"  width="3.5" height="14" rx="1" fill="white" />
      {/* "F" top horizontal bar */}
      <rect x="7"  y="7"  width="13" height="3.5" rx="1" fill="white" />
      {/* "F" middle horizontal bar */}
      <rect x="7"  y="13" width="9"  height="3.5" rx="1" fill="white" />
    </svg>
  )
}

function DatabricksIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="5" fill="#FF3621" />
      <polygon points="14,5 25,23 3,23" fill="none" stroke="white" strokeWidth="2" strokeLinejoin="round" />
      <polygon points="14,11 20,21 8,21" fill="white" opacity="0.9" />
    </svg>
  )
}

function SnowflakeIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="13" fill="#29B5E8" />
      <line x1="14" y1="4"   x2="14" y2="24"  stroke="white" strokeWidth="2.5" />
      <line x1="4"  y1="14"  x2="24" y2="14"  stroke="white" strokeWidth="2.5" />
      <line x1="6.3" y1="6.3" x2="21.7" y2="21.7" stroke="white" strokeWidth="1.8" />
      <line x1="21.7" y1="6.3" x2="6.3" y2="21.7" stroke="white" strokeWidth="1.8" />
      <circle cx="14" cy="4"  r="2.2" fill="white" />
      <circle cx="14" cy="24" r="2.2" fill="white" />
      <circle cx="4"  cy="14" r="2.2" fill="white" />
      <circle cx="24" cy="14" r="2.2" fill="white" />
    </svg>
  )
}

function SAPIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="4" fill="#0070F2" />
      <text x="14" y="18.5" textAnchor="middle" fill="white" fontSize="11" fontWeight="900" fontFamily="'Arial Black',Arial,sans-serif">SAP</text>
    </svg>
  )
}

function MSSQLIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="4" fill="#CC2927" />
      <text x="14" y="13" textAnchor="middle" fill="white" fontSize="7.5" fontWeight="800" fontFamily="Arial,sans-serif">SQL</text>
      <text x="14" y="21.5" textAnchor="middle" fill="white" fontSize="6" fontWeight="600" fontFamily="Arial,sans-serif">Server</text>
    </svg>
  )
}

function OracleIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="4" fill="#F80000" />
      <ellipse cx="14" cy="14" rx="8.5" ry="5" fill="none" stroke="white" strokeWidth="2.5" />
    </svg>
  )
}

function MongoDBIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="13" fill="#001E2B" />
      <path d="M14 3 C14 3 8 8.5 8 15.5 C8 19.6 10.7 22.8 14 25 C17.3 22.8 20 19.6 20 15.5 C20 8.5 14 3 14 3Z" fill="#00ED64" />
      <line x1="14" y1="18" x2="14" y2="25" stroke="#00A551" strokeWidth="2" />
    </svg>
  )
}

function RedshiftIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="4" fill="#8C4FFF" />
      <ellipse cx="14" cy="9"  rx="7" ry="2.5" fill="#C099FF" />
      <rect    x="7"  y="9"   width="14" height="9" fill="#A06EFF" />
      <ellipse cx="14" cy="18" rx="7" ry="2.5" fill="#7B3FE4" />
    </svg>
  )
}

function BigQueryIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="4" fill="#4285F4" />
      <circle cx="12.5" cy="12" r="5.5" fill="none" stroke="white" strokeWidth="2.5" />
      <line x1="16.5" y1="16.5" x2="23" y2="23" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

function EventHubsIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="4" fill="#E8701A" />
      <path d="M4 13 Q8 8 12 13 Q16 18 20 13 Q22 10.5 24 13" stroke="white" strokeWidth="2.3" fill="none" strokeLinecap="round" />
      <path d="M4 18 Q8 13 12 18 Q16 23 20 18 Q22 15.5 24 18" stroke="white" strokeWidth="1.3" fill="none" strokeLinecap="round" opacity="0.55" />
    </svg>
  )
}

function SalesforceIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="4" fill="#00A1E0" />
      <path d="M9.5 20 C6 20 3.5 17.5 3.5 14.5 C3.5 12.5 4.6 10.8 6.3 9.9 C6.5 7.3 8.7 5.3 11.4 5.3 C12.4 5.3 13.3 5.6 14.1 6.1 C14.9 4.9 16.2 4.1 17.8 4.1 C20.1 4.1 22 6 22 8.3 C22 8.5 22 8.8 21.9 9 C23.3 9.6 24.2 11 24.2 12.6 C24.2 15.1 22.2 17.1 19.7 17.1 L9.5 20Z" fill="white" opacity="0.9" />
    </svg>
  )
}

function SharePointIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="4" fill="#038387" />
      <circle cx="10" cy="14" r="5.5" fill="white" opacity="0.85" />
      <circle cx="18" cy="14" r="5.5" fill="white" opacity="0.65" />
      <rect   x="10" y="8.5" width="8" height="11" fill="white" opacity="0.75" />
    </svg>
  )
}

function GraphQLIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="13" fill="#E10098" />
      <polygon points="14,4 21.5,8.5 21.5,19.5 14,24 6.5,19.5 6.5,8.5" fill="none" stroke="white" strokeWidth="1.8" />
      <circle cx="14"  cy="4"    r="2" fill="white" />
      <circle cx="21.5" cy="8.5" r="2" fill="white" />
      <circle cx="21.5" cy="19.5" r="2" fill="white" />
      <circle cx="14"  cy="24"   r="2" fill="white" />
      <circle cx="6.5" cy="19.5" r="2" fill="white" />
      <circle cx="6.5" cy="8.5"  r="2" fill="white" />
    </svg>
  )
}

function SynapseIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="4" fill="#0078D4" />
      <path d="M5 22 L11 6 L17 16 L20 11 L23 22 Z" fill="none" stroke="white" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

function CosmosIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="4" fill="#0078D4" />
      <ellipse cx="14" cy="14" rx="10" ry="4.5" fill="none" stroke="white" strokeWidth="1.8" />
      <ellipse cx="14" cy="14" rx="4.5" ry="10" fill="none" stroke="white" strokeWidth="1.8" />
      <circle cx="14" cy="14" r="2.5" fill="white" />
    </svg>
  )
}

function ElasticIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="13" fill="#FEC514" />
      <ellipse cx="14" cy="11" rx="7" ry="3"   fill="#343741" />
      <ellipse cx="14" cy="17" rx="7" ry="3"   fill="#343741" />
      <ellipse cx="14" cy="14" rx="9" ry="2.2" fill="#00BFB3" />
    </svg>
  )
}

// AND / OR gate icons
function AndGateIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <path d="M5 7 L14 7 A7 7 0 0 1 14 21 L5 21 Z" fill="#D97706" />
      <line x1="2" y1="11" x2="5" y2="11" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
      <line x1="2" y1="17" x2="5" y2="17" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
      <line x1="21" y1="14" x2="26" y2="14" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function OrGateIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <path d="M5 7 Q9 7 21 14 Q9 21 5 21 Q9 14 5 7 Z" fill="#2563EB" />
      <line x1="2" y1="11" x2="7.5" y2="11" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" />
      <line x1="2" y1="17" x2="7.5" y2="17" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" />
      <line x1="21" y1="14" x2="26" y2="14" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

// Generic colored fallback icon
function GenericIcon({ s = 28, label = '?', bg = '#6366F1' }) {
  const words = label.trim().split(/[\s/\-_]+/)
  const short = words.length >= 2
    ? (words[0][0] + words[1][0]).toUpperCase()
    : label.slice(0, 2).toUpperCase()
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="6" fill={bg} />
      <text x="14" y="18.5" textAnchor="middle" fill="white"
        fontSize={short.length === 1 ? 13 : 10} fontWeight="900"
        fontFamily="'Arial Black',Arial,sans-serif">{short}</text>
    </svg>
  )
}

// ── Icon registry ─────────────────────────────────────────────────────────────
const ICON_MAP = {
  'PostgreSQL':        PostgreSQLIcon,
  'MySQL DB':          MySQLIcon,
  'MySQL':             MySQLIcon,
  'Kafka':             KafkaIcon,
  'Apache Kafka':      KafkaIcon,
  'REST API':          RestApiIcon,
  'Spark ETL':         SparkIcon,
  'ML Model':          MLIcon,
  'SQL Query':         SQLQueryIcon,
  'Delta Lake':        DeltaIcon,
  'S3 Bucket':         S3Icon,
  'Amazon S3':         S3Icon,
  'PowerBI':           PowerBIIcon,
  'Power BI Dataflows': PowerBIIcon,
  'Webhook':           WebhookIcon,
  // New
  'AND':               AndGateIcon,
  'OR':                OrGateIcon,
  'Microsoft Fabric':  FabricIcon,
  'Azure Databricks':  DatabricksIcon,
  'Databricks':        DatabricksIcon,
  'Snowflake':         SnowflakeIcon,
  'SAP HANA':          SAPIcon,
  'SAP BW':            SAPIcon,
  'SAP ECC':           SAPIcon,
  'SAP S/4HANA':       SAPIcon,
  'SQL Server':        MSSQLIcon,
  'Azure SQL':         MSSQLIcon,
  'Oracle':            OracleIcon,
  'Oracle EBS':        OracleIcon,
  'MongoDB':           MongoDBIcon,
  'MongoDB Atlas':     MongoDBIcon,
  'Amazon Redshift':   RedshiftIcon,
  'BigQuery':          BigQueryIcon,
  'Azure Event Hubs':  EventHubsIcon,
  'Salesforce':        SalesforceIcon,
  'SharePoint Files':  SharePointIcon,
  'OneDrive':          SharePointIcon,
  'GraphQL':           GraphQLIcon,
  'Azure Synapse':     SynapseIcon,
  'Cosmos DB':         CosmosIcon,
  'Elasticsearch':     ElasticIcon,
}

function ServiceIcon({ name, size = 28, fallbackColor = '#6366F1' }) {
  const Icon = ICON_MAP[name]
  if (Icon) return <Icon s={size} />
  return <GenericIcon s={size} label={name} bg={fallbackColor} />
}

// ── Source catalog (70+ sources) ──────────────────────────────────────────────
const SOURCE_CATALOG = [
  {
    category: 'SQL Datenbanken',
    items: [
      { label: 'PostgreSQL',  toolType: 'source', sublabel: 'JDBC Source',   portLabel: 'JDBC Driver',  iconColor: '#336791' },
      { label: 'MySQL',       toolType: 'source', sublabel: 'JDBC Source',   portLabel: 'JDBC Driver',  iconColor: '#00618A' },
      { label: 'SQL Server',  toolType: 'source', sublabel: 'JDBC Source',   portLabel: 'JDBC Driver',  iconColor: '#CC2927' },
      { label: 'Oracle',      toolType: 'source', sublabel: 'JDBC Source',   portLabel: 'JDBC Driver',  iconColor: '#F80000' },
      { label: 'MariaDB',     toolType: 'source', sublabel: 'JDBC Source',   portLabel: 'JDBC Driver',  iconColor: '#003545' },
      { label: 'DB2',         toolType: 'source', sublabel: 'JDBC Source',   portLabel: 'JDBC Driver',  iconColor: '#054ADA' },
      { label: 'Teradata',    toolType: 'source', sublabel: 'JDBC Source',   portLabel: 'JDBC Driver',  iconColor: '#F37440' },
      { label: 'Greenplum',   toolType: 'source', sublabel: 'JDBC Source',   portLabel: 'JDBC Driver',  iconColor: '#00A550' },
      { label: 'Sybase',      toolType: 'source', sublabel: 'JDBC Source',   portLabel: 'JDBC Driver',  iconColor: '#005696' },
      { label: 'SQLite',      toolType: 'source', sublabel: 'File-based DB', portLabel: 'SQLite JDBC',  iconColor: '#0F80CC' },
    ],
  },
  {
    category: 'Cloud Datenbanken',
    items: [
      { label: 'Azure SQL',      toolType: 'source', sublabel: 'Azure PaaS',    portLabel: 'JDBC Driver',   iconColor: '#CC2927' },
      { label: 'Amazon Redshift',toolType: 'source', sublabel: 'AWS DWH',       portLabel: 'JDBC Driver',   iconColor: '#8C4FFF' },
      { label: 'Snowflake',      toolType: 'source', sublabel: 'Cloud DWH',     portLabel: 'JDBC Driver',   iconColor: '#29B5E8' },
      { label: 'BigQuery',       toolType: 'source', sublabel: 'Google Cloud',  portLabel: 'BigQuery API',  iconColor: '#4285F4' },
      { label: 'Cosmos DB',      toolType: 'source', sublabel: 'Azure NoSQL',   portLabel: 'Cosmos SDK',    iconColor: '#0091C7' },
      { label: 'DynamoDB',       toolType: 'source', sublabel: 'AWS NoSQL',     portLabel: 'AWS SDK',       iconColor: '#FF9900' },
      { label: 'Firestore',      toolType: 'source', sublabel: 'Google Cloud',  portLabel: 'Firestore SDK', iconColor: '#FFCA28' },
      { label: 'MongoDB Atlas',  toolType: 'source', sublabel: 'Cloud MongoDB', portLabel: 'MongoDB Driver',iconColor: '#00ED64' },
    ],
  },
  {
    category: 'Data Platforms',
    items: [
      { label: 'Microsoft Fabric', toolType: 'source', sublabel: 'OneLake',      portLabel: 'Fabric API',   iconColor: '#0091C7' },
      { label: 'Azure Databricks', toolType: 'source', sublabel: 'Lakehouse',    portLabel: 'JDBC/REST',    iconColor: '#FF3621' },
      { label: 'Databricks',       toolType: 'source', sublabel: 'Lakehouse',    portLabel: 'JDBC/REST',    iconColor: '#FF3621' },
      { label: 'Azure Synapse',    toolType: 'source', sublabel: 'Analytics',    portLabel: 'Synapse Link', iconColor: '#0091C7' },
      { label: 'SAP BW',           toolType: 'source', sublabel: 'SAP Analytics',portLabel: 'RFC/BAPI',     iconColor: '#0070F2' },
      { label: 'SAP HANA',         toolType: 'source', sublabel: 'In-Memory DB', portLabel: 'JDBC Driver',  iconColor: '#0070F2' },
      { label: 'SAP S/4HANA',      toolType: 'source', sublabel: 'SAP ERP',      portLabel: 'OData/RFC',    iconColor: '#0070F2' },
      { label: 'Dataverse',        toolType: 'source', sublabel: 'Power Platform',portLabel: 'Dataverse API',iconColor: '#0091C7' },
    ],
  },
  {
    category: 'Streaming & Events',
    items: [
      { label: 'Apache Kafka',    toolType: 'source', sublabel: 'Event Stream',  portLabel: 'Kafka Connect', iconColor: '#231F20' },
      { label: 'Azure Event Hubs',toolType: 'source', sublabel: 'Azure Streaming',portLabel: 'AMQP/Kafka',  iconColor: '#E8701A' },
      { label: 'AWS Kinesis',     toolType: 'source', sublabel: 'AWS Streaming', portLabel: 'Kinesis SDK',   iconColor: '#FF9900' },
      { label: 'Google Pub/Sub',  toolType: 'source', sublabel: 'GCP Messaging', portLabel: 'Pub/Sub SDK',   iconColor: '#4285F4' },
      { label: 'RabbitMQ',        toolType: 'source', sublabel: 'Message Queue', portLabel: 'AMQP',          iconColor: '#FF6600' },
      { label: 'ActiveMQ',        toolType: 'source', sublabel: 'Message Broker',portLabel: 'JMS/AMQP',      iconColor: '#D42027' },
      { label: 'MQTT',            toolType: 'source', sublabel: 'IoT Protocol',  portLabel: 'MQTT Broker',   iconColor: '#660066' },
    ],
  },
  {
    category: 'APIs & Web',
    items: [
      { label: 'REST API',    toolType: 'source', sublabel: 'HTTP Endpoint', portLabel: 'REST',       iconColor: '#22C55E' },
      { label: 'GraphQL',     toolType: 'source', sublabel: 'Query API',     portLabel: 'GraphQL',    iconColor: '#E10098' },
      { label: 'OData',       toolType: 'source', sublabel: 'Open Protocol', portLabel: 'OData v4',   iconColor: '#0070C0' },
      { label: 'SOAP',        toolType: 'source', sublabel: 'Web Service',   portLabel: 'WSDL/SOAP',  iconColor: '#8B4513' },
      { label: 'gRPC',        toolType: 'source', sublabel: 'RPC Framework', portLabel: 'gRPC',       iconColor: '#244C5A' },
      { label: 'GitHub',      toolType: 'source', sublabel: 'Git API',       portLabel: 'GitHub API', iconColor: '#24292E' },
      { label: 'Azure DevOps',toolType: 'source', sublabel: 'ALM Platform',  portLabel: 'ADO API',    iconColor: '#0091C7' },
      { label: 'Jira',        toolType: 'source', sublabel: 'Issue Tracker', portLabel: 'Jira API',   iconColor: '#0052CC' },
    ],
  },
  {
    category: 'Dateien & Object Storage',
    items: [
      { label: 'Azure Blob Storage',toolType: 'source', sublabel: 'Azure Storage',  portLabel: 'Azure SDK',    iconColor: '#0091C7' },
      { label: 'Amazon S3',         toolType: 'source', sublabel: 'AWS Object Store',portLabel: 'S3 API',       iconColor: '#FF9900' },
      { label: 'ADLS Gen2',         toolType: 'source', sublabel: 'Azure Data Lake', portLabel: 'ABFS',         iconColor: '#0091C7' },
      { label: 'Google Cloud Storage',toolType:'source', sublabel: 'GCS Bucket',     portLabel: 'GCS SDK',      iconColor: '#4285F4' },
      { label: 'SFTP',              toolType: 'source', sublabel: 'File Transfer',   portLabel: 'SFTP',         iconColor: '#666666' },
      { label: 'FTP',               toolType: 'source', sublabel: 'File Transfer',   portLabel: 'FTP',          iconColor: '#888888' },
      { label: 'SharePoint Files',  toolType: 'source', sublabel: 'MS365 Files',     portLabel: 'Graph API',    iconColor: '#038387' },
      { label: 'OneDrive',          toolType: 'source', sublabel: 'MS365 Storage',   portLabel: 'Graph API',    iconColor: '#0091C7' },
    ],
  },
  {
    category: 'NoSQL & Search',
    items: [
      { label: 'MongoDB',       toolType: 'source', sublabel: 'Document Store', portLabel: 'MongoDB Driver', iconColor: '#00ED64' },
      { label: 'Redis',         toolType: 'source', sublabel: 'Key-Value Store', portLabel: 'Redis Protocol',iconColor: '#DC382D' },
      { label: 'Cassandra',     toolType: 'source', sublabel: 'Wide-Column',    portLabel: 'CQL',            iconColor: '#1287B1' },
      { label: 'Elasticsearch', toolType: 'source', sublabel: 'Search Engine',  portLabel: 'REST API',       iconColor: '#FEC514' },
      { label: 'Neo4j',         toolType: 'source', sublabel: 'Graph Database', portLabel: 'Bolt Protocol',  iconColor: '#008CC1' },
      { label: 'CouchDB',       toolType: 'source', sublabel: 'Document Store', portLabel: 'HTTP API',       iconColor: '#E42528' },
    ],
  },
  {
    category: 'CRM & SaaS',
    items: [
      { label: 'Salesforce',   toolType: 'source', sublabel: 'CRM Platform',  portLabel: 'Salesforce API', iconColor: '#00A1E0' },
      { label: 'HubSpot',      toolType: 'source', sublabel: 'CRM Platform',  portLabel: 'HubSpot API',    iconColor: '#FF7A59' },
      { label: 'Dynamics 365', toolType: 'source', sublabel: 'MS CRM/ERP',    portLabel: 'OData/REST',     iconColor: '#0091C7' },
      { label: 'ServiceNow',   toolType: 'source', sublabel: 'ITSM Platform', portLabel: 'REST API',       iconColor: '#62D84E' },
      { label: 'Zendesk',      toolType: 'source', sublabel: 'Support CRM',   portLabel: 'Zendesk API',    iconColor: '#03363D' },
      { label: 'Marketo',      toolType: 'source', sublabel: 'Marketing Auto',portLabel: 'REST API',       iconColor: '#5C4395' },
      { label: 'Pipedrive',    toolType: 'source', sublabel: 'Sales CRM',     portLabel: 'Pipedrive API',  iconColor: '#2C3E50' },
    ],
  },
  {
    category: 'ERP',
    items: [
      { label: 'SAP ECC',          toolType: 'source', sublabel: 'SAP ERP',       portLabel: 'RFC/BAPI',   iconColor: '#0070F2' },
      { label: 'SAP S/4HANA',      toolType: 'source', sublabel: 'SAP Next-Gen',  portLabel: 'OData/RFC',  iconColor: '#0070F2' },
      { label: 'MS Dynamics AX',   toolType: 'source', sublabel: 'Finance & Ops', portLabel: 'OData REST', iconColor: '#0091C7' },
      { label: 'Oracle EBS',       toolType: 'source', sublabel: 'Oracle ERP',    portLabel: 'JDBC/REST',  iconColor: '#F80000' },
      { label: 'Sage',             toolType: 'source', sublabel: 'ERP/Finance',   portLabel: 'REST API',   iconColor: '#00DC82' },
    ],
  },
  {
    category: 'BI & Analytics',
    items: [
      { label: 'Power BI Dataflows',toolType: 'source', sublabel: 'Dataflow Gen2', portLabel: 'Power BI API',iconColor: '#F2C811' },
      { label: 'Tableau',           toolType: 'source', sublabel: 'BI Platform',   portLabel: 'Hyper API',  iconColor: '#E97627' },
      { label: 'Looker',            toolType: 'source', sublabel: 'BI Platform',   portLabel: 'Looker API', iconColor: '#4285F4' },
      { label: 'Qlik Sense',        toolType: 'source', sublabel: 'BI Platform',   portLabel: 'Engine API', iconColor: '#009845' },
      { label: 'MicroStrategy',     toolType: 'source', sublabel: 'BI Platform',   portLabel: 'REST API',   iconColor: '#D4272D' },
    ],
  },
]

// ── Ribbon toolbox ────────────────────────────────────────────────────────────
const TOOLBOX = [
  {
    title: 'Quellen',
    showMoreSources: true,
    items: [
      { toolType: 'source', label: 'PostgreSQL',       sublabel: 'JDBC Source',   portLabel: 'JDBC Driver' },
      { toolType: 'source', label: 'Microsoft Fabric', sublabel: 'OneLake',       portLabel: 'Fabric API'  },
      { toolType: 'source', label: 'Azure Databricks', sublabel: 'Lakehouse',     portLabel: 'JDBC/REST'   },
      { toolType: 'source', label: 'Kafka',            sublabel: 'Event Stream',  portLabel: 'Kafka Connect' },
      { toolType: 'source', label: 'REST API',         sublabel: 'HTTP Endpoint', portLabel: 'REST'        },
    ],
  },
  {
    title: 'Transformationen',
    items: [
      { toolType: 'transform', label: 'Spark ETL', sublabel: 'PySpark Notebook', portLabel: 'PySpark' },
      { toolType: 'transform', label: 'ML Model',  sublabel: 'MLflow Inference', portLabel: 'MLflow' },
      { toolType: 'transform', label: 'SQL Query', sublabel: 'SparkSQL',         portLabel: 'SparkSQL' },
    ],
  },
  {
    title: 'Logik',
    items: [
      { toolType: 'and-gate', label: 'AND', sublabel: 'Alle Pfade aktiv', portLabel: 'AND-Gatter' },
      { toolType: 'or-gate',  label: 'OR',  sublabel: 'Min. ein Pfad',   portLabel: 'OR-Gatter'  },
    ],
  },
  {
    title: 'Speicher',
    items: [
      { toolType: 'storage', label: 'Delta Lake', sublabel: 'ACID Storage', portLabel: 'Delta' },
      { toolType: 'storage', label: 'S3 Bucket',  sublabel: 'Object Store', portLabel: 'S3 API' },
    ],
  },
  {
    title: 'Ausgabe',
    items: [
      { toolType: 'sink', label: 'PowerBI', sublabel: 'BI Reporting', portLabel: 'DirectQuery' },
      { toolType: 'sink', label: 'Webhook', sublabel: 'HTTP Push',    portLabel: 'REST' },
    ],
  },
]

export const INITIAL_NODES = [
  { id: 1, label: 'PostgreSQL', sublabel: 'OnPrem Source',  x: 40,  y: 60,  type: 'source',    portLabel: 'JDBC Driver',  notebook: null },
  { id: 2, label: 'MySQL DB',   sublabel: 'OnPrem Source',  x: 40,  y: 210, type: 'source',    portLabel: 'JDBC Driver',  notebook: null },
  { id: 3, label: 'Spark ETL',  sublabel: 'Transformation', x: 320, y: 60,  type: 'transform', portLabel: 'PySpark',      notebook: '01_production_etl' },
  { id: 4, label: 'ML Model',   sublabel: 'Data Science',   x: 320, y: 210, type: 'transform', portLabel: 'MLflow',       notebook: '02_customer_churn_ml' },
  { id: 5, label: 'Delta Lake', sublabel: 'Silver Layer',   x: 600, y: 135, type: 'storage',   portLabel: 'Delta',        notebook: null },
  { id: 6, label: 'PowerBI',    sublabel: 'Reporting',      x: 880, y: 135, type: 'sink',      portLabel: 'DirectQuery',  notebook: null },
]

export const INITIAL_CONNECTIONS = [
  { id: 1, fromId: 1, toId: 3 },
  { id: 2, fromId: 2, toId: 3 },
  { id: 3, fromId: 2, toId: 4 },
  { id: 4, fromId: 3, toId: 5 },
  { id: 5, fromId: 5, toId: 6 },
]

const FILE_TREE_NBS = [
  { id: 3, name: '01_production_etl',          lang: 'py' },
  { id: 4, name: '02_customer_churn_ml',       lang: 'py' },
  { id: 5, name: '03_financial_reporting_sql', lang: 'sql' },
]

const SAVE_TREE = [
  { id: 1, name: 'Shared Pipelines',            type: 'folder' },
  { id: 2, name: '├─ production_pipelines',     type: 'folder', indent: 1 },
  { id: 3, name: '│  customer_etl.pipeline',    type: 'file',   indent: 2 },
  { id: 4, name: '│  financial_sync.pipeline',  type: 'file',   indent: 2 },
  { id: 5, name: '├─ ml_workflows',             type: 'folder', indent: 1 },
  { id: 6, name: 'Eigene Pipelines',            type: 'folder' },
]

const NODE_W  = 200
const GATE_W  = 110
const NODE_H  = 74

function getOutPort(node) {
  const w = (node.type === 'and-gate' || node.type === 'or-gate') ? GATE_W : NODE_W
  return { x: node.x + w, y: node.y + NODE_H / 2 }
}
function getInPort(node) { return { x: node.x, y: node.y + NODE_H / 2 } }

function makeBezier(from, to) {
  const dx = Math.max(60, Math.abs(to.x - from.x) * 0.55)
  return `M ${from.x},${from.y} C ${from.x + dx},${from.y} ${to.x - dx},${to.y} ${to.x},${to.y}`
}

// ── Notebook file icon ────────────────────────────────────────────────────────
function NbFileIcon({ lang }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"
      style={{ color: lang === 'sql' ? 'var(--accent-blue)' : 'var(--accent-cyan)', flexShrink: 0 }}>
      <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
    </svg>
  )
}

// ── Node config modal ─────────────────────────────────────────────────────────
function NodeConfigModal({ node, onClose, onSave }) {
  const [form, setForm] = useState({ ...node })
  const color = TYPE_COLORS[form.type] || TYPE_COLORS.transform

  function update(key, val) { setForm(prev => ({ ...prev, [key]: val })) }

  return (
    <div className="node-config-overlay" onClick={onClose}>
      <div className="node-config-panel" onClick={e => e.stopPropagation()}>
        <div className="node-config-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 4, height: 34, borderRadius: 2, background: color, flexShrink: 0 }} />
            <ServiceIcon name={form.label} size={32} fallbackColor={color} />
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{form.label}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                {form.type} · {form.portLabel}
              </div>
            </div>
          </div>
          <button className="node-config-close" onClick={onClose}>×</button>
        </div>

        <div className="node-config-body">
          <div className="config-2col">
            <div className="config-field-group">
              <div className="config-label">Bezeichnung</div>
              <input className="config-input" value={form.label}
                onChange={e => update('label', e.target.value)} />
            </div>
            <div className="config-field-group">
              <div className="config-label">Beschreibung</div>
              <input className="config-input" value={form.sublabel}
                onChange={e => update('sublabel', e.target.value)} />
            </div>
          </div>

          {form.type === 'source' && (
            <>
              <div className="config-field-group">
                <div className="config-label">Host</div>
                <input className="config-input" placeholder="db.intern.example.com"
                  defaultValue={node.host || ''} onChange={e => update('host', e.target.value)} />
              </div>
              <div className="config-2col">
                <div className="config-field-group">
                  <div className="config-label">Port</div>
                  <input className="config-input" placeholder="5432"
                    defaultValue={node.port || ''} onChange={e => update('port', e.target.value)} />
                </div>
                <div className="config-field-group">
                  <div className="config-label">Datenbank</div>
                  <input className="config-input" placeholder="prod_db"
                    defaultValue={node.database || ''} onChange={e => update('database', e.target.value)} />
                </div>
              </div>
              <div className="config-field-group">
                <div className="config-label">Tabelle / Query</div>
                <input className="config-input" placeholder="SELECT * FROM orders WHERE …"
                  defaultValue={node.table || ''} onChange={e => update('table', e.target.value)} />
              </div>
            </>
          )}

          {form.type === 'transform' && (
            <div className="config-field-group">
              <div className="config-label">Notebook verknüpfen</div>
              <div className="notebook-picker">
                <div className={`notebook-pick-item${!form.notebook ? ' nb-selected' : ''}`}
                  onClick={() => update('notebook', null)}>
                  <span style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: 12 }}>
                    — Kein Notebook —
                  </span>
                </div>
                {FILE_TREE_NBS.map(f => (
                  <div key={f.id}
                    className={`notebook-pick-item${form.notebook === f.name ? ' nb-selected' : ''}`}
                    onClick={() => update('notebook', f.name)}>
                    <NbFileIcon lang={f.lang} />
                    <span>{f.name}</span>
                  </div>
                ))}
              </div>
              {form.notebook && (
                <div style={{ fontSize: 12, color: 'var(--success-color)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                  </svg>
                  {form.notebook} verknüpft
                </div>
              )}
            </div>
          )}

          {form.type === 'storage' && (
            <>
              <div className="config-field-group">
                <div className="config-label">Pfad / Bucket</div>
                <input className="config-input" placeholder="s3://bucket/path oder /mnt/datalake"
                  defaultValue={node.path || ''} onChange={e => update('path', e.target.value)} />
              </div>
              <div className="config-field-group">
                <div className="config-label">Medallion Layer</div>
                <div className="config-chip-row">
                  {['Bronze', 'Silver', 'Gold'].map(l => (
                    <button key={l} className={`config-chip${form.layer === l ? ' active' : ''}`}
                      onClick={() => update('layer', l)}>{l}</button>
                  ))}
                </div>
              </div>
              <div className="config-field-group">
                <div className="config-label">Format</div>
                <div className="config-chip-row">
                  {['Delta', 'Parquet', 'JSON', 'CSV'].map(f => (
                    <button key={f} className={`config-chip${form.format === f ? ' active' : ''}`}
                      onClick={() => update('format', f)}>{f}</button>
                  ))}
                </div>
              </div>
            </>
          )}

          {form.type === 'sink' && (
            <div className="config-field-group">
              <div className="config-label">Endpunkt / Verbindung</div>
              <input className="config-input" placeholder="powerbi://workspace/dataset oder https://…"
                defaultValue={node.endpoint || ''} onChange={e => update('endpoint', e.target.value)} />
            </div>
          )}
        </div>

        <div className="node-config-footer">
          <button className="btn-config-cancel" onClick={onClose}>Abbrechen</button>
          <button className="btn-config-save" onClick={() => onSave(form)}>Speichern</button>
        </div>
      </div>
    </div>
  )
}

// ── Save dialog ───────────────────────────────────────────────────────────────
function SaveDialog({ pipelineName, onClose, onSave }) {
  const [selectedFolder, setSelectedFolder] = useState(2)
  const [filename, setFilename] = useState(pipelineName + '.pipeline')
  const [saved, setSaved] = useState(false)

  function handleSave() {
    setSaved(true)
    setTimeout(() => { onSave(); onClose() }, 900)
  }

  return (
    <div className="node-config-overlay" onClick={onClose}>
      <div className="node-config-panel" style={{ width: 460 }} onClick={e => e.stopPropagation()}>
        <div className="node-config-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="var(--accent-blue)">
              <path d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z" />
            </svg>
            <span style={{ fontSize: 15, fontWeight: 700 }}>Pipeline speichern</span>
          </div>
          <button className="node-config-close" onClick={onClose}>×</button>
        </div>

        <div className="node-config-body">
          <div className="config-field-group">
            <div className="config-label">Speicherort</div>
            <div className="save-dialog-tree">
              {SAVE_TREE.map(item => (
                <div key={item.id}
                  className={`save-tree-item${selectedFolder === item.id ? ' st-selected' : ''}`}
                  style={{ paddingLeft: 12 + (item.indent || 0) * 16 }}
                  onClick={() => item.type === 'folder' && setSelectedFolder(item.id)}
                >
                  {item.type === 'folder' ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="#ffca28"><path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" /></svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--text-muted)"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-1 7V3.5L18.5 9H13z" /></svg>
                  )}
                  <span>{item.name}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="config-field-group">
            <div className="config-label">Dateiname</div>
            <input className="config-input" value={filename}
              onChange={e => setFilename(e.target.value)} />
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
            </svg>
            {selectedFolder === 2 ? 'Shared Pipelines / production_pipelines'
              : selectedFolder === 5 ? 'Shared Pipelines / ml_workflows'
              : selectedFolder === 6 ? 'Eigene Pipelines'
              : 'Shared Pipelines'} / {filename}
          </div>
        </div>

        <div className="node-config-footer">
          <button className="btn-config-cancel" onClick={onClose}>Abbrechen</button>
          <button className="btn-config-save"
            style={saved ? { background: 'var(--success-color)' } : {}}
            onClick={handleSave}>
            {saved ? '✓ Gespeichert' : 'Speichern'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Source picker modal ───────────────────────────────────────────────────────
function SourcePickerModal({ onClose, onAdd }) {
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return SOURCE_CATALOG
    return SOURCE_CATALOG
      .map(cat => ({ ...cat, items: cat.items.filter(it => it.label.toLowerCase().includes(q)) }))
      .filter(cat => cat.items.length > 0)
  }, [search])

  return (
    <div className="node-config-overlay" onClick={onClose}>
      <div className="source-picker-panel" onClick={e => e.stopPropagation()}>
        <div className="node-config-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="var(--accent-blue)">
              <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z" />
            </svg>
            <span style={{ fontSize: 15, fontWeight: 700 }}>Quelle hinzufügen</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 4 }}>
              {SOURCE_CATALOG.reduce((n, c) => n + c.items.length, 0)} Quellen verfügbar
            </span>
          </div>
          <button className="node-config-close" onClick={onClose}>×</button>
        </div>

        <div style={{ padding: '10px 20px', borderBottom: '1px solid var(--border-color)' }}>
          <input
            className="config-input"
            placeholder="Quelle suchen – z. B. SAP, Snowflake, Kafka …"
            value={search}
            onChange={e => setSearch(e.target.value)}
            autoFocus
            style={{ width: '100%', boxSizing: 'border-box' }}
          />
        </div>

        <div className="source-picker-body">
          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: 13 }}>
              Keine Quelle gefunden für „{search}"
            </div>
          )}
          {filtered.map(cat => (
            <div key={cat.category}>
              <div className="source-cat-label">{cat.category}</div>
              <div className="source-picker-grid">
                {cat.items.map(item => (
                  <button
                    key={item.label}
                    className="source-picker-item"
                    title={item.sublabel}
                    onClick={() => { onAdd(item); onClose() }}
                  >
                    <ServiceIcon name={item.label} size={26} fallbackColor={item.iconColor} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Python syntax highlighter ─────────────────────────────────────────────────
const PY_KEYWORDS = /\b(def|class|import|from|return|if|elif|else|for|while|try|except|finally|with|as|pass|break|continue|yield|lambda|async|await|raise|del|global|nonlocal|assert|in|is|not|and|or)\b/g
const PY_LITERALS = /\b(True|False|None)\b/g
const PY_BUILTINS = /\b(print|len|range|list|dict|set|tuple|str|int|float|bool|type|isinstance|hasattr|getattr|setattr|super|self|cls|spark|SparkSession|DataFrame)\b/g
const PY_NUMBERS  = /\b(\d+\.?\d*)\b/g
const PY_DECO     = /(@\w+)/g

function highlightPython(raw) {
  return raw
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .split('\n')
    .map(line => {
      const ci = line.indexOf('#')
      const code = ci >= 0 ? line.slice(0, ci) : line
      const comment = ci >= 0 ? `<span class="hl-comment">${line.slice(ci)}</span>` : ''
      const hl = code
        .replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|"""[\s\S]*?"""|'''[\s\S]*?''')/g,
          '<span class="hl-string">$1</span>')
        .replace(PY_DECO, '<span class="hl-decorator">$1</span>')
        .replace(PY_KEYWORDS, '<span class="hl-keyword">$1</span>')
        .replace(PY_LITERALS, '<span class="hl-builtin">$1</span>')
        .replace(PY_BUILTINS, '<span class="hl-builtin">$1</span>')
        .replace(PY_NUMBERS,  '<span class="hl-number">$1</span>')
      return hl + comment
    })
    .join('\n')
}

// ── Default code templates per node type ─────────────────────────────────────
function defaultNodeCode(node) {
  if (node.type === 'source') return `# ${node.label} – Verbindungskonfiguration
host     = "db.intern.example.com"
port     = 5432
database = "prod_db"
username = "etl_user"
password = "***"

# Abfrage
query = """
  SELECT *
  FROM orders
  WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
"""`
  if (node.type === 'transform') return `from pyspark.sql import SparkSession
from pyspark.sql import functions as F

spark = SparkSession.builder.appName("${node.label}").getOrCreate()

# Eingabedaten laden
df = spark.table("bronze.source_table")

# Transformation
result = (
    df
    .filter(F.col("amount") > 1000)
    .withColumn("processed_at", F.current_timestamp())
    .groupBy("region")
    .agg(F.sum("amount").alias("total_amount"))
)

# Speichern
result.write.mode("overwrite").saveAsTable("silver.${node.label.toLowerCase().replace(/\s/g, '_')}")`
  if (node.type === 'storage') return `# ${node.label} – Speicherkonfiguration
path   = "abfss://container@storage.dfs.core.windows.net/data/"
format = "delta"
mode   = "overwrite"

# Optionen
options = {
    "mergeSchema": "true",
    "overwriteSchema": "false",
}`
  if (node.type === 'sink') return `# ${node.label} – Ausgabekonfiguration
endpoint = "https://api.example.com/webhook"
method   = "POST"
headers  = {
    "Content-Type":  "application/json",
    "Authorization": "Bearer {token}",
}
payload_template = {
    "event": "pipeline_complete",
    "data":  "{{results}}",
}`
  if (node.type === 'and-gate' || node.type === 'or-gate') return `# ${node.label}-Gatter – Bedingungslogik
# Gibt True zurück wenn ${node.type === 'and-gate' ? 'alle Eingaben aktiv sind' : 'mindestens eine Eingabe aktiv ist'}

def evaluate(inputs: list[bool]) -> bool:
    return ${node.type === 'and-gate' ? 'all(inputs)' : 'any(inputs)'}`
  return `# ${node.label}\n# Code hier einfügen`
}

// ── Code editor modal ─────────────────────────────────────────────────────────
function CodeEditorModal({ node, onClose, onSave }) {
  const [code, setCode] = useState(node.code || defaultNodeCode(node))
  const [saved, setSaved] = useState(false)
  const color = TYPE_COLORS[node.type] || TYPE_COLORS.transform
  const hlRef = useRef(null)

  function syncScroll(e) {
    if (hlRef.current) {
      hlRef.current.scrollTop = e.target.scrollTop
      hlRef.current.scrollLeft = e.target.scrollLeft
    }
  }

  function handleSave() {
    onSave({ ...node, code })
    setSaved(true)
    setTimeout(() => setSaved(false), 1800)
  }

  function handleKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault()
      handleSave()
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      const ta = e.target
      const start = ta.selectionStart
      const end = ta.selectionEnd
      const next = code.slice(0, start) + '    ' + code.slice(end)
      setCode(next)
      setTimeout(() => ta.setSelectionRange(start + 4, start + 4), 0)
    }
  }

  return (
    <div className="node-config-overlay" onClick={onClose}>
      <div className="node-config-panel code-editor-panel" onClick={e => e.stopPropagation()}>
        <div className="node-config-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 4, height: 34, borderRadius: 2, background: color, flexShrink: 0 }} />
            <ServiceIcon name={node.label} size={32} fallbackColor={color} />
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{node.label} — Code</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                Advanced Mode · {node.type} · {node.portLabel}
              </div>
            </div>
          </div>
          <button className="node-config-close" onClick={onClose}>×</button>
        </div>

        <div className="code-editor-wrap">
          <pre
            ref={hlRef}
            className="code-editor-highlight"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: highlightPython(code) + '\n' }}
          />
          <textarea
            className="code-editor-textarea"
            value={code}
            onChange={e => setCode(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
          />
        </div>

        <div className="node-config-footer">
          <div style={{ fontSize: 12, color: saved ? 'var(--success-color)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, transition: 'color 0.2s' }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              {saved
                ? <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                : <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />}
            </svg>
            {saved ? 'Gespeichert' : 'Strg+S zum Speichern'}
          </div>
          <button className="btn-config-cancel" onClick={onClose}>Schließen</button>
          <button
            className="btn-config-save"
            style={saved ? { background: 'var(--success-color)' } : {}}
            onClick={handleSave}
          >
            {saved ? '✓ Gespeichert' : 'Speichern'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function DataPipeline() {
  const [nodes, setNodes] = useState(INITIAL_NODES)
  const [connections, setConnections] = useState(INITIAL_CONNECTIONS)
  const [selectedConnId, setSelectedConnId] = useState(null)
  const [connectingFrom, setConnectingFrom] = useState(null)
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
  const [configNode, setConfigNode] = useState(null)
  const [codeEditorNode, setCodeEditorNode] = useState(null)
  const [advancedMode, setAdvancedMode] = useState(false)
  const [saveDialogOpen, setSaveDialogOpen] = useState(false)
  const [showSourcePicker, setShowSourcePicker] = useState(false)
  const [ribbonTab,    setRibbonTab]    = useState('start')
  const [pipelineName, setPipelineName] = useState('production_etl_pipeline')
  const [editingTitle, setEditingTitle] = useState(false)
  const [ctxMenu,      setCtxMenu]      = useState({ show: false, x: 0, y: 0, type: null, nodeId: null, cx: 0, cy: 0 })

  const nodeCounterRef = useRef(INITIAL_NODES.length)
  const connCounterRef = useRef(INITIAL_CONNECTIONS.length)
  const addNodeCountRef = useRef(0)
  const draggingRef = useRef(null)
  const dragStartRef = useRef(null)
  const canvasRef = useRef(null)
  const viewTransformRef = useRef({ x: 0, y: 0, scale: 1 })
  const panningRef = useRef(null)
  const wheelHandlerRef = useRef(null)

  const [viewTransform, setViewTransform] = useState({ x: 0, y: 0, scale: 1 })

  function applyTransform(next) {
    viewTransformRef.current = next
    setViewTransform(next)
  }

  // Converts a screen point (relative to canvasRef rect) to canvas space
  function toCanvas(sx, sy) {
    const { x: tx, y: ty, scale } = viewTransformRef.current
    return { x: (sx - tx) / scale, y: (sy - ty) / scale }
  }

  const connectingFromRef = useRef(null)
  function setConnectingFromSync(val) {
    connectingFromRef.current = val
    setConnectingFrom(val)
  }

  function onNodeMouseDown(e, nodeId) {
    if (e.button !== 0) return
    e.stopPropagation()
    const node = nodes.find(n => n.id === nodeId)
    if (!node || !canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    const cp = toCanvas(e.clientX - rect.left, e.clientY - rect.top)
    dragStartRef.current = { x: e.clientX, y: e.clientY }
    draggingRef.current = {
      nodeId,
      offsetX: cp.x - node.x,
      offsetY: cp.y - node.y,
    }
  }

  function onCanvasMouseDown(e) {
    if (e.button !== 0) return
    if (canvasRef.current) canvasRef.current.style.cursor = 'grabbing'
    panningRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startTx: viewTransformRef.current.x,
      startTy: viewTransformRef.current.y,
    }
  }

  function onCanvasMouseMove(e) {
    if (draggingRef.current && canvasRef.current) {
      const { nodeId, offsetX, offsetY } = draggingRef.current
      const rect = canvasRef.current.getBoundingClientRect()
      const cp = toCanvas(e.clientX - rect.left, e.clientY - rect.top)
      setNodes(prev => prev.map(n =>
        n.id === nodeId
          ? { ...n, x: Math.max(4, cp.x - offsetX), y: Math.max(4, cp.y - offsetY) }
          : n
      ))
    } else if (panningRef.current) {
      const { startX, startY, startTx, startTy } = panningRef.current
      applyTransform({
        x: startTx + e.clientX - startX,
        y: startTy + e.clientY - startY,
        scale: viewTransformRef.current.scale,
      })
    } else if (connectingFromRef.current !== null && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect()
      const cp = toCanvas(e.clientX - rect.left, e.clientY - rect.top)
      setMousePos({ x: cp.x, y: cp.y })
    }
  }

  function onCanvasMouseUp(e) {
    if (canvasRef.current) canvasRef.current.style.cursor = 'grab'
    const dr = draggingRef.current
    const ds = dragStartRef.current
    if (dr && ds) {
      const dx = Math.abs(e.clientX - ds.x)
      const dy = Math.abs(e.clientY - ds.y)
      const { nodeId } = dr
      if (dx < 5 && dy < 5) {
        const cf = connectingFromRef.current
        if (cf !== null && cf !== nodeId) {
          const exists = connections.some(c => c.fromId === cf && c.toId === nodeId)
          if (!exists) {
            connCounterRef.current++
            setConnections(prev => [...prev, { id: connCounterRef.current, fromId: cf, toId: nodeId }])
          }
          setConnectingFromSync(null)
        } else if (cf === nodeId) {
          setConnectingFromSync(null)
        } else {
          const node = nodes.find(n => n.id === nodeId)
          if (node) {
            if (advancedMode) setCodeEditorNode(node)
            else setConfigNode(node)
          }
        }
      }
    }
    panningRef.current = null
    draggingRef.current = null
    dragStartRef.current = null
  }

  // Non-passive wheel handler for zoom (attached via useEffect so we can call preventDefault)
  wheelHandlerRef.current = (e) => {
    e.preventDefault()
    if (!canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1
    const { x: tx, y: ty, scale } = viewTransformRef.current
    const newScale = Math.min(4, Math.max(0.1, scale * factor))
    applyTransform({
      x: mx - (mx - tx) * (newScale / scale),
      y: my - (my - ty) * (newScale / scale),
      scale: newScale,
    })
  }

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    el.style.cursor = 'grab'
    const handler = (e) => wheelHandlerRef.current && wheelHandlerRef.current(e)
    el.addEventListener('wheel', handler, { passive: false })
    return () => el.removeEventListener('wheel', handler, { passive: false })
  }, [])

  function onOutPortMouseDown(e) { e.stopPropagation() }

  function onOutPortClick(e, fromId) {
    e.stopPropagation()
    const next = connectingFromRef.current === fromId ? null : fromId
    setConnectingFromSync(next)
  }

  function onCanvasClick() {
    setSelectedConnId(null)
    setConnectingFromSync(null)
    setCtxMenu(c => ({ ...c, show: false }))
  }

  function openNodeCtx(e, nodeId) {
    e.preventDefault(); e.stopPropagation()
    setCtxMenu({ show: true, x: e.clientX, y: e.clientY, type: 'node', nodeId, cx: 0, cy: 0 })
  }

  function openCanvasCtx(e) {
    e.preventDefault()
    if (!canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    const cp = toCanvas(e.clientX - rect.left, e.clientY - rect.top)
    setCtxMenu({ show: true, x: e.clientX, y: e.clientY, type: 'canvas', nodeId: null, cx: cp.x, cy: cp.y })
  }

  function closeCtx() { setCtxMenu(c => ({ ...c, show: false })) }

  function deleteNode(nodeId) {
    setNodes(prev => prev.filter(n => n.id !== nodeId))
    setConnections(prev => prev.filter(c => c.fromId !== nodeId && c.toId !== nodeId))
    closeCtx()
  }

  function deleteConnection(connId) {
    setConnections(prev => prev.filter(c => c.id !== connId))
    setSelectedConnId(null)
  }

  function addToolNode(tool, atX, atY) {
    nodeCounterRef.current++
    const isGate = tool.toolType === 'and-gate' || tool.toolType === 'or-gate'
    let x, y
    if (atX !== undefined && atY !== undefined) {
      const w = isGate ? GATE_W : NODE_W
      x = Math.max(4, atX - w / 2)
      y = Math.max(4, atY - NODE_H / 2)
    } else {
      addNodeCountRef.current++
      const col = (addNodeCountRef.current - 1) % 3
      const row = Math.floor((addNodeCountRef.current - 1) / 3)
      x = 60 + col * 240
      y = 360 + row * 110
    }
    setNodes(prev => [...prev, {
      id: nodeCounterRef.current,
      label: tool.label,
      sublabel: tool.sublabel,
      x, y,
      type: tool.toolType,
      portLabel: tool.portLabel,
      notebook: null,
      ...(isGate && { nodeWidth: GATE_W }),
    }])
  }

  function onCanvasDragOver(e) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }

  function onCanvasDrop(e) {
    e.preventDefault()
    const raw = e.dataTransfer.getData('application/aurora-tool')
    if (!raw || !canvasRef.current) return
    try {
      const tool = JSON.parse(raw)
      const rect = canvasRef.current.getBoundingClientRect()
      const cp = toCanvas(e.clientX - rect.left, e.clientY - rect.top)
      addToolNode(tool, cp.x, cp.y)
    } catch { /* ignore */ }
  }

  function saveConfig(form) {
    setNodes(prev => prev.map(n => n.id === configNode.id ? { ...n, ...form } : n))
    setConfigNode(null)
  }

  function saveCode(updated) {
    setNodes(prev => prev.map(n => n.id === updated.id ? updated : n))
  }

  const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]))
  const connectingFromNode = connectingFrom !== null ? nodeMap[connectingFrom] : null
  const previewFrom = connectingFromNode ? getOutPort(connectingFromNode) : null

  return (
    <>
      <div className="orchestrator-stage">
        {/* Top toolbar */}
        <div className="stage-toolbar">
          {editingTitle ? (
            <input
              className="pipeline-title-input"
              value={pipelineName}
              autoFocus
              onChange={e => setPipelineName(e.target.value)}
              onBlur={() => setEditingTitle(false)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === 'Escape') setEditingTitle(false) }}
              onClick={e => e.stopPropagation()}
            />
          ) : (
            <span className="pipeline-meta" title="Doppelklick zum Umbenennen"
              onDoubleClick={() => setEditingTitle(true)}>{pipelineName}</span>
          )}

          {advancedMode && (
            <div style={{ fontSize: 12, color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: 6,
              background: 'rgba(0,188,242,0.1)', border: '1px solid rgba(0,188,242,0.3)',
              borderRadius: 6, padding: '3px 10px' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                <path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z" />
              </svg>
              Advanced Mode aktiv — Node klicken öffnet Code-Editor
            </div>
          )}
          {connectingFrom !== null && (
            <div style={{ fontSize: 12, color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent-cyan)', display: 'inline-block' }} />
              Zielknoten klicken zum Verbinden · ESC zum Abbrechen
            </div>
          )}

          <button className="toolbar-action-btn" onClick={() => setSaveDialogOpen(true)}>
            <svg viewBox="0 0 24 24"><path d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z" /></svg>
            Speichern
          </button>
          <button className="toolbar-action-btn btn-run-pipeline">
            <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
            Pipeline ausführen
          </button>
        </div>

        {/* Ribbon tab bar */}
        <div className="ribbon-tab-bar">
          {[
            { id: 'start',      label: 'Start' },
            { id: 'einfügen',   label: 'Einfügen' },
            { id: 'ausführen',  label: 'Ausführen' },
            { id: 'ansicht',    label: 'Ansicht' },
          ].map(t => (
            <button key={t.id}
              className={`ribbon-tab${ribbonTab === t.id ? ' active' : ''}`}
              onClick={() => setRibbonTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Ribbon */}
        <div className="ribbon-bar">
          {ribbonTab === 'start' && TOOLBOX.map((section, si) => (
            <span key={section.title} style={{ display: 'contents' }}>
              {si > 0 && <div className="ribbon-sep" />}
              <div className="ribbon-section">
                <div className="ribbon-items">
                  {section.items.map(tool => (
                    <button
                      key={tool.label}
                      className="ribbon-item"
                      title={`${tool.sublabel} · Ziehen oder klicken`}
                      draggable
                      onDragStart={e => {
                        e.dataTransfer.effectAllowed = 'copy'
                        e.dataTransfer.setData('application/aurora-tool', JSON.stringify(tool))
                      }}
                      onClick={() => addToolNode(tool)}>
                      <ServiceIcon name={tool.label} size={28} />
                      <span>{tool.label}</span>
                    </button>
                  ))}
                  {section.showMoreSources && (
                    <button
                      className="ribbon-item ribbon-item--more"
                      title="Alle Quellen anzeigen"
                      onClick={() => setShowSourcePicker(true)}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10h-4v4h-2v-4H7v-2h4V7h2v4h4v2z" />
                      </svg>
                      <span>Mehr…</span>
                    </button>
                  )}
                </div>
                <div className="ribbon-section-label">{section.title}</div>
              </div>
            </span>
          ))}

          {ribbonTab === 'ausführen' && (<>
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item" style={{ color: '#22c55e' }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                  <span>Ausführen</span>
                </button>
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
                  <span>Pause</span>
                </button>
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12v12H6z" /></svg>
                  <span>Stoppen</span>
                </button>
              </div>
              <div className="ribbon-section-label">Steuerung</div>
            </div>
            <div className="ribbon-sep" />
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7z" />
                  </svg>
                  <span>Planen</span>
                </button>
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M13 2.05v2.02c3.95.49 7 3.85 7 7.93 0 3.21-1.81 6-4.72 7.28L13 17v5l5-3-1.22-1.22C19.91 16.03 22 13.07 22 12c0-5.18-3.95-9.45-9-9.95zM11 2.05C5.95 2.55 2 6.82 2 12c0 1.07 2.09 4.03 5.22 5.78L6 19l5 3v-5l-2.28 2.28C6.81 18 5 15.21 5 12c0-4.08 3.05-7.44 7-7.93V2.05z" />
                  </svg>
                  <span>Trigger</span>
                </button>
              </div>
              <div className="ribbon-section-label">Zeitplan</div>
            </div>
            <div className="ribbon-sep" />
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20 8h-2.81c-.45-.78-1.07-1.45-1.82-1.96L17 4.41 15.59 3l-2.17 2.17C12.96 5.06 12.49 5 12 5c-.49 0-.96.06-1.41.17L8.41 3 7 4.41l1.62 1.63C7.88 6.55 7.26 7.22 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81c1.04 1.79 2.97 3 5.19 3s4.15-1.21 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20V8z" />
                  </svg>
                  <span>Debug</span>
                </button>
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 4l5 2.18V11c0 3.5-2.33 6.79-5 7.93-2.67-1.14-5-4.43-5-7.93V7.18L12 5z" />
                  </svg>
                  <span>Validieren</span>
                </button>
              </div>
              <div className="ribbon-section-label">Diagnose</div>
            </div>
          </>)}

          {ribbonTab === 'einfügen' && (<>
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item" onClick={() => addToolNode({ label: 'Kommentar', sublabel: 'Anmerkung', toolType: 'source', portLabel: '' })}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" /></svg>
                  <span>Kommentar</span>
                </button>
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M3 5H1v16c0 1.1.9 2 2 2h16v-2H3V5zm18-4H7c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V3c0-1.1-.9-2-2-2zm0 16H7V3h14v14z" /></svg>
                  <span>Gruppe</span>
                </button>
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z" /></svg>
                  <span>Verknüpfung</span>
                </button>
              </div>
              <div className="ribbon-section-label">Objekte</div>
            </div>
            <div className="ribbon-sep" />
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" /></svg>
                  <span>Notebook</span>
                </button>
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4c4.42 0 8-.9 8-2s-3.58-2-8-2-8 .9-8 2 3.58 2 8 2zm0 2c-4.42 0-8-.9-8-2v2c0 1.1 3.58 2 8 2s8-.9 8-2V4c0 1.1-3.58 2-8 2z"/></svg>
                  <span>SQL Query</span>
                </button>
              </div>
              <div className="ribbon-section-label">Ressourcen</div>
            </div>
          </>)}

          {ribbonTab === 'ansicht' && (<>
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button
                  className={`ribbon-item${advancedMode ? ' ribbon-item--active' : ''}`}
                  title="Advanced Mode: Klick auf Node öffnet Code-Editor statt Konfiguration"
                  onClick={() => setAdvancedMode(v => !v)}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z" />
                  </svg>
                  <span>Advanced Mode</span>
                </button>
              </div>
              <div className="ribbon-section-label">Modus</div>
            </div>
            <div className="ribbon-sep" />
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" /></svg>
                  <span>Suchen</span>
                </button>
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6z" /></svg>
                  <span>Fokus</span>
                </button>
              </div>
              <div className="ribbon-section-label">Navigation</div>
            </div>
            <div className="ribbon-sep" />
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 9l-1.5-1.5 2-2-1-1-2 2-1.5-1.5-1 2.82L13.68 10 15.5 9zm-7 6l1.5 1.5-2 2 1 1 2-2 1.5 1.5 1-2.82L10.32 14 8.5 15zM6 2v6H2v14h14v-6h4V2H6zm-2 18V10h10v10H4zm14-8h-2V4H8V2h10v10z" /></svg>
                  <span>Auto-Layout</span>
                </button>
                <button className="ribbon-item">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1 0-2 .9-2 2v3.01c0 .72.43 1.34 1 1.72V20c0 1.1 1.1 2 2 2h14c.9 0 2-.9 2-2V8.72c.57-.38 1-1 1-1.72V4c0-1.1-.9-2-2-2zm-5 12H9v-2h6v2zm3-4H6V8h12v2z" /></svg>
                  <span>Raster</span>
                </button>
              </div>
              <div className="ribbon-section-label">Layout</div>
            </div>
          </>)}
        </div>

        {/* Canvas */}
        <div
          className={`canvas-area${connectingFrom !== null ? ' connecting-mode' : ''}`}
          ref={canvasRef}
          style={{
            backgroundSize: `${24 * viewTransform.scale}px ${24 * viewTransform.scale}px`,
            backgroundPosition: `${viewTransform.x}px ${viewTransform.y}px`,
          }}
          onMouseDown={onCanvasMouseDown}
          onMouseMove={onCanvasMouseMove}
          onMouseUp={onCanvasMouseUp}
          onClick={onCanvasClick}
          onContextMenu={openCanvasCtx}
          onDragOver={onCanvasDragOver}
          onDrop={onCanvasDrop}
          onKeyDown={e => {
            if (e.key === 'Escape') { setConnectingFromSync(null); closeCtx() }
            if ((e.ctrlKey || e.metaKey) && e.key === '0') {
              e.preventDefault()
              applyTransform({ x: 0, y: 0, scale: 1 })
            }
          }}
          tabIndex={-1}
        >
          {/* Transform layer — all canvas content sits here so it zooms/pans together */}
          <div style={{
            position: 'absolute', inset: 0,
            transform: `translate(${viewTransform.x}px,${viewTransform.y}px) scale(${viewTransform.scale})`,
            transformOrigin: '0 0',
          }}>
            <svg className="connection-layer" style={{ overflow: 'visible' }}>
              {connections.map(conn => {
                const from = nodeMap[conn.fromId]
                const to   = nodeMap[conn.toId]
                if (!from || !to) return null
                const fromPt = getOutPort(from)
                const toPt   = getInPort(to)
                const midX   = (fromPt.x + toPt.x) / 2
                const midY   = (fromPt.y + toPt.y) / 2
                const d      = makeBezier(fromPt, toPt)
                const isSel  = selectedConnId === conn.id
                return (
                  <g key={conn.id}>
                    <path d={d} fill="none" stroke="transparent" strokeWidth={18}
                      style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                      onClick={e => { e.stopPropagation(); setSelectedConnId(conn.id) }} />
                    <path d={d} fill="none"
                      stroke={isSel ? 'var(--accent-cyan)' : 'rgba(140,150,168,0.5)'}
                      strokeWidth={isSel ? 2.5 : 1.5}
                      strokeDasharray={isSel ? 'none' : '7,5'}
                      style={{ pointerEvents: 'none', transition: 'stroke 0.15s' }} />
                    {isSel && (
                      <g transform={`translate(${midX},${midY})`}
                        style={{ pointerEvents: 'all', cursor: 'pointer' }}
                        onClick={e => { e.stopPropagation(); deleteConnection(conn.id) }}>
                        <circle r="11" fill="var(--error-color)" />
                        <text x="0" y="5" textAnchor="middle" fill="white" fontSize="15" fontWeight="bold"
                          style={{ fontFamily: 'system-ui', userSelect: 'none' }}>×</text>
                      </g>
                    )}
                  </g>
                )
              })}
              {previewFrom && (
                <path
                  d={makeBezier(previewFrom, mousePos)}
                  fill="none" stroke="var(--accent-cyan)" strokeWidth="2"
                  strokeDasharray="8,4" opacity="0.7"
                  style={{ pointerEvents: 'none' }} />
              )}
            </svg>

            {nodes.map(node => {
              const color  = TYPE_COLORS[node.type] || TYPE_COLORS.transform
              const isSource = connectingFrom === node.id
              const isGate   = node.type === 'and-gate' || node.type === 'or-gate'
              return (
                <div key={node.id}
                  className={`canvas-node${isGate ? ' canvas-node--gate' : ''}`}
                  style={{ left: node.x, top: node.y, borderLeftColor: color, userSelect: 'none' }}
                  onMouseDown={e => onNodeMouseDown(e, node.id)}
                  onContextMenu={e => openNodeCtx(e, node.id)}>

                {isGate ? (
                  <div className="gate-node-body">
                    <ServiceIcon name={node.label} size={22} />
                    <span className="gate-node-label" style={{ color }}>{node.label}</span>
                  </div>
                ) : (
                  <>
                    <div className="node-header">
                      <ServiceIcon name={node.label} size={18} fallbackColor={color} />
                      <span style={{ color: 'var(--text-main)' }}>{node.label}</span>
                    </div>
                    <div className="node-desc">{node.sublabel}</div>
                    {node.notebook && (
                      <div className="node-notebook-badge" style={{ color }}>
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
                        </svg>
                        {node.notebook}
                      </div>
                    )}
                  </>
                )}

                <div
                  className={`node-connector-out${isSource ? ' active-source' : ''}`}
                  title={isSource ? 'Verbindung aktiv – Ziel klicken' : 'Verbindung starten'}
                  style={{ background: isSource ? 'var(--accent-cyan)' : color }}
                  onMouseDown={onOutPortMouseDown}
                  onClick={e => onOutPortClick(e, node.id)}
                />
              </div>
            )
            })}
          </div>{/* /transform layer */}

          {/* Zoom controls */}
          <div className="canvas-zoom-controls">
            <button className="czc-btn" title="Rauszoomen" onClick={e => { e.stopPropagation(); const { x: tx, y: ty, scale } = viewTransformRef.current; const mx = canvasRef.current ? canvasRef.current.offsetWidth / 2 : 0; const my = canvasRef.current ? canvasRef.current.offsetHeight / 2 : 0; const ns = Math.max(0.1, scale / 1.25); applyTransform({ x: mx - (mx - tx) * (ns / scale), y: my - (my - ty) * (ns / scale), scale: ns }) }}>−</button>
            <span className="czc-pct" title="Strg+0 zum Zurücksetzen" onClick={e => { e.stopPropagation(); applyTransform({ x: 0, y: 0, scale: 1 }) }}>{Math.round(viewTransform.scale * 100)}%</span>
            <button className="czc-btn" title="Reinzoomen" onClick={e => { e.stopPropagation(); const { x: tx, y: ty, scale } = viewTransformRef.current; const mx = canvasRef.current ? canvasRef.current.offsetWidth / 2 : 0; const my = canvasRef.current ? canvasRef.current.offsetHeight / 2 : 0; const ns = Math.min(4, scale * 1.25); applyTransform({ x: mx - (mx - tx) * (ns / scale), y: my - (my - ty) * (ns / scale), scale: ns }) }}>+</button>
          </div>
        </div>{/* /canvas-area */}
      </div>

      {/* Modals */}
      {configNode && (
        <NodeConfigModal
          key={configNode.id}
          node={configNode}
          onClose={() => setConfigNode(null)}
          onSave={saveConfig}
        />
      )}
      {codeEditorNode && (
        <CodeEditorModal
          key={`code-${codeEditorNode.id}`}
          node={codeEditorNode}
          onClose={() => setCodeEditorNode(null)}
          onSave={saveCode}
        />
      )}
      {saveDialogOpen && (
        <SaveDialog
          pipelineName={pipelineName}
          onClose={() => setSaveDialogOpen(false)}
          onSave={() => setSaveDialogOpen(false)}
        />
      )}
      {showSourcePicker && (
        <SourcePickerModal
          onClose={() => setShowSourcePicker(false)}
          onAdd={addToolNode}
        />
      )}

      {/* Canvas / Node context menu */}
      {ctxMenu.show && (
        <div className="context-menu" style={{ left: ctxMenu.x, top: ctxMenu.y }}
          onClick={e => e.stopPropagation()}>
          {ctxMenu.type === 'node' ? (
            <>
              <div className="context-menu-item" onClick={() => {
                const n = nodes.find(n => n.id === ctxMenu.nodeId)
                if (n) { setConfigNode(n); closeCtx() }
              }}>
                <svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94L14.4 2.81c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41L9.25 5.35C8.66 5.59 8.12 5.92 7.63 6.29L5.24 5.33c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.22-.07.47.12.61l2.03 1.58c-.05.3-.07.62-.07.94s.02.64.07.94L2.86 14.52c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.03-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" /></svg>
                Konfigurieren
              </div>
              <div className="context-menu-item" onClick={() => {
                const n = nodes.find(n => n.id === ctxMenu.nodeId)
                if (n) { setCodeEditorNode(n); closeCtx() }
              }}>
                <svg viewBox="0 0 24 24"><path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z" /></svg>
                Advanced Mode — Code bearbeiten
              </div>
              <div className="context-menu-separator" />
              <div className="context-menu-item danger" onClick={() => deleteNode(ctxMenu.nodeId)}>
                <svg viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" /></svg>
                Node löschen
              </div>
            </>
          ) : (
            <>
              <div className="context-menu-header">Neu hinzufügen</div>
              <div className="context-menu-item" onClick={() => { setShowSourcePicker(true); closeCtx() }}>
                <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10h-4v4h-2v-4H7v-2h4V7h2v4h4v2z" /></svg>
                Quelle hinzufügen…
              </div>
              {[
                { label: 'Spark ETL', toolType: 'transform', sublabel: 'PySpark Notebook', portLabel: 'PySpark' },
                { label: 'SQL Query', toolType: 'transform', sublabel: 'SparkSQL',          portLabel: 'SparkSQL' },
                { label: 'AND',       toolType: 'and-gate',  sublabel: 'Alle Pfade aktiv',  portLabel: 'AND-Gatter' },
                { label: 'OR',        toolType: 'or-gate',   sublabel: 'Min. ein Pfad',     portLabel: 'OR-Gatter' },
              ].map(tool => (
                <div key={tool.label} className="context-menu-item"
                  onClick={() => { addToolNode(tool, ctxMenu.cx, ctxMenu.cy); closeCtx() }}>
                  <ServiceIcon name={tool.label} size={14} />
                  {tool.label === 'AND' ? 'AND-Gatter' : tool.label === 'OR' ? 'OR-Gatter' : tool.label}
                </div>
              ))}
              <div className="context-menu-separator" />
              {[
                { label: 'Delta Lake', toolType: 'storage', sublabel: 'ACID Storage', portLabel: 'Delta' },
                { label: 'Webhook',    toolType: 'sink',    sublabel: 'HTTP Push',    portLabel: 'REST'  },
              ].map(tool => (
                <div key={tool.label} className="context-menu-item"
                  onClick={() => { addToolNode(tool, ctxMenu.cx, ctxMenu.cy); closeCtx() }}>
                  <ServiceIcon name={tool.label} size={14} />
                  {tool.label}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </>
  )
}
