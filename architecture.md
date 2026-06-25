# AuroraData — Backend Architecture Specification

> **Version:** 1.0 · **Author:** Architecture Team · **Status:** Approved
> **Stack:** Kotlin 2.1 · Spring Boot 3.3 · PostgreSQL 16 · Apache Kafka 3.7 · Redis 7.2 · MinIO · Kubernetes

---

## Table of Contents

1. [Architecture Decision Records](#1-architecture-decision-records)
2. [System Context (C4 Level 1)](#2-system-context-c4-level-1)
3. [Container Diagram (C4 Level 2)](#3-container-diagram-c4-level-2)
4. [Module Breakdown (C4 Level 3)](#4-module-breakdown-c4-level-3)
5. [Gradle Project Structure](#5-gradle-project-structure)
6. [Domain Model & Database Schema](#6-domain-model--database-schema)
7. [REST API Specification](#7-rest-api-specification)
8. [Event Architecture (Kafka)](#8-event-architecture-kafka)
9. [Key Sequence Diagrams](#9-key-sequence-diagrams)
10. [Security Architecture](#10-security-architecture)
11. [Resilience & Error Handling](#11-resilience--error-handling)
12. [Caching Strategy](#12-caching-strategy)
13. [Observability Stack](#13-observability-stack)
14. [Testing Strategy](#14-testing-strategy)
15. [Deployment Architecture](#15-deployment-architecture)

---

## 1. Architecture Decision Records

### ADR-001 — Modular Monolith over Microservices

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Ship as a single Spring Boot JAR composed of isolated domain modules |
| **Rationale** | Lower operational complexity at the current team size; shared ACID transactions for cross-domain writes (e.g. create pipeline + default run config); no network latency between modules; modules are already isolated so extraction is possible per domain when throughput demands it |
| **Rejected** | Pure microservices — premature operational overhead; distributed transaction complexity not justified yet |
| **Consequences** | Cannot scale individual modules independently (acceptable); must enforce module boundaries via ArchUnit tests |

### ADR-002 — Kotlin 2.x + Spring Boot 3.3

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Kotlin as primary language, Spring Boot 3.3.x on JDK 21 |
| **Rationale** | Null safety eliminates entire NPE class; data classes eliminate boilerplate; coroutines for non-blocking I/O; sealed classes for exhaustive domain event handling; Spring ecosystem maturity (Security, Data, WebSocket, Actuator); JDK 21 virtual threads (Project Loom) enable high concurrency without reactive complexity |
| **Consequences** | Team must know Kotlin; some Java libraries require minor interop adapters |

### ADR-003 — Vertical Slice Architecture Within Modules

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Each module is organized by feature/operation, not by layer (no global `controllers/`, `services/`, `repositories/` packages) |
| **Rationale** | A feature change touches one package, not five; aligns with DDD aggregate boundaries; easier onboarding ("find everything about pipelines in `aurora-pipeline/`") |
| **Consequences** | Some duplication of utility code (mitigated by `aurora-common`) |

### ADR-004 — One PostgreSQL Schema Per Domain Module

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | All domain state in PostgreSQL 16, one Postgres schema per module (`pipeline`, `sql`, `storage`, `catalog`, `compute`, `notebook`, `auth`) |
| **Rationale** | ACID guarantees; no cross-schema FK constraints enforces module isolation at the DB level; single DB simplifies operations; schema-per-module is the migration path toward separate databases later |
| **Consequences** | No cross-schema JOINs — read models must be maintained explicitly; migrations via Flyway with per-module prefix |

### ADR-005 — Kafka for All Async Communication

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Apache Kafka as the single async message bus |
| **Rationale** | Durable event log enables replay (re-build a lost read model); consumer groups allow multiple subscribers per topic; foundation for the audit trail (immutable append-only); decouples pipeline execution from API response cycle |
| **Rejected** | RabbitMQ — not a durable log; in-memory `ApplicationEvent` — lost on restart |
| **Consequences** | Operational overhead (mitigated by Strimzi on Kubernetes); eventual consistency on read models |

### ADR-006 — CQRS for Read-Heavy Domains

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Catalog and Pipeline run status use separate read models (denormalized projections in PostgreSQL + Redis) |
| **Rationale** | Catalog queries are complex multi-join reads that should not affect write performance; pipeline run status is polled frequently from UI |
| **Consequences** | Eventual consistency; projection rebuild job needed |

### ADR-007 — Strategy Pattern for Warehouse Adapters

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Each warehouse type (Databricks, Snowflake, PostgreSQL, generic JDBC) is a separate adapter behind a `WarehouseAdapter` interface |
| **Rationale** | Adding a new warehouse type does not touch existing code; connection management, dialect quirks, and auth methods isolated per adapter |
| **Consequences** | Adapter interface must remain stable; breaking changes require version bump |

---

## 2. System Context (C4 Level 1)

```mermaid
C4Context
    title AuroraData — System Context

    Person(user, "Data Engineer / Analyst", "Uses AuroraData to build pipelines, run SQL, manage files, and explore the catalog")
    Person(admin, "Platform Admin", "Configures warehouses, manages compute clusters, sets up RBAC roles")

    System(aurora, "AuroraData Platform", "React SPA + Spring Boot backend providing pipeline editing, SQL execution, file management, catalog, compute management")

    System_Ext(idp, "Identity Provider", "Keycloak or Microsoft Entra ID — issues JWT access tokens via OAuth2/OIDC")
    System_Ext(databricks, "Databricks", "Managed Spark / Delta Lake")
    System_Ext(snowflake, "Snowflake", "Cloud data warehouse")
    System_Ext(s3, "Object Storage", "AWS S3 or self-hosted MinIO — stores files, notebooks, pipeline artifacts, execution logs")
    System_Ext(smtp, "Email / Notification Service", "Pipeline failure alerts, sharing notifications")

    Rel(user, aurora, "Uses", "HTTPS / WSS")
    Rel(admin, aurora, "Administers", "HTTPS")
    Rel(aurora, idp, "Validates JWT tokens", "HTTPS OIDC")
    Rel(aurora, databricks, "Submits Spark jobs, queries", "REST / JDBC")
    Rel(aurora, snowflake, "Executes SQL queries", "JDBC / REST")
    Rel(aurora, s3, "Stores and retrieves files", "S3 API")
    Rel(aurora, smtp, "Sends alerts", "SMTP / Webhook")
```

---

## 3. Container Diagram (C4 Level 2)

```mermaid
graph TB
    subgraph browser["Browser"]
        SPA["AuroraData SPA\n(React + Vite)"]
    end

    subgraph backend["aurora-backend  —  Spring Boot 3.3 / JDK 21 / Kotlin 2.1"]
        direction TB

        subgraph api_layer["API Layer"]
            REST["REST Controllers\n/api/v1/**\nSpring MVC"]
            WS["WebSocket (STOMP)\n/ws/**\nSpring WebSocket"]
            SSE["SSE Endpoints\n/api/v1/runs/*/logs\n/api/v1/sql/*/stream"]
            SEC["Security Filter Chain\nSpring Security OAuth2\nJWT Resource Server"]
        end

        subgraph domain["Domain Modules"]
            PIPE["aurora-pipeline\nDAG model, execution,\nscheduler, Spark bridge"]
            SQL["aurora-sql\nQuery executor,\nwarehouse adapters,\nresult streaming"]
            FILE["aurora-storage\nVirtual FS, multipart\nupload/download, S3"]
            CAT["aurora-catalog\nSchema registry,\nIceberg adapter,\ncatalog sync"]
            COMP["aurora-compute\nCluster lifecycle,\nhealth checks,\ncost tracking"]
            NB["aurora-notebook\nNotebook CRUD,\ncell execution,\nkernel sessions"]
        end

        subgraph cross_cut["Cross-Cutting"]
            AUTH_MOD["aurora-auth\nRBAC, JWT claims,\nmethod security"]
            COMMON["aurora-common\nDTOs, domain events,\naudit base, exceptions"]
        end
    end

    subgraph infra["Infrastructure"]
        PG[("PostgreSQL 16\n7 schemas\none per module")]
        KAFKA["Apache Kafka 3.7\n6 topics\nStrimzi on K8s"]
        REDIS[("Redis 7.2\nSessions, cache,\nrate limiting,\nidempotency keys")]
        MINIO[("MinIO\nS3-compatible\nfiles · notebooks\nartifacts · logs")]
    end

    subgraph external["External Services"]
        IDP["Keycloak / Entra ID\nOAuth2 / OIDC"]
        SPARK["Apache Spark\n(spark-on-k8s)"]
        DBX["Databricks\nREST + JDBC"]
        SNOW["Snowflake JDBC"]
        SMTP["Email / Webhooks"]
    end

    SPA -- "HTTPS REST" --> REST
    SPA -- "WSS" --> WS
    SPA -- "HTTP/SSE" --> SSE

    REST --> SEC
    WS --> SEC
    SSE --> SEC

    SEC --> AUTH_MOD
    SEC --> PIPE
    SEC --> SQL
    SEC --> FILE
    SEC --> CAT
    SEC --> COMP
    SEC --> NB

    PIPE --> KAFKA
    SQL --> KAFKA
    COMP --> KAFKA
    NB --> KAFKA
    KAFKA --> PIPE
    KAFKA --> NB

    PIPE --- PG
    SQL --- PG
    FILE --- PG
    CAT --- PG
    COMP --- PG
    NB --- PG
    AUTH_MOD --- PG

    FILE --- MINIO
    NB --- MINIO
    PIPE --- MINIO

    SEC --- REDIS
    REST --- REDIS

    PIPE --- SPARK
    NB --- SPARK
    SQL --- DBX
    SQL --- SNOW

    SEC --> IDP
    PIPE --> SMTP
```

---

## 4. Module Breakdown (C4 Level 3)

### 4.1 aurora-pipeline

```mermaid
graph TB
    subgraph pipeline_module["aurora-pipeline"]
        PC["PipelineController\nREST CRUD for pipelines\nand runs"]
        PRC["RunProgressController\nWebSocket STOMP\n/ws/runs/{runId}"]
        PS["PipelineService\nCreate, update, validate DAG\nversion conflict detection"]
        PES["PipelineExecutionService\nSubmit run, cancel,\nstate machine transitions"]
        NET["NodeExecutionTracker\nConsumes node events\nfrom Kafka, updates DB"]
        SBR["SparkJobBridge\nBuilds Spark submit args\nfrom pipeline graph JSON"]
        PP["PipelineProducer\nKafka: pipeline.events"]
        PC_["PipelineConsumer\nKafka: pipeline.events\n(node completion callbacks)"]
        PR[("pipeline schema\nPostgreSQL")]
        SCHED["SchedulerService\n@Scheduled triggers\nfor cron pipelines"]
    end

    PC --> PS
    PC --> PES
    PES --> SBR
    PES --> PP
    SBR -- "spark-submit REST" --> Spark
    PC_ --> NET
    NET --> PR
    PS --> PR
    PES --> PR
    PRC -- "broadcasts via\nSimpMessagingTemplate" --> WS_CLIENT
    NET --> PRC
    SCHED --> PES
```

**Responsibilities:**
- CRUD for `Pipeline` and its node graph (stored as `JSONB` — avoids rigid schema for evolving node types)
- State machine: `QUEUED → RUNNING → COMPLETED | FAILED | CANCELLED`
- Validates DAG for cycles before saving (topological sort)
- Submits jobs to Spark via REST API (`/api/v1/applications`) — fire-and-forget, result comes via Kafka
- Broadcasts node-level progress to connected WebSocket clients in real time
- Cron-based scheduling: `@Scheduled` polls `pipelines` where `next_run_at <= now()`

---

### 4.2 aurora-sql

```mermaid
graph TB
    subgraph sql_module["aurora-sql"]
        SC["SqlController\nPOST /sql/execute\nGET /sql/history"]
        WC["WarehouseController\nCRUD warehouses\nGET /warehouses/{id}/test"]
        SES["SqlExecutionService\nAsync query dispatch\nSSE result streaming"]
        QHS["QueryHistoryService\nPersist, paginate,\nsearch query history"]
        CPM["ConnectionPoolManager\nOne HikariCP pool\nper warehouse config"]
        WR["WarehouseRegistry\nLoads adapters by type\nfrom Spring context"]
        DBA["DatabricksAdapter\nimplements WarehouseAdapter"]
        SNA["SnowflakeAdapter\nimplements WarehouseAdapter"]
        JA["JdbcGenericAdapter\nimplements WarehouseAdapter"]
        SQP["SqlProducer\nKafka: sql.jobs"]
        SR[("sql schema\nPostgreSQL")]
    end

    SC --> SES
    SC --> QHS
    WC --> CPM
    SES --> WR
    WR --> DBA
    WR --> SNA
    WR --> JA
    DBA --> CPM
    SNA --> CPM
    JA --> CPM
    SES --> QHS
    SES --> SQP
    QHS --> SR
    CPM --> SR
```

**WarehouseAdapter interface (Kotlin):**
```kotlin
interface WarehouseAdapter {
    val type: WarehouseType
    fun connect(config: WarehouseConfig): Connection
    fun executeQuery(conn: Connection, sql: String): Flow<ResultRow>
    fun testConnection(config: WarehouseConfig): ConnectionTestResult
    fun getDialect(): SqlDialect
}
```

**Connection pool isolation:** Each warehouse config entry gets its own `HikariDataSource`. Pool is created lazily on first use and cached in a `ConcurrentHashMap<UUID, HikariDataSource>`. On warehouse config update, the old pool is evicted and closed.

**Result streaming:** `SqlExecutionService.executeStreaming()` returns a Kotlin `Flow<ResultRow>`. The SSE endpoint collects from this flow and writes `text/event-stream` chunks. Rows are batched in groups of 500 before sending to reduce HTTP overhead.

---

### 4.3 aurora-storage

```mermaid
graph TB
    subgraph storage_module["aurora-storage"]
        FC["FileController\nGET /files\nPOST /files/upload\nGET /files/{id}/download\nDELETE /files/{id}"]
        FTS["FileTreeService\nVirtual FS navigation\npath resolution"]
        FUS["FileUploadService\nMultipart handling\nS3 multipart for >5MB\nchecksum validation"]
        FDS["FileDownloadService\nPresigned URL for large files\ndirect proxy for small"]
        S3C["S3Client\nAWS SDK v2\nMinIO endpoint\nSigV4 auth"]
        FR[("storage schema\nPostgreSQL\nfile_nodes tree")]
    end

    FC --> FTS
    FC --> FUS
    FC --> FDS
    FUS --> S3C
    FDS --> S3C
    FTS --> FR
    FUS --> FR
    FDS --> FR
```

**FileNode tree:** Self-referential table with `parent_id`. Navigation uses a recursive CTE:
```sql
WITH RECURSIVE tree AS (
  SELECT * FROM storage.file_nodes WHERE id = :rootId
  UNION ALL
  SELECT fn.* FROM storage.file_nodes fn JOIN tree t ON fn.parent_id = t.id
)
SELECT * FROM tree;
```

**Upload strategy:**
- Files ≤ 5 MB: single `PutObject` call
- Files > 5 MB: S3 multipart upload (`CreateMultipartUpload` → N × `UploadPart` → `CompleteMultipartUpload`)
- Checksum: SHA-256 computed client-side, sent as `X-Checksum` header, verified server-side before persisting the `file_nodes` row

---

### 4.4 aurora-catalog

```mermaid
graph TB
    subgraph catalog_module["aurora-catalog"]
        CC["CatalogController\nGET /catalog/databases\nGET /catalog/tables/{id}\nPOST /catalog/sync"]
        CQS["CatalogQueryService\nRead-optimized queries\nagainst read model"]
        CSY["CatalogSyncService\nPolls warehouses\nfor schema changes\n@Scheduled every 6h"]
        LIN["LineageService\nBuilds column lineage\ngraph from query history"]
        IA["IcebergAdapter\nOptional — connects to\nIceberg REST Catalog"]
        CR[("catalog schema\nPostgreSQL\nread model tables")]
    end

    CC --> CQS
    CC --> CSY
    CC --> LIN
    CSY --> IA
    CQS --> CR
    CSY --> CR
    LIN --> CR
```

---

### 4.5 aurora-compute

```mermaid
graph TB
    subgraph compute_module["aurora-compute"]
        CMC["ComputeController\nCRUD clusters\nstart / stop / status"]
        CLS["ClusterService\nLifecycle management\nprovider API calls"]
        HCS["HealthCheckService\n@Scheduled every 30s\nping all active clusters"]
        CTS["CostTrackingService\nPoll usage APIs\nstore cost records"]
        DBA["DatabricksClusterAdapter"]
        SPA["SparkK8sAdapter"]
        CMP["ComputeProducer\nKafka: compute.state"]
        CR[("compute schema\nPostgreSQL")]
    end

    CMC --> CLS
    CLS --> DBA
    CLS --> SPA
    HCS --> CLS
    HCS --> CMP
    CTS --> CR
    CLS --> CR
```

---

### 4.6 aurora-notebook

```mermaid
graph TB
    subgraph notebook_module["aurora-notebook"]
        NC["NotebookController\nCRUD notebooks\nPOST /cells/{id}/execute"]
        NWC["NotebookKernelController\nWebSocket /ws/notebooks/{id}/kernel"]
        NBS["NotebookService\nNotebook + cell CRUD\nautosave on cell change"]
        KSM["KernelSessionManager\nOne SparkSession\nper notebook (lazy)"]
        CES["CellExecutionService\nSubmit code to kernel\nstream stdout/stderr/result"]
        NKC["NotebookConsumer\nKafka: notebook.output\nfan-out to WS clients"]
        NKP["NotebookProducer\nKafka: notebook.output"]
        NR[("notebook schema\nPostgreSQL")]
        MINIO_NB[("MinIO\nnotebook .ipynb files\noutput artifacts")]
    end

    NC --> NBS
    NC --> CES
    NWC --> KSM
    CES --> KSM
    KSM -- "Spark REST submit" --> Spark
    Spark -- "stdout/stderr stream" --> NKP
    NKP --> Kafka
    Kafka --> NKC
    NKC --> NWC
    NBS --> NR
    NBS --> MINIO_NB
    CES --> NR
```

---

## 5. Gradle Project Structure

```
aurora-backend/
├── settings.gradle.kts
├── build.gradle.kts                   # root: allprojects config
├── gradle/
│   └── libs.versions.toml             # version catalog
│
├── aurora-api/                        # Spring Boot entrypoint — thin shell
│   ├── build.gradle.kts
│   └── src/main/kotlin/com/auroradata/
│       ├── AuroraApplication.kt       # @SpringBootApplication
│       └── config/
│           ├── SecurityConfig.kt      # global filter chain
│           ├── WebSocketConfig.kt     # STOMP broker config
│           └── OpenApiConfig.kt       # springdoc bean
│
├── aurora-auth/
│   └── src/main/kotlin/com/auroradata/auth/
│       ├── JwtClaimsExtractor.kt      # maps JWT claims → AuroraUser
│       ├── RbacAuthorizationManager.kt
│       └── AuditInterceptor.kt        # publishes audit events
│
├── aurora-pipeline/
│   └── src/main/kotlin/com/auroradata/pipeline/
│       ├── domain/
│       │   ├── Pipeline.kt            # @Entity
│       │   ├── PipelineRun.kt         # @Entity
│       │   ├── NodeExecution.kt       # @Entity
│       │   ├── RunStatus.kt           # sealed class / enum
│       │   └── PipelineGraph.kt       # value object, DAG validation
│       ├── repository/
│       │   ├── PipelineRepository.kt  # JpaRepository<Pipeline, UUID>
│       │   └── PipelineRunRepository.kt
│       ├── service/
│       │   ├── PipelineService.kt
│       │   ├── PipelineExecutionService.kt
│       │   ├── SparkJobBridge.kt
│       │   └── NodeExecutionTracker.kt
│       ├── messaging/
│       │   ├── PipelineEventProducer.kt
│       │   └── PipelineEventConsumer.kt
│       ├── api/
│       │   ├── PipelineController.kt
│       │   └── RunProgressController.kt
│       └── config/
│           └── PipelineModuleConfig.kt
│
├── aurora-sql/                        # (same vertical slice structure)
├── aurora-storage/
├── aurora-catalog/
├── aurora-compute/
├── aurora-notebook/
│
└── aurora-common/
    └── src/main/kotlin/com/auroradata/common/
        ├── domain/
        │   ├── AuditableEntity.kt     # base @MappedSuperclass
        │   └── DomainEvent.kt         # sealed base class
        ├── exception/
        │   ├── AuroraException.kt
        │   ├── NotFoundException.kt
        │   ├── ValidationException.kt
        │   └── ConflictException.kt
        ├── api/
        │   ├── PagedResponse.kt       # wrapper for paginated lists
        │   ├── ErrorResponse.kt       # RFC 7807 problem detail
        │   └── GlobalExceptionHandler.kt
        └── util/
            ├── UuidGenerator.kt
            └── JsonUtils.kt
```

**`libs.versions.toml` (excerpt):**
```toml
[versions]
kotlin = "2.1.0"
spring-boot = "3.3.4"
spring-dependency-management = "1.1.6"
coroutines = "1.8.1"
kafka = "3.7.1"
resilience4j = "2.2.0"
testcontainers = "1.20.1"
archunit = "1.3.0"
flyway = "10.15.0"
awssdk = "2.26.0"

[libraries]
spring-boot-web          = { module = "org.springframework.boot:spring-boot-starter-web" }
spring-boot-security     = { module = "org.springframework.boot:spring-boot-starter-security" }
spring-boot-oauth2       = { module = "org.springframework.boot:spring-boot-starter-oauth2-resource-server" }
spring-boot-data-jpa     = { module = "org.springframework.boot:spring-boot-starter-data-jpa" }
spring-boot-websocket    = { module = "org.springframework.boot:spring-boot-starter-websocket" }
spring-boot-redis        = { module = "org.springframework.boot:spring-boot-starter-data-redis" }
spring-boot-actuator     = { module = "org.springframework.boot:spring-boot-starter-actuator" }
spring-kafka             = { module = "org.springframework.kafka:spring-kafka" }
resilience4j-spring      = { module = "io.github.resilience4j:resilience4j-spring-boot3" }
flyway-core              = { module = "org.flywaydb:flyway-core" }
flyway-postgres          = { module = "org.flywaydb:flyway-database-postgresql" }
hikari                   = { module = "com.zaxxer:HikariCP" }
aws-s3                   = { module = "software.amazon.awssdk:s3" }
kotlin-coroutines-core   = { module = "org.jetbrains.kotlinx:kotlinx-coroutines-core" }
kotlin-coroutines-reactor = { module = "org.jetbrains.kotlinx:kotlinx-coroutines-reactor" }
testcontainers-postgres  = { module = "org.testcontainers:postgresql" }
testcontainers-kafka     = { module = "org.testcontainers:kafka" }
archunit                 = { module = "com.tngtech.archunit:archunit-junit5" }
mockk                    = { module = "io.mockk:mockk" }
```

---

## 6. Domain Model & Database Schema

### Entity Relationship — Core Entities

```mermaid
erDiagram
    PIPELINES {
        uuid id PK
        varchar name
        text description
        uuid owner_id FK
        varchar status
        jsonb graph_json
        timestamptz created_at
        timestamptz updated_at
        integer version
    }

    PIPELINE_RUNS {
        uuid id PK
        uuid pipeline_id FK
        uuid triggered_by FK
        varchar status
        timestamptz started_at
        timestamptz completed_at
        text error_message
        varchar spark_application_id
        timestamptz created_at
    }

    NODE_EXECUTIONS {
        uuid id PK
        uuid run_id FK
        varchar node_id
        varchar node_type
        varchar status
        timestamptz started_at
        timestamptz completed_at
        bigint rows_processed
        text error_message
        varchar log_s3_key
    }

    WAREHOUSES {
        uuid id PK
        varchar name
        varchar type
        jsonb connection_config
        integer max_connections
        varchar status
        timestamptz created_at
    }

    QUERY_HISTORY {
        uuid id PK
        uuid warehouse_id FK
        uuid user_id FK
        text sql_text
        varchar status
        integer rows_returned
        bigint execution_ms
        text error_message
        timestamptz executed_at
    }

    FILE_NODES {
        uuid id PK
        uuid parent_id FK
        varchar name
        varchar type
        varchar s3_key
        bigint size_bytes
        varchar mime_type
        varchar checksum
        uuid owner_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    NOTEBOOKS {
        uuid id PK
        varchar name
        uuid owner_id FK
        varchar default_warehouse_id FK
        varchar s3_key
        timestamptz created_at
        timestamptz updated_at
    }

    NOTEBOOK_CELLS {
        uuid id PK
        uuid notebook_id FK
        integer position
        varchar cell_type
        text source
        jsonb outputs
        timestamptz executed_at
    }

    CATALOG_TABLES {
        uuid id PK
        varchar database_name
        varchar schema_name
        varchar table_name
        uuid warehouse_id FK
        jsonb columns_json
        bigint row_count
        bigint size_bytes
        timestamptz last_synced_at
    }

    COMPUTE_CLUSTERS {
        uuid id PK
        varchar name
        varchar provider
        varchar cluster_id_external
        varchar status
        jsonb config_json
        uuid owner_id FK
        timestamptz created_at
    }

    AUDIT_EVENTS {
        uuid id PK
        uuid user_id
        varchar action
        varchar resource_type
        uuid resource_id
        inet ip_address
        jsonb metadata
        timestamptz occurred_at
    }

    PIPELINES ||--o{ PIPELINE_RUNS : "has"
    PIPELINE_RUNS ||--o{ NODE_EXECUTIONS : "contains"
    WAREHOUSES ||--o{ QUERY_HISTORY : "executes"
    FILE_NODES ||--o{ FILE_NODES : "parent_id (self-ref)"
    NOTEBOOKS ||--o{ NOTEBOOK_CELLS : "has"
    WAREHOUSES ||--o{ CATALOG_TABLES : "discovered from"
```

### Flyway Migration Strategy

Migrations live in each module under `src/main/resources/db/migration/`:

```
aurora-pipeline/src/main/resources/db/migration/
├── V1__pipeline_create_schema.sql
├── V2__pipeline_create_tables.sql
├── V3__pipeline_add_schedule_columns.sql
└── V4__pipeline_create_indexes.sql
```

Spring Boot is configured with `spring.flyway.locations=classpath:db/migration` per module. Each module registers its own `Flyway` bean targeting its own schema — they run independently on startup.

**Full DDL for `pipeline` schema:**
```sql
CREATE SCHEMA IF NOT EXISTS pipeline;

CREATE TABLE pipeline.pipelines (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    owner_id        UUID NOT NULL,
    status          VARCHAR(50) NOT NULL DEFAULT 'DRAFT'
                        CHECK (status IN ('DRAFT','ACTIVE','ARCHIVED')),
    graph_json      JSONB NOT NULL DEFAULT '{"nodes":[],"edges":[]}',
    cron_expression VARCHAR(100),
    next_run_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    version         INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE pipeline.pipeline_runs (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pipeline_id          UUID NOT NULL
                            REFERENCES pipeline.pipelines(id) ON DELETE CASCADE,
    triggered_by         UUID NOT NULL,
    trigger_type         VARCHAR(20) NOT NULL DEFAULT 'MANUAL'
                            CHECK (trigger_type IN ('MANUAL','SCHEDULED','API')),
    status               VARCHAR(20) NOT NULL DEFAULT 'QUEUED'
                            CHECK (status IN ('QUEUED','RUNNING','COMPLETED','FAILED','CANCELLED')),
    started_at           TIMESTAMPTZ,
    completed_at         TIMESTAMPTZ,
    error_message        TEXT,
    spark_application_id VARCHAR(255),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE pipeline.node_executions (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id         UUID NOT NULL
                       REFERENCES pipeline.pipeline_runs(id) ON DELETE CASCADE,
    node_id        VARCHAR(255) NOT NULL,
    node_type      VARCHAR(50) NOT NULL,
    status         VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                       CHECK (status IN ('PENDING','RUNNING','COMPLETED','FAILED','SKIPPED')),
    started_at     TIMESTAMPTZ,
    completed_at   TIMESTAMPTZ,
    rows_processed BIGINT,
    error_message  TEXT,
    log_s3_key     VARCHAR(1024)
);

CREATE INDEX idx_pipeline_runs_pipeline_id ON pipeline.pipeline_runs(pipeline_id);
CREATE INDEX idx_pipeline_runs_status ON pipeline.pipeline_runs(status);
CREATE INDEX idx_pipeline_runs_next_run ON pipeline.pipelines(next_run_at)
    WHERE next_run_at IS NOT NULL AND status = 'ACTIVE';
CREATE INDEX idx_node_executions_run_id ON pipeline.node_executions(run_id);
```

---

## 7. REST API Specification

All endpoints are prefixed with `/api/v1`. Authentication via `Authorization: Bearer <jwt>`. Error responses follow RFC 7807 Problem Details.

### Pipeline Module

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/pipelines` | VIEWER | List pipelines (paginated, filterable by status/owner) |
| `POST` | `/pipelines` | EDITOR | Create pipeline with initial graph |
| `GET` | `/pipelines/{id}` | VIEWER | Get pipeline with full graph JSON |
| `PUT` | `/pipelines/{id}` | EDITOR | Full graph update; version field for optimistic locking |
| `PATCH` | `/pipelines/{id}` | EDITOR | Partial update (name, description, schedule) |
| `DELETE` | `/pipelines/{id}` | EDITOR | Soft delete (sets status=ARCHIVED) |
| `POST` | `/pipelines/{id}/run` | EDITOR | Trigger a manual run; returns `PipelineRunDto` |
| `GET` | `/pipelines/{id}/runs` | VIEWER | List runs for a pipeline |
| `GET` | `/runs/{runId}` | VIEWER | Get run with all node execution states |
| `DELETE` | `/runs/{runId}` | EDITOR | Cancel a running job |
| `GET` | `/runs/{runId}/logs` | VIEWER | **SSE** — streams live execution log lines |
| `WS` | `/ws/runs/{runId}/progress` | VIEWER | STOMP — node status push during run |

**Example `POST /pipelines/{id}/run` response:**
```json
{
  "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "pipelineId": "...",
  "status": "QUEUED",
  "triggeredBy": "user@example.com",
  "triggerType": "MANUAL",
  "createdAt": "2024-11-01T14:23:00Z",
  "_links": {
    "self": "/api/v1/runs/3fa85f64...",
    "logs": "/api/v1/runs/3fa85f64.../logs",
    "ws": "/ws/runs/3fa85f64.../progress"
  }
}
```

### SQL Module

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/warehouses` | VIEWER | List all configured warehouses |
| `POST` | `/warehouses` | ADMIN | Register a new warehouse |
| `GET` | `/warehouses/{id}` | VIEWER | Get warehouse detail |
| `PUT` | `/warehouses/{id}` | ADMIN | Update warehouse config |
| `DELETE` | `/warehouses/{id}` | ADMIN | Remove warehouse |
| `GET` | `/warehouses/{id}/test` | ADMIN | Test connectivity; returns latency + dialect |
| `POST` | `/sql/execute` | EDITOR | Execute SQL; body: `{warehouseId, sql, maxRows}` |
| `GET` | `/sql/execute/{queryId}/stream` | EDITOR | **SSE** — stream rows from running query |
| `GET` | `/sql/history` | VIEWER | Query history (paginated, filterable) |
| `GET` | `/sql/history/{id}` | VIEWER | Single history entry with full SQL |
| `DELETE` | `/sql/history/{id}` | EDITOR | Delete history entry |

### Storage Module

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/files` | VIEWER | List root; `?parentId=uuid` for subtree |
| `POST` | `/files/folders` | EDITOR | Create folder; body: `{parentId, name}` |
| `POST` | `/files/upload` | EDITOR | Multipart: `file` + `parentId` + optional `checksum` |
| `GET` | `/files/{id}` | VIEWER | Get file node metadata |
| `GET` | `/files/{id}/download` | VIEWER | Download file content (proxy or presigned redirect) |
| `PATCH` | `/files/{id}` | EDITOR | Rename or move; body: `{name?, parentId?}` |
| `DELETE` | `/files/{id}` | EDITOR | Delete file or folder (recursive for folders) |
| `GET` | `/files/search` | VIEWER | `?q=term` full-text search on name |

### Catalog Module

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/catalog/databases` | VIEWER | List all discovered databases |
| `GET` | `/catalog/databases/{name}/tables` | VIEWER | List tables in a database |
| `GET` | `/catalog/tables/{id}` | VIEWER | Table schema, column types, row count |
| `GET` | `/catalog/tables/{id}/lineage` | VIEWER | Column-level lineage graph |
| `POST` | `/catalog/sync` | ADMIN | Trigger manual sync from all connected warehouses |
| `GET` | `/catalog/search` | VIEWER | `?q=term` across databases + tables + columns |

### Compute Module

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/compute/clusters` | VIEWER | List clusters with status |
| `POST` | `/compute/clusters` | ADMIN | Register cluster |
| `GET` | `/compute/clusters/{id}` | VIEWER | Cluster detail + recent cost |
| `GET` | `/compute/clusters/{id}/status` | VIEWER | Live health check result |
| `POST` | `/compute/clusters/{id}/start` | EDITOR | Start cluster |
| `POST` | `/compute/clusters/{id}/stop` | EDITOR | Stop cluster |
| `DELETE` | `/compute/clusters/{id}` | ADMIN | Deregister cluster |

### Notebook Module

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/notebooks` | VIEWER | List notebooks |
| `POST` | `/notebooks` | EDITOR | Create notebook |
| `GET` | `/notebooks/{id}` | VIEWER | Get notebook with all cells |
| `PUT` | `/notebooks/{id}` | EDITOR | Save full cell list |
| `POST` | `/notebooks/{id}/cells` | EDITOR | Append a new cell |
| `DELETE` | `/notebooks/{id}/cells/{cellId}` | EDITOR | Delete a cell |
| `POST` | `/notebooks/{id}/cells/{cellId}/execute` | EDITOR | Execute single cell |
| `POST` | `/notebooks/{id}/run-all` | EDITOR | Execute all cells in order |
| `WS` | `/ws/notebooks/{id}/kernel` | EDITOR | STOMP — cell output streaming |

---

## 8. Event Architecture (Kafka)

### Topic Inventory

| Topic | Partitions | Retention | Key | Producer | Consumers |
|---|---|---|---|---|---|
| `pipeline.events` | 12 | 7 days | `runId` | aurora-pipeline | aurora-pipeline (node tracker), aurora-api (WS relay) |
| `sql.jobs` | 6 | 3 days | `queryId` | aurora-sql | aurora-catalog (lineage), audit consumer |
| `storage.events` | 6 | 3 days | `fileId` | aurora-storage | audit consumer |
| `compute.state` | 6 | 3 days | `clusterId` | aurora-compute | aurora-pipeline (dispatch decisions), audit consumer |
| `notebook.output` | 12 | 1 day | `notebookId` | notebook kernel bridge | aurora-notebook (WS relay) |
| `audit.log` | 24 | 90 days | `userId` | aurora-auth interceptor | audit persistence consumer |

### Event Schemas

**`pipeline.events` payload:**
```json
{
  "eventId": "uuid",
  "eventType": "RUN_SUBMITTED | NODE_STARTED | NODE_COMPLETED | NODE_FAILED | RUN_COMPLETED | RUN_FAILED | RUN_CANCELLED",
  "pipelineId": "uuid",
  "runId": "uuid",
  "nodeId": "string | null",
  "nodeType": "source | transform | storage | sink | null",
  "status": "QUEUED | RUNNING | COMPLETED | FAILED | CANCELLED",
  "rowsProcessed": 0,
  "errorMessage": "string | null",
  "timestamp": "2024-11-01T14:23:00.000Z"
}
```

**`audit.log` payload:**
```json
{
  "eventId": "uuid",
  "userId": "uuid",
  "userEmail": "string",
  "action": "CREATE | READ | UPDATE | DELETE | EXECUTE | LOGIN | LOGOUT",
  "resourceType": "PIPELINE | PIPELINE_RUN | SQL_QUERY | FILE | NOTEBOOK | WAREHOUSE | CLUSTER",
  "resourceId": "uuid | null",
  "ipAddress": "string",
  "userAgent": "string",
  "outcome": "SUCCESS | FAILURE",
  "metadata": {},
  "timestamp": "2024-11-01T14:23:00.000Z"
}
```

**`compute.state` payload:**
```json
{
  "eventId": "uuid",
  "clusterId": "uuid",
  "clusterName": "string",
  "provider": "DATABRICKS | SPARK_K8S | SNOWFLAKE",
  "previousStatus": "STOPPED | STARTING | RUNNING | STOPPING | ERROR",
  "currentStatus": "STOPPED | STARTING | RUNNING | STOPPING | ERROR",
  "cpuUsagePct": 0.0,
  "memoryUsagePct": 0.0,
  "activeJobs": 0,
  "timestamp": "2024-11-01T14:23:00.000Z"
}
```

**Kafka configuration:**
```yaml
# application.yml
spring:
  kafka:
    bootstrap-servers: ${KAFKA_BROKERS:localhost:9092}
    producer:
      key-serializer: org.apache.kafka.common.serialization.StringSerializer
      value-serializer: org.springframework.kafka.support.serializer.JsonSerializer
      acks: all                          # wait for all ISR acknowledgment
      retries: 3
      properties:
        enable.idempotence: true         # exactly-once producer semantics
        max.in.flight.requests.per.connection: 5
    consumer:
      group-id: aurora-backend
      auto-offset-reset: earliest
      key-deserializer: org.apache.kafka.common.serialization.StringDeserializer
      value-deserializer: org.springframework.kafka.support.serializer.JsonDeserializer
      enable-auto-commit: false          # manual offset commit for at-least-once
    listener:
      ack-mode: MANUAL_IMMEDIATE
```

---

## 9. Key Sequence Diagrams

### 9.1 Pipeline Execution

```mermaid
sequenceDiagram
    actor User
    participant UI as React SPA
    participant API as REST Controller
    participant SEC as Security Filter
    participant PES as PipelineExecutionService
    participant DB as PostgreSQL
    participant KP as Kafka Producer
    participant KAF as Kafka (pipeline.events)
    participant SJB as SparkJobBridge
    participant SPARK as Apache Spark
    participant KC as Kafka Consumer
    participant NET as NodeExecutionTracker
    participant WS as WebSocket Broker

    User->>UI: Click "Ausführen"
    UI->>API: POST /api/v1/pipelines/{id}/run\nAuthorization: Bearer <jwt>
    API->>SEC: validate JWT
    SEC-->>API: AuroraUser (roles, userId)

    API->>PES: submitRun(pipelineId, userId)
    PES->>DB: SELECT pipeline WHERE id = ?
    DB-->>PES: Pipeline entity
    PES->>PES: validate DAG (topological sort)
    PES->>DB: INSERT pipeline_runs (status=QUEUED)
    DB-->>PES: PipelineRun (runId)
    PES->>KP: publish PipelineJobSubmitted

    KP->>KAF: pipeline.events key=runId

    API-->>UI: 202 Accepted {runId, status: QUEUED, wsUrl}

    UI->>WS: STOMP SUBSCRIBE /topic/runs/{runId}

    KAF->>KP: (async) PipelineJobSubmitted consumed
    Note over KP,SJB: SparkJobBridge picks up from Kafka

    KP->>SJB: dispatchSparkJob(run)
    SJB->>SPARK: POST /api/v1/submissions/create\n{appResource, mainClass, sparkProperties}
    SPARK-->>SJB: {submissionId}
    SJB->>DB: UPDATE pipeline_runs SET spark_application_id=?, status=RUNNING
    SJB->>KP: publish RunStarted

    loop Node execution
        SPARK->>KP: NodeStarted callback
        KP->>KAF: pipeline.events key=runId
        KAF->>KC: consume NodeStarted
        KC->>NET: updateNodeStatus(runId, nodeId, RUNNING)
        NET->>DB: UPDATE node_executions
        NET->>WS: simpMessagingTemplate.convertAndSend\n/topic/runs/{runId}, NodeStatusDto
        WS-->>UI: node status push
        UI->>UI: highlight node in pipeline canvas

        SPARK->>KP: NodeCompleted {rowsProcessed}
        KP->>KAF: pipeline.events
        KAF->>KC: consume NodeCompleted
        KC->>NET: updateNodeStatus(runId, nodeId, COMPLETED)
        NET->>DB: UPDATE node_executions
        NET->>WS: push NodeStatusDto
    end

    SPARK->>KP: RunCompleted
    KP->>KAF: pipeline.events
    KAF->>KC: consume RunCompleted
    KC->>NET: finalizeRun(runId, COMPLETED)
    NET->>DB: UPDATE pipeline_runs SET status=COMPLETED, completed_at=now()
    NET->>WS: push RunCompletedDto
    WS-->>UI: run complete notification
```

### 9.2 SQL Query Execution with Streaming

```mermaid
sequenceDiagram
    actor User
    participant UI as React SPA
    participant API as SqlController
    participant SES as SqlExecutionService
    participant CPM as ConnectionPoolManager
    participant WA as WarehouseAdapter
    participant JDBC as JDBC Driver (Databricks/Snowflake)
    participant KP as Kafka Producer
    participant DB as PostgreSQL

    User->>UI: Write SQL, click Ausführen
    UI->>API: POST /api/v1/sql/execute\n{warehouseId, sql, maxRows: 5000}

    API->>SES: executeQuery(request, userId)
    SES->>DB: INSERT query_history (status=RUNNING)
    DB-->>SES: queryId

    API-->>UI: 202 {queryId, streamUrl: /api/v1/sql/{queryId}/stream}

    UI->>API: GET /api/v1/sql/{queryId}/stream\nAccept: text/event-stream
    API-->>UI: SSE stream open

    SES->>CPM: acquireConnection(warehouseId)
    CPM-->>SES: Connection from HikariCP pool

    SES->>WA: executeQuery(conn, sql)
    WA->>JDBC: stmt.executeQuery(sql)
    JDBC-->>WA: ResultSet (cursor open)

    loop Batch every 500 rows
        WA->>WA: read 500 rows from ResultSet
        WA-->>SES: Flow<ResultRow> emission
        SES-->>UI: SSE event: data: [{col: val, ...}, ...]
        UI->>UI: append rows to result table
    end

    JDBC-->>WA: ResultSet exhausted
    WA->>CPM: release connection to pool
    SES->>DB: UPDATE query_history SET status=COMPLETED, rows_returned=?, execution_ms=?
    SES->>KP: publish SqlQueryCompleted
    SES-->>UI: SSE event: data: {"done": true, "rowCount": 4820, "executionMs": 340}
    UI->>UI: show "4820 Zeilen in 340ms"
```

### 9.3 File Upload

```mermaid
sequenceDiagram
    actor User
    participant UI as React SPA
    participant API as FileController
    participant FUS as FileUploadService
    participant S3 as MinIO / S3
    participant DB as PostgreSQL

    User->>UI: Drag-drop file (250 MB CSV)
    UI->>UI: compute SHA-256 checksum client-side

    UI->>API: POST /api/v1/files/upload\nmultipart/form-data\nX-Checksum: sha256hex\nX-Parent-Id: uuid

    API->>FUS: store(stream, name, parentId, checksum)
    FUS->>S3: CreateMultipartUpload(bucket, key)
    S3-->>FUS: uploadId

    loop 5 MB chunks
        FUS->>S3: UploadPart(uploadId, partNumber, chunk)
        S3-->>FUS: ETag
        FUS-->>UI: SSE progress event {bytesUploaded, total}
    end

    FUS->>S3: CompleteMultipartUpload(uploadId, [ETags])
    S3-->>FUS: final ETag / checksum
    FUS->>FUS: verify server checksum == X-Checksum header
    FUS->>DB: INSERT file_nodes (name, parent_id, s3_key, size, checksum)
    DB-->>FUS: FileNode entity

    API-->>UI: 201 Created {id, name, size, path}
    UI->>UI: add file to tree
```

### 9.4 JWT Authentication Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as React SPA
    participant IDP as Keycloak / Entra ID
    participant API as Spring Boot API
    participant SEC as SecurityFilterChain
    participant JWKS as JWKS Endpoint (IDP)
    participant REDIS as Redis

    User->>UI: navigate to AuroraData
    UI->>IDP: OIDC Authorization Code Flow\nGET /auth/realms/aurora/protocol/openid-connect/auth
    IDP->>User: Login page
    User->>IDP: credentials
    IDP-->>UI: Authorization Code
    UI->>IDP: POST /token\n{code, code_verifier (PKCE)}
    IDP-->>UI: {access_token (JWT), refresh_token, expires_in}

    UI->>API: GET /api/v1/pipelines\nAuthorization: Bearer eyJhbGc...

    API->>SEC: BearerTokenAuthenticationFilter
    SEC->>SEC: check REDIS cache for token fingerprint
    alt Token not cached
        SEC->>JWKS: GET /.well-known/jwks.json
        JWKS-->>SEC: public key set
        SEC->>SEC: verify JWT signature + exp + iss
        SEC->>REDIS: cache token fingerprint (TTL = token exp - now)
    end
    SEC->>SEC: extract claims → AuroraUser{id, email, roles}
    SEC->>SEC: @PreAuthorize check (hasRole VIEWER)
    SEC-->>API: SecurityContext populated

    API-->>UI: 200 [Pipeline list]

    Note over UI,IDP: Silent token refresh before expiry
    UI->>IDP: POST /token {grant_type: refresh_token}
    IDP-->>UI: new access_token
```

---

## 10. Security Architecture

### Role Model

| Role | Scope | Permissions |
|---|---|---|
| `VIEWER` | All resources | Read-only: GET all endpoints |
| `EDITOR` | Own + shared resources | VIEWER + create/edit pipelines, run SQL, upload files, execute notebooks |
| `ADMIN` | All resources | EDITOR + manage warehouses, clusters, users; trigger catalog sync; delete any resource |

Roles are JWT claims: `"realm_access": {"roles": ["aurora_editor"]}`. The `JwtClaimsExtractor` maps these to Spring `GrantedAuthority`.

### Method Security (Kotlin example)

```kotlin
@Service
class PipelineService(private val repo: PipelineRepository) {

    @PreAuthorize("hasRole('VIEWER')")
    fun findAll(pageable: Pageable): Page<PipelineDto> = ...

    @PreAuthorize("hasRole('EDITOR')")
    fun create(dto: CreatePipelineDto, @AuthenticationPrincipal user: AuroraUser): PipelineDto = ...

    @PreAuthorize("hasRole('EDITOR') and @pipelineOwnerGuard.check(#id, authentication)")
    fun update(id: UUID, dto: UpdatePipelineDto): PipelineDto = ...

    @PreAuthorize("hasRole('ADMIN')")
    fun deletePermanently(id: UUID): Unit = ...
}
```

### Sensitive Data Handling

- Warehouse `connection_config` (passwords, tokens) is **encrypted at the application layer** before persisting to `JSONB`. AES-256-GCM with a key stored in environment variable `AURORA_ENCRYPTION_KEY` (rotatable via key versions stored alongside ciphertext)
- JWTs are **never logged** — `AuditInterceptor` logs only the user ID extracted from the token
- `audit.log` Kafka topic is marked as **high-retention (90 days)** and write-protected (consumers cannot modify)

---

## 11. Resilience & Error Handling

### Circuit Breaker Configuration (Resilience4j)

```kotlin
// Warehouse JDBC calls — opens after 5 failures in a 60-second sliding window
@CircuitBreaker(name = "warehouse-jdbc", fallbackMethod = "jdbcFallback")
@TimeLimiter(name = "warehouse-jdbc")
fun executeQuery(warehouseId: UUID, sql: String): Flow<ResultRow> { ... }

// Spark job submission — opens after 3 failures
@CircuitBreaker(name = "spark-submit", fallbackMethod = "sparkFallback")
@Retry(name = "spark-submit")
fun submitJob(run: PipelineRun): SparkSubmissionResult { ... }
```

```yaml
resilience4j:
  circuit-breaker:
    instances:
      warehouse-jdbc:
        sliding-window-type: TIME_BASED
        sliding-window-size: 60
        failure-rate-threshold: 50
        wait-duration-in-open-state: 30s
        permitted-number-of-calls-in-half-open-state: 3
      spark-submit:
        sliding-window-size: 10
        failure-rate-threshold: 60
        wait-duration-in-open-state: 60s
  retry:
    instances:
      spark-submit:
        max-attempts: 3
        wait-duration: 2s
        exponential-backoff-multiplier: 2
  time-limiter:
    instances:
      warehouse-jdbc:
        timeout-duration: 30s
```

### Thread Pool Isolation (Bulkhead)

Each warehouse connection pool is isolated at the `HikariCP` level — a single overloaded warehouse cannot exhaust the shared thread pool. Spark job submission uses a dedicated `@Bean ExecutorService sparkExecutor` with a bounded queue of 50.

### Rate Limiting

Redis-backed token bucket on `/api/v1/sql/execute`:
- 100 requests/minute per user
- 20 concurrent queries per warehouse
- `X-RateLimit-Remaining` and `Retry-After` headers on responses

### Error Response Shape (RFC 7807)

```json
{
  "type": "https://auroradata.io/errors/warehouse-connection-failed",
  "title": "Warehouse Connection Failed",
  "status": 503,
  "detail": "Could not acquire JDBC connection to 'Prod-Heavy-SQL-Cluster' within 30s. Circuit breaker is OPEN.",
  "instance": "/api/v1/sql/execute",
  "timestamp": "2024-11-01T14:23:00Z",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736"
}
```

### Idempotency

`POST /pipelines/{id}/run` accepts an `Idempotency-Key: <uuid>` header. The key is stored in Redis with a 24h TTL. Duplicate requests within the window return the original 202 response without re-submitting to Spark.

---

## 12. Caching Strategy

| Cache Name | Backend | TTL | Invalidation |
|---|---|---|---|
| `catalog-tables` | Redis | 5 min | On `POST /catalog/sync` completion |
| `catalog-databases` | Redis | 10 min | On sync completion |
| `warehouse-status` | Redis | 30 sec | On `compute.state` Kafka event |
| `user-roles` | Redis | 60 min | On user role change (ADMIN action) |
| `pipeline-run-status` | Redis | 24 h | On every run state transition (written by `NodeExecutionTracker`) |
| JWT fingerprint | Redis | token `exp - now` | On explicit logout |

Redis key convention: `aurora:{module}:{entity}:{id}`, e.g. `aurora:catalog:tables:uuid`.

```kotlin
@Service
class CatalogQueryService(private val repo: CatalogTableRepository) {

    @Cacheable("catalog-tables", key = "#databaseName")
    fun listTables(databaseName: String): List<CatalogTableDto> =
        repo.findByDatabaseName(databaseName).map { it.toDto() }

    @CacheEvict("catalog-tables", allEntries = true)
    fun onSyncCompleted(event: CatalogSyncCompletedEvent) { /* triggered by Kafka */ }
}
```

---

## 13. Observability Stack

```mermaid
graph LR
    subgraph app["aurora-backend (JVM)"]
        OT["OpenTelemetry SDK\nauto-instrumentation agent"]
        MIC["Micrometer\ncustom business metrics"]
        LOG["Logback\nstructured JSON\n+ trace correlation"]
    end

    subgraph infra["Observability Infrastructure"]
        TEMPO["Grafana Tempo\nDistributed Tracing"]
        PROM["Prometheus\nTime-series metrics"]
        LOKI["Grafana Loki\nLog aggregation"]
        GRAF["Grafana\nDashboards + Alerts"]
        ALERT["Alertmanager\nPagerDuty / Slack"]
    end

    OT -->|OTLP gRPC| TEMPO
    MIC -->|Prometheus scrape\n:8080/actuator/prometheus| PROM
    LOG -->|Loki4j appender| LOKI
    TEMPO --> GRAF
    PROM --> GRAF
    LOKI --> GRAF
    PROM --> ALERT
```

### Custom Business Metrics (Micrometer)

```kotlin
// Registered in aurora-pipeline
Counter.builder("pipeline.runs.total")
    .tag("status", run.status.name)
    .register(meterRegistry)
    .increment()

Timer.builder("sql.query.execution")
    .tag("warehouse", warehouseId.toString())
    .register(meterRegistry)
    .record(executionMs, TimeUnit.MILLISECONDS)

Gauge.builder("compute.clusters.active", clusterService) { svc ->
    svc.countByStatus("RUNNING").toDouble()
}.register(meterRegistry)
```

### Key Grafana Dashboards

| Dashboard | Key Panels |
|---|---|
| **Pipeline Health** | Runs/min by status, P95 execution time, failed nodes heatmap, Spark job queue depth |
| **SQL Performance** | Query latency by warehouse (P50/P95/P99), rows/sec throughput, connection pool saturation, error rate |
| **Storage I/O** | Upload throughput MB/s, MinIO latency, file count by type |
| **System Health** | JVM heap, GC pause time, HTTP error rate by endpoint, Kafka consumer lag |

### Structured Log Format

```json
{
  "timestamp": "2024-11-01T14:23:00.123Z",
  "level": "INFO",
  "logger": "com.auroradata.pipeline.service.PipelineExecutionService",
  "message": "Pipeline run submitted",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "spanId": "00f067aa0ba902b7",
  "userId": "uuid",
  "pipelineId": "uuid",
  "runId": "uuid"
}
```

---

## 14. Testing Strategy

### Pyramid

```
          [E2E]          ← minimal; smoke tests in staging only
        [Contract]       ← Spring Cloud Contract; API consumer/producer pairs
      [Integration]      ← Testcontainers; full Spring context with real DB/Kafka/Redis
    [Unit]               ← domain logic only; no Spring; MockK for collaborators
```

### Unit Tests — Pure Domain Logic

```kotlin
// No Spring, no mocks for simple logic — just data + pure functions
class PipelineGraphTest {
    @Test
    fun `should detect cycle in DAG`() {
        val graph = PipelineGraph(
            nodes = listOf(node("A"), node("B"), node("C")),
            edges = listOf(edge("A","B"), edge("B","C"), edge("C","A"))  // cycle
        )
        assertThrows<CyclicGraphException> { graph.validate() }
    }
}
```

### Integration Tests — Testcontainers

```kotlin
@SpringBootTest
@Testcontainers
class PipelineExecutionIntegrationTest {

    companion object {
        @Container val postgres = PostgreSQLContainer("postgres:16-alpine")
        @Container val kafka = KafkaContainer(DockerImageName.parse("confluentinc/cp-kafka:7.7.0"))
        @Container val redis = GenericContainer("redis:7.2-alpine").withExposedPorts(6379)
    }

    @Autowired lateinit var pipelineService: PipelineService
    @Autowired lateinit var runRepository: PipelineRunRepository

    @Test
    fun `submitting a run creates a QUEUED run and publishes to Kafka`() {
        val pipeline = pipelineService.create(validPipelineDto(), testUser())
        val run = pipelineService.submitRun(pipeline.id, testUser())

        assertEquals(RunStatus.QUEUED, run.status)
        // verify Kafka message received
        val records = kafkaConsumer.poll(Duration.ofSeconds(5))
        assertEquals(1, records.count())
    }
}
```

### Architecture Tests — ArchUnit

```kotlin
@AnalyzeClasses(packages = ["com.auroradata"])
class ModuleBoundaryTest {

    @ArchTest
    val pipeline_should_not_import_sql: ArchRule =
        noClasses().that().resideInAPackage("..pipeline..")
            .should().accessClassesThat().resideInAPackage("..sql..")

    @ArchTest
    val domain_should_not_depend_on_spring: ArchRule =
        noClasses().that().resideInAPackage("..domain..")
            .should().accessClassesThat()
            .resideInAnyPackage("org.springframework..")
}
```

### Contract Tests — Spring Cloud Contract

Each module exposes a Groovy/YAML contract in `src/test/resources/contracts/`. The CI pipeline generates stubs from these contracts. The React frontend runs against these stubs in its test suite — API breakage is caught before integration.

---

## 15. Deployment Architecture

```mermaid
graph TB
    subgraph internet["Internet"]
        USER["Users\n(browser)"]
    end

    subgraph ingress_layer["Ingress Layer"]
        CDN["CDN / Nginx\nServes React SPA\n(static assets)"]
        ING["Kubernetes Ingress\n(nginx-ingress)\nTLS termination"]
    end

    subgraph k8s["Kubernetes Cluster"]

        subgraph app_ns["Namespace: aurora-app"]
            API_PODS["aurora-backend\nDeployment\n3–10 pods (HPA)\nJDK 21 / 1 vCPU / 2 GB"]
        end

        subgraph infra_ns["Namespace: aurora-infra"]
            PG_SS["PostgreSQL 16\nStatefulSet\n1 primary + 1 replica\n100 GB PVC"]
            KAFKA_SS["Kafka 3.7\nStrimzi KafkaNodePool\n3 brokers / 3 controllers\n200 GB PVC each"]
            REDIS_SS["Redis 7.2\nStatefulSet\n1 primary + 1 replica\n10 GB PVC"]
            MINIO_SS["MinIO\nStatefulSet\n4 nodes (erasure coding)\n500 GB PVC each"]
        end

        subgraph spark_ns["Namespace: aurora-spark"]
            SPARK_OP["Spark Operator\nsparkoperator.k8s.io"]
            SPARK_DR["SparkApplication CRD\n1 driver + N executors\nper pipeline run"]
        end

        subgraph obs_ns["Namespace: aurora-obs"]
            PROM_POD["Prometheus\nkube-prometheus-stack"]
            TEMPO_POD["Grafana Tempo"]
            LOKI_POD["Grafana Loki"]
            GRAF_POD["Grafana\n:3000"]
        end

    end

    subgraph external_idp["External"]
        KC["Keycloak\n(separate cluster or\ncloud-managed OIDC)"]
    end

    USER --> CDN
    CDN --> ING
    ING --> API_PODS
    API_PODS --> PG_SS
    API_PODS --> KAFKA_SS
    API_PODS --> REDIS_SS
    API_PODS --> MINIO_SS
    API_PODS --> SPARK_OP
    SPARK_OP --> SPARK_DR
    API_PODS --> KC
    API_PODS --> PROM_POD
    API_PODS --> TEMPO_POD
    API_PODS --> LOKI_POD
```

### Helm Chart Structure

```
helm/aurora-backend/
├── Chart.yaml
├── values.yaml              # defaults
├── values-dev.yaml          # dev overrides (smaller resources, 1 replica)
├── values-prod.yaml         # prod overrides (HPA, PodDisruptionBudget, anti-affinity)
└── templates/
    ├── deployment.yaml
    ├── service.yaml
    ├── ingress.yaml
    ├── hpa.yaml              # HorizontalPodAutoscaler (CPU >70% → scale out)
    ├── pdb.yaml              # PodDisruptionBudget (minAvailable: 2)
    ├── configmap.yaml        # non-secret config
    ├── secret.yaml           # AURORA_ENCRYPTION_KEY, DB password (from Vault/SealedSecrets)
    └── serviceaccount.yaml
```

### CI/CD Pipeline (GitHub Actions)

```mermaid
flowchart LR
    PR["Pull Request"] --> CI

    subgraph CI["CI — on PR"]
        COMPILE["./gradlew build\ncompile + unit tests"]
        ARCH["./gradlew archUnit\nmodule boundary tests"]
        INT["./gradlew integrationTest\nTestcontainers"]
        CONTRACT["./gradlew contractTest\nSpring Cloud Contract"]
        SONAR["SonarQube\nquality gate (coverage ≥ 80%)"]
    end

    CI --> MERGE["Merge to main"]
    MERGE --> CD

    subgraph CD["CD — on main"]
        JAR["./gradlew bootJar\nfat JAR"]
        IMG["docker build\npush to registry"]
        HELM_DEV["helm upgrade aurora-backend\n--values values-dev.yaml\ndev cluster"]
        E2E["E2E smoke tests\nagainst dev"]
        HELM_PROD["helm upgrade aurora-backend\n--values values-prod.yaml\nprod cluster\n(manual approval gate)"]
    end

    COMPILE --> ARCH --> INT --> CONTRACT --> SONAR
    JAR --> IMG --> HELM_DEV --> E2E --> HELM_PROD
```

### Resource Sizing (Production Baseline)

| Component | Replicas | CPU Request | Memory Request | Storage |
|---|---|---|---|---|
| aurora-backend | 3–10 (HPA) | 500m | 1.5 Gi | — |
| PostgreSQL primary | 1 | 2 | 4 Gi | 100 Gi |
| PostgreSQL replica | 1 | 1 | 2 Gi | 100 Gi |
| Kafka broker | 3 | 1 | 4 Gi | 200 Gi each |
| Redis primary | 1 | 200m | 512 Mi | 10 Gi |
| MinIO node | 4 | 1 | 2 Gi | 500 Gi each |
| Spark driver | 1/run | 1 | 2 Gi | — |
| Spark executor | 2–8/run | 2 | 4 Gi | — |
