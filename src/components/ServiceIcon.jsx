// Logos der angebundenen Dienste. Herkunft und Lizenzen: assets/logos/README.md
const FILES = import.meta.glob('../../assets/logos/*.svg', { eager: true, query: '?url', import: 'default' })

const LOGOS = {
  'ADLS Gen2': 'azure',
  'Amazon Redshift': 'redshift',
  'Amazon S3': 's3',
  'Apache Kafka': 'kafka',
  'AWS Kinesis': 'kinesis',
  'Azure Databricks': 'databricks',
  'Azure Event Hubs': 'azure',
  'Azure SQL': 'azuresql',
  'Azure Synapse': 'azure',
  BigQuery: 'bigquery',
  Cassandra: 'cassandra',
  'Cosmos DB': 'azure',
  CouchDB: 'couchdb',
  Databricks: 'databricks',
  Dataverse: 'microsoft',
  'Dynamics 365': 'microsoft',
  DynamoDB: 'dynamodb',
  Elasticsearch: 'elasticsearch',
  Firestore: 'firebase',
  GitHub: 'github',
  'Google Pub/Sub': 'pubsub',
  GraphQL: 'graphql',
  HubSpot: 'hubspot',
  Jira: 'jira',
  Kafka: 'kafka',
  Looker: 'looker',
  MariaDB: 'mariadb',
  'Microsoft Fabric': 'fabric',
  MongoDB: 'mongodb',
  'MongoDB Atlas': 'mongodb',
  MQTT: 'mqtt',
  'MS Dynamics AX': 'microsoft',
  MySQL: 'mysql',
  'MySQL DB': 'mysql',
  Neo4j: 'neo4j',
  OneDrive: 'onedrive',
  Oracle: 'oracle',
  'Oracle EBS': 'oracle',
  PostgreSQL: 'postgresql',
  'Power BI Dataflows': 'powerbi',
  PowerBI: 'powerbi',
  'Qlik Sense': 'qlik',
  RabbitMQ: 'rabbitmq',
  Redis: 'redis',
  'S3 Bucket': 's3',
  Salesforce: 'salesforce',
  'SAP BW': 'sap',
  'SAP ECC': 'sap',
  'SAP HANA': 'sap',
  'SAP S/4HANA': 'sap',
  ServiceNow: 'servicenow',
  'SharePoint Files': 'microsoft',
  Snowflake: 'snowflake',
  'Spark ETL': 'spark',
  'SQL Server': 'sqlserver',
  SQLite: 'sqlite',
  Teradata: 'teradata',
  Webhook: 'webhook',
  Zendesk: 'zendesk',
}

// Eigene Zeichen für alles, was keine Marke ist
function RestApiIcon({ s = 28 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28">
      <rect x="2" y="2" width="24" height="24" rx="5" fill="#22C55E" />
      <text x="14" y="12" textAnchor="middle" fill="white" fontSize="6.5" fontWeight="800" fontFamily="Consolas,monospace">{'</>'}</text>
      <text x="14" y="21" textAnchor="middle" fill="white" fontSize="5.5" fontWeight="700" fontFamily="Arial,sans-serif">REST</text>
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

const SYMBOLS = {
  'REST API': RestApiIcon,
  'ML Model': MLIcon,
  'SQL Query': SQLQueryIcon,
  'Delta Lake': DeltaIcon,
  AND: AndGateIcon,
  OR: OrGateIcon,
}

export default function ServiceIcon({ name, size = 28, fallbackColor = '#6366F1' }) {
  const logo = FILES[`../../assets/logos/${LOGOS[name]}.svg`]
  if (logo) return <img className="service-logo" src={logo} width={size} height={size} alt="" draggable={false} style={{ '--size': `${size}px` }} />
  const Symbol = SYMBOLS[name]
  return Symbol ? <Symbol s={size} /> : <GenericIcon s={size} label={name} bg={fallbackColor} />
}
