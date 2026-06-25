# AuroraData — Backend Architecture Specification

> **Version:** 1.0 · **Author:** Architecture Team · **Status:** Approved
> **Stack:** Java 21 · Spring Boot 3.3 · PostgreSQL 16 · Apache Kafka 3.7 · Redis 7.2 · MinIO · Kubernetes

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
| **Rationale** | Lower operational complexity at the current team size; shared ACID transactions for cross-domain writes (e.g. create pipeline + default run config); no network latency between modules; modules are already isolated so extraction per domain is straightforward when throughput demands it |
| **Rejected** | Pure microservices — premature operational overhead; distributed transaction complexity not justified yet |
| **Consequences** | Cannot scale individual modules independently (acceptable at this stage); module boundaries must be enforced via ArchUnit tests |

### ADR-002 — Java 21 + Spring Boot 3.3

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Java 21 LTS as primary language, Spring Boot 3.3.x |
| **Rationale** | Java 21 is the current LTS with a 5-year support window; Project Loom virtual threads (`--enable-preview` not needed in 21) give high concurrency without reactive complexity; Java Records replace boilerplate DTOs; Sealed interfaces enable exhaustive domain event handling; largest enterprise talent pool; zero interop friction with any JVM library; Spring Boot 3.3 first-class support for virtual threads (`spring.threads.virtual.enabled=true`) |
| **Rejected** | Kotlin — adds a language for the team to learn with marginal benefit once Java 21 Records and Sealed types are available; Scala — too niche for enterprise hiring |
| **Consequences** | Slightly more verbose than Kotlin for some constructs; compensated by Java 21 features (records, pattern matching, text blocks, sealed types) |

### ADR-003 — Vertical Slice Architecture Within Modules

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Each module is organized by feature/operation, not by layer (no global `controllers/`, `services/`, `repositories/` packages) |
| **Rationale** | A feature change touches one package, not five; aligns with DDD aggregate boundaries; easier onboarding ("find everything about pipelines in `aurora-pipeline/`") |
| **Consequences** | Some duplication of utility code — mitigated by `aurora-common` |

### ADR-004 — One PostgreSQL Schema Per Domain Module

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | All domain state in PostgreSQL 16, one Postgres schema per module (`pipeline`, `sql`, `storage`, `catalog`, `compute`, `notebook`, `auth`) |
| **Rationale** | ACID guarantees; no cross-schema FK constraints enforces module isolation at the DB level; single database simplifies operations; schema-per-module is the migration path toward separate databases when needed |
| **Consequences** | No cross-schema JOINs — read models must be maintained explicitly; all migrations run via Flyway with per-module prefixes |

### ADR-005 — Kafka for All Async Communication

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Apache Kafka as the single async message bus |
| **Rationale** | Durable event log enables replay (re-build a lost read model); consumer groups allow multiple subscribers per topic; foundation for the audit trail (immutable append-only); decouples pipeline execution from the API response cycle |
| **Rejected** | RabbitMQ — not a durable log; Spring `ApplicationEvent` — lost on restart |
| **Consequences** | Operational overhead — mitigated by Strimzi Operator on Kubernetes; eventual consistency on read models |

### ADR-006 — CQRS for Read-Heavy Domains

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Catalog and Pipeline run status use separate read models (denormalized projections in PostgreSQL + Redis) |
| **Rationale** | Catalog queries are complex multi-join reads that should not affect write performance; pipeline run status is polled at high frequency from the UI |
| **Consequences** | Eventual consistency on read models; projection rebuild job required |

### ADR-007 — Strategy Pattern for Warehouse Adapters

| | |
|---|---|
| **Status** | Accepted |
| **Decision** | Each warehouse type (Databricks, Snowflake, PostgreSQL, generic JDBC) is a separate adapter behind a `WarehouseAdapter` interface |
| **Rationale** | Adding a new warehouse type does not touch existing code; connection management, dialect quirks, and auth methods are isolated per adapter |
| **Consequences** | Adapter interface must remain stable; breaking changes require a version bump |

---

## 2. System Context (C4 Level 1)

```mermaid
C4Context
    title AuroraData — System Context

    Person(user, "Data Engineer / Analyst", "Builds pipelines, runs SQL, manages files, explores the catalog")
    Person(admin, "Platform Admin", "Configures warehouses, manages compute clusters, sets RBAC roles")

    System(aurora, "AuroraData Platform", "React SPA + Spring Boot backend providing pipeline editing, SQL execution, file management, catalog, and compute management")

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

    subgraph backend["aurora-backend  —  Spring Boot 3.3 / Java 21 / Virtual Threads"]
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
            COMMON["aurora-common\nDTOs (Records), domain events,\naudit base, exceptions"]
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
        PS["PipelineService\nCreate, update, validate DAG\noptimistic locking via @Version"]
        PES["PipelineExecutionService\nSubmit run, cancel,\nstate machine transitions"]
        NET["NodeExecutionTracker\nConsumes node events\nfrom Kafka, updates DB"]
        SBR["SparkJobBridge\nBuilds Spark submit args\nfrom pipeline graph JSON"]
        PP["PipelineEventProducer\nKafka: pipeline.events"]
        PCO["PipelineEventConsumer\nKafka: pipeline.events\n(node completion callbacks)"]
        PR[("pipeline schema\nPostgreSQL")]
        SCHED["SchedulerService\n@Scheduled triggers\nfor cron pipelines"]
    end

    PC --> PS
    PC --> PES
    PES --> SBR
    PES --> PP
    SBR -- "spark-submit REST" --> Spark
    PCO --> NET
    NET --> PR
    PS --> PR
    PES --> PR
    PRC -- "SimpMessagingTemplate\nbroadcast" --> WS_CLIENT
    NET --> PRC
    SCHED --> PES
```

**Responsibilities:**
- CRUD for `Pipeline` and its node graph (stored as `JSONB` — avoids rigid schema for evolving node types)
- State machine: `QUEUED → RUNNING → COMPLETED | FAILED | CANCELLED`
- DAG cycle validation before every save (topological sort via Kahn's algorithm)
- Submits jobs to Spark REST API — fire-and-forget; result arrives via Kafka
- Broadcasts node-level progress to connected WebSocket clients in real time
- Cron-based scheduling: `@Scheduled` polls for pipelines where `next_run_at <= NOW()`

---

### 4.2 aurora-sql

```mermaid
graph TB
    subgraph sql_module["aurora-sql"]
        SC["SqlController\nPOST /sql/execute\nGET /sql/history"]
        WC["WarehouseController\nCRUD warehouses\nGET /warehouses/{id}/test"]
        SES["SqlExecutionService\nAsync dispatch via\nvirtual threads + SSE"]
        QHS["QueryHistoryService\nPersist, paginate,\nsearch query history"]
        CPM["ConnectionPoolManager\nOne HikariCP pool\nper warehouse config"]
        WR["WarehouseRegistry\nLoads adapters by type\nfrom Spring context"]
        DBA["DatabricksAdapter\nimplements WarehouseAdapter"]
        SNA["SnowflakeAdapter\nimplements WarehouseAdapter"]
        JA["JdbcGenericAdapter\nimplements WarehouseAdapter"]
        SQP["SqlEventProducer\nKafka: sql.jobs"]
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

**`WarehouseAdapter` interface (Java):**
```java
public interface WarehouseAdapter {
    WarehouseType getType();
    Connection connect(WarehouseConfig config) throws WarehouseConnectionException;
    Stream<ResultRow> executeQuery(Connection conn, String sql);
    ConnectionTestResult testConnection(WarehouseConfig config);
    SqlDialect getDialect();
}
```

**Connection pool isolation:** Each warehouse config entry gets its own `HikariDataSource`. Pools are created lazily on first use and stored in a `ConcurrentHashMap<UUID, HikariDataSource>`. On warehouse config update the old pool is evicted and closed gracefully.

**Result streaming:** `SqlExecutionService.executeStreaming()` runs the JDBC query on a virtual thread (`Thread.ofVirtual().start(...)`). Rows are written to an `SseEmitter` in batches of 500, reducing HTTP overhead while keeping time-to-first-row low.

---

### 4.3 aurora-storage

```mermaid
graph TB
    subgraph storage_module["aurora-storage"]
        FC["FileController\nGET /files\nPOST /files/upload\nGET /files/{id}/download\nDELETE /files/{id}"]
        FTS["FileTreeService\nVirtual FS navigation\nrecursive CTE queries"]
        FUS["FileUploadService\nMultipart handling\nS3 multipart for >5 MB\nSHA-256 validation"]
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
- Checksum: SHA-256 sent as `X-Checksum` header, verified server-side before persisting the `file_nodes` row

---

### 4.4 aurora-catalog

```mermaid
graph TB
    subgraph catalog_module["aurora-catalog"]
        CC["CatalogController\nGET /catalog/databases\nGET /catalog/tables/{id}\nPOST /catalog/sync"]
        CQS["CatalogQueryService\nRead-optimized queries\nagainst denormalized read model"]
        CSY["CatalogSyncService\nPolls warehouses for\nschema changes\n@Scheduled every 6h"]
        LIN["LineageService\nBuilds column lineage\ngraph from query history"]
        IA["IcebergAdapter\nOptional: connects to\nIceberg REST Catalog"]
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
        CTS["CostTrackingService\nPoll usage APIs\nstore daily cost records"]
        DBA["DatabricksClusterAdapter"]
        SPA["SparkK8sAdapter"]
        CMP["ComputeEventProducer\nKafka: compute.state"]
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
        NBS["NotebookService\nNotebook + cell CRUD\nautosave on change"]
        KSM["KernelSessionManager\nOne Spark session\nper notebook (lazy init)"]
        CES["CellExecutionService\nSubmit code to Spark\nstream stdout/stderr/result"]
        NKC["NotebookEventConsumer\nKafka: notebook.output\nfan-out to WS clients"]
        NKP["NotebookEventProducer\nKafka: notebook.output"]
        NR[("notebook schema\nPostgreSQL")]
        MINIO_NB[("MinIO\n.ipynb files\noutput artifacts")]
    end

    NC --> NBS
    NC --> CES
    NWC --> KSM
    CES --> KSM
    KSM -- "Spark REST submit" --> Spark
    Spark -- "stdout/stderr" --> NKP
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
├── build.gradle.kts                   # root: allprojects plugin config
├── gradle/
│   └── libs.versions.toml             # centralized version catalog
│
├── aurora-api/                        # Spring Boot entrypoint — thin assembly shell
│   ├── build.gradle.kts
│   └── src/main/java/com/auroradata/
│       ├── AuroraApplication.java     # @SpringBootApplication
│       └── config/
│           ├── SecurityConfig.java    # global SecurityFilterChain
│           ├── WebSocketConfig.java   # STOMP broker registration
│           └── OpenApiConfig.java     # springdoc GroupedOpenApi beans
│
├── aurora-auth/
│   └── src/main/java/com/auroradata/auth/
│       ├── JwtClaimsExtractor.java    # maps JWT claims → AuroraUser principal
│       ├── RbacAuthorizationManager.java
│       └── AuditInterceptor.java      # HandlerInterceptor publishing audit events
│
├── aurora-pipeline/
│   └── src/main/java/com/auroradata/pipeline/
│       ├── domain/
│       │   ├── Pipeline.java          # @Entity
│       │   ├── PipelineRun.java       # @Entity
│       │   ├── NodeExecution.java     # @Entity
│       │   ├── RunStatus.java         # enum with allowed transitions
│       │   └── PipelineGraph.java     # value object, Kahn cycle detection
│       ├── repository/
│       │   ├── PipelineRepository.java
│       │   └── PipelineRunRepository.java
│       ├── service/
│       │   ├── PipelineService.java
│       │   ├── PipelineExecutionService.java
│       │   ├── SparkJobBridge.java
│       │   └── NodeExecutionTracker.java
│       ├── messaging/
│       │   ├── PipelineEventProducer.java
│       │   └── PipelineEventConsumer.java
│       ├── api/
│       │   ├── PipelineController.java
│       │   └── RunProgressController.java
│       └── config/
│           └── PipelineModuleConfig.java
│
├── aurora-sql/                        # same vertical slice structure
├── aurora-storage/
├── aurora-catalog/
├── aurora-compute/
├── aurora-notebook/
│
└── aurora-common/
    └── src/main/java/com/auroradata/common/
        ├── domain/
        │   ├── AuditableEntity.java   # @MappedSuperclass with createdAt/updatedAt
        │   └── DomainEvent.java       # sealed interface, one impl per event type
        ├── exception/
        │   ├── AuroraException.java
        │   ├── NotFoundException.java
        │   ├── ValidationException.java
        │   └── ConflictException.java
        ├── api/
        │   ├── PagedResponse.java     # generic record wrapping Page<T>
        │   ├── ErrorResponse.java     # RFC 7807 ProblemDetail record
        │   └── GlobalExceptionHandler.java
        └── util/
            ├── UuidGenerator.java
            └── JsonUtils.java
```

**`libs.versions.toml`:**
```toml
[versions]
java                         = "21"
spring-boot                  = "3.3.4"
spring-dependency-management = "1.1.6"
kafka                        = "3.7.1"
resilience4j                 = "2.2.0"
testcontainers               = "1.20.1"
archunit                     = "1.3.0"
flyway                       = "10.15.0"
awssdk                       = "2.26.0"
mapstruct                    = "1.6.2"
springdoc                    = "2.6.0"
mockito                      = "5.12.0"

[libraries]
spring-boot-web          = { module = "org.springframework.boot:spring-boot-starter-web" }
spring-boot-security     = { module = "org.springframework.boot:spring-boot-starter-security" }
spring-boot-oauth2       = { module = "org.springframework.boot:spring-boot-starter-oauth2-resource-server" }
spring-boot-data-jpa     = { module = "org.springframework.boot:spring-boot-starter-data-jpa" }
spring-boot-websocket    = { module = "org.springframework.boot:spring-boot-starter-websocket" }
spring-boot-redis        = { module = "org.springframework.boot:spring-boot-starter-data-redis" }
spring-boot-actuator     = { module = "org.springframework.boot:spring-boot-starter-actuator" }
spring-boot-validation   = { module = "org.springframework.boot:spring-boot-starter-validation" }
spring-kafka             = { module = "org.springframework.kafka:spring-kafka" }
resilience4j-spring      = { module = "io.github.resilience4j:resilience4j-spring-boot3" }
flyway-core              = { module = "org.flywaydb:flyway-core" }
flyway-postgres          = { module = "org.flywaydb:flyway-database-postgresql" }
hikari                   = { module = "com.zaxxer:HikariCP" }
aws-s3                   = { module = "software.amazon.awssdk:s3" }
mapstruct                = { module = "org.mapstruct:mapstruct" }
mapstruct-processor      = { module = "org.mapstruct:mapstruct-processor" }
springdoc-openapi        = { module = "org.springdoc:springdoc-openapi-starter-webmvc-ui" }
testcontainers-postgres  = { module = "org.testcontainers:postgresql" }
testcontainers-kafka     = { module = "org.testcontainers:kafka" }
archunit                 = { module = "com.tngtech.archunit:archunit-junit5" }
mockito-core             = { module = "org.mockito:mockito-core" }
mockito-spring           = { module = "org.mockito:mockito-spring" }
```

**Virtual threads** are enabled via a single line in `application.yml` — no code changes required:
```yaml
spring:
  threads:
    virtual:
      enabled: true
```

This makes every `@RestController` handler, every `@KafkaListener`, and every `@Scheduled` task run on a virtual thread automatically.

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
        varchar cron_expression
        timestamptz next_run_at
        timestamptz created_at
        timestamptz updated_at
        integer version
    }

    PIPELINE_RUNS {
        uuid id PK
        uuid pipeline_id FK
        uuid triggered_by FK
        varchar trigger_type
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
        uuid default_warehouse_id FK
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

### Java Domain Model Examples

**Entity using Java Records for value objects:**
```java
@Entity
@Table(schema = "pipeline", name = "pipelines")
public class Pipeline extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PipelineStatus status = PipelineStatus.DRAFT;

    @Type(JsonType.class)
    @Column(columnDefinition = "jsonb", nullable = false)
    private PipelineGraph graph;

    @Version                          // optimistic locking
    private int version;

    // standard getters/setters
}

// Value object as Java Record (immutable, no boilerplate)
public record PipelineGraph(List<PipelineNode> nodes, List<PipelineEdge> edges) {

    public PipelineGraph {
        Objects.requireNonNull(nodes);
        Objects.requireNonNull(edges);
    }

    public void validateAcyclic() {
        // Kahn's algorithm — throws CyclicGraphException if cycle detected
        Map<String, Long> inDegree = nodes.stream()
            .collect(Collectors.toMap(PipelineNode::id, n -> 0L));
        edges.forEach(e -> inDegree.merge(e.target(), 1L, Long::sum));

        Queue<String> queue = new ArrayDeque<>();
        inDegree.entrySet().stream()
            .filter(e -> e.getValue() == 0)
            .map(Map.Entry::getKey)
            .forEach(queue::add);

        int visited = 0;
        while (!queue.isEmpty()) {
            String current = queue.poll();
            visited++;
            edges.stream()
                .filter(e -> e.source().equals(current))
                .map(PipelineEdge::target)
                .forEach(t -> {
                    if (inDegree.merge(t, -1L, Long::sum) == 0) queue.add(t);
                });
        }
        if (visited != nodes.size()) throw new CyclicGraphException("Pipeline graph contains a cycle");
    }
}
```

**DTO as Java Record:**
```java
public record PipelineRunDto(
    UUID id,
    UUID pipelineId,
    RunStatus status,
    String triggeredBy,
    TriggerType triggerType,
    Instant createdAt,
    Instant startedAt,
    Instant completedAt,
    List<NodeExecutionDto> nodeExecutions
) {}
```

**Sealed interface for domain events:**
```java
public sealed interface PipelineEvent
    permits PipelineEvent.RunSubmitted,
            PipelineEvent.NodeStarted,
            PipelineEvent.NodeCompleted,
            PipelineEvent.NodeFailed,
            PipelineEvent.RunCompleted,
            PipelineEvent.RunFailed {

    UUID runId();
    Instant timestamp();

    record RunSubmitted(UUID runId, UUID pipelineId, Instant timestamp) implements PipelineEvent {}
    record NodeStarted(UUID runId, String nodeId, String nodeType, Instant timestamp) implements PipelineEvent {}
    record NodeCompleted(UUID runId, String nodeId, long rowsProcessed, Instant timestamp) implements PipelineEvent {}
    record NodeFailed(UUID runId, String nodeId, String errorMessage, Instant timestamp) implements PipelineEvent {}
    record RunCompleted(UUID runId, Instant timestamp) implements PipelineEvent {}
    record RunFailed(UUID runId, String errorMessage, Instant timestamp) implements PipelineEvent {}
}
```

**Pattern matching in event consumer (Java 21):**
```java
@KafkaListener(topics = "pipeline.events", groupId = "aurora-backend")
public void onPipelineEvent(PipelineEvent event) {
    switch (event) {
        case PipelineEvent.NodeStarted e  -> tracker.markNodeRunning(e.runId(), e.nodeId());
        case PipelineEvent.NodeCompleted e -> tracker.markNodeCompleted(e.runId(), e.nodeId(), e.rowsProcessed());
        case PipelineEvent.NodeFailed e   -> tracker.markNodeFailed(e.runId(), e.nodeId(), e.errorMessage());
        case PipelineEvent.RunCompleted e  -> tracker.finalizeRun(e.runId(), RunStatus.COMPLETED);
        case PipelineEvent.RunFailed e    -> tracker.finalizeRun(e.runId(), RunStatus.FAILED);
        default -> log.debug("Ignoring event type: {}", event.getClass().getSimpleName());
    }
}
```

### Flyway Migration Strategy

Each module provides its own migrations under `src/main/resources/db/migration/`:

```
aurora-pipeline/src/main/resources/db/migration/
├── V1__pipeline_create_schema.sql
├── V2__pipeline_create_tables.sql
├── V3__pipeline_add_schedule_columns.sql
└── V4__pipeline_create_indexes.sql
```

**Full DDL — `pipeline` schema:**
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
CREATE INDEX idx_pipeline_runs_status      ON pipeline.pipeline_runs(status);
CREATE INDEX idx_pipeline_next_run         ON pipeline.pipelines(next_run_at)
    WHERE next_run_at IS NOT NULL AND status = 'ACTIVE';
CREATE INDEX idx_node_executions_run_id    ON pipeline.node_executions(run_id);
```

---

## 7. REST API Specification

All endpoints prefixed with `/api/v1`. Auth via `Authorization: Bearer <jwt>`. Errors follow RFC 7807 Problem Details.

### Pipeline Module

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/pipelines` | VIEWER | List pipelines (paginated, filter by status/owner) |
| `POST` | `/pipelines` | EDITOR | Create pipeline with initial graph |
| `GET` | `/pipelines/{id}` | VIEWER | Get pipeline with full graph JSON |
| `PUT` | `/pipelines/{id}` | EDITOR | Full graph update; `version` field for optimistic locking |
| `PATCH` | `/pipelines/{id}` | EDITOR | Partial update (name, description, schedule) |
| `DELETE` | `/pipelines/{id}` | EDITOR | Soft delete (sets `status=ARCHIVED`) |
| `POST` | `/pipelines/{id}/run` | EDITOR | Trigger a manual run; returns `PipelineRunDto` |
| `GET` | `/pipelines/{id}/runs` | VIEWER | List runs for a pipeline (paginated) |
| `GET` | `/runs/{runId}` | VIEWER | Get run with all node execution states |
| `DELETE` | `/runs/{runId}` | EDITOR | Cancel a running job |
| `GET` | `/runs/{runId}/logs` | VIEWER | **SSE** — live log lines from the Spark executor |
| `WS` | `/ws/runs/{runId}/progress` | VIEWER | STOMP — real-time node status updates |

**Example `POST /pipelines/{id}/run` response:**
```json
{
  "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "pipelineId": "b1e2c3d4-...",
  "status": "QUEUED",
  "triggeredBy": "user@example.com",
  "triggerType": "MANUAL",
  "createdAt": "2024-11-01T14:23:00Z",
  "_links": {
    "self":     "/api/v1/runs/3fa85f64...",
    "logs":     "/api/v1/runs/3fa85f64.../logs",
    "progress": "/ws/runs/3fa85f64.../progress"
  }
}
```

### SQL Module

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/warehouses` | VIEWER | List all configured warehouses |
| `POST` | `/warehouses` | ADMIN | Register a new warehouse |
| `GET` | `/warehouses/{id}` | VIEWER | Get warehouse detail |
| `PUT` | `/warehouses/{id}` | ADMIN | Update warehouse config |
| `DELETE` | `/warehouses/{id}` | ADMIN | Remove warehouse |
| `GET` | `/warehouses/{id}/test` | ADMIN | Test connectivity; returns latency + detected dialect |
| `POST` | `/sql/execute` | EDITOR | Execute SQL; body: `{warehouseId, sql, maxRows}` |
| `GET` | `/sql/execute/{queryId}/stream` | EDITOR | **SSE** — stream rows from a running query |
| `GET` | `/sql/history` | VIEWER | Query history (paginated, filterable by date/warehouse) |
| `GET` | `/sql/history/{id}` | VIEWER | Single history entry with full SQL text |
| `DELETE` | `/sql/history/{id}` | EDITOR | Delete history entry |

### Storage Module

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/files` | VIEWER | List root; `?parentId=uuid` for subfolder |
| `POST` | `/files/folders` | EDITOR | Create folder; body: `{parentId, name}` |
| `POST` | `/files/upload` | EDITOR | Multipart: `file` + `parentId` + optional `X-Checksum` header |
| `GET` | `/files/{id}` | VIEWER | Get file node metadata |
| `GET` | `/files/{id}/download` | VIEWER | Download (proxy for small files, presigned redirect for large) |
| `PATCH` | `/files/{id}` | EDITOR | Rename or move; body: `{name?, parentId?}` |
| `DELETE` | `/files/{id}` | EDITOR | Delete file or folder tree (recursive) |
| `GET` | `/files/search` | VIEWER | `?q=term` full-text search on name |

### Catalog Module

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/catalog/databases` | VIEWER | List all discovered databases |
| `GET` | `/catalog/databases/{name}/tables` | VIEWER | List tables in a database |
| `GET` | `/catalog/tables/{id}` | VIEWER | Table schema, column types, row count, size |
| `GET` | `/catalog/tables/{id}/lineage` | VIEWER | Column-level lineage graph |
| `POST` | `/catalog/sync` | ADMIN | Trigger manual sync from all connected warehouses |
| `GET` | `/catalog/search` | VIEWER | `?q=term` full-text across databases, tables, columns |

### Compute Module

| Method | Path | Role | Description |
|---|---|---|---|
| `GET` | `/compute/clusters` | VIEWER | List clusters with live status |
| `POST` | `/compute/clusters` | ADMIN | Register a new cluster |
| `GET` | `/compute/clusters/{id}` | VIEWER | Cluster detail + recent cost |
| `GET` | `/compute/clusters/{id}/status` | VIEWER | Live health check |
| `POST` | `/compute/clusters/{id}/start` | EDITOR | Start cluster |
| `POST` | `/compute/clusters/{id}/stop` | EDITOR | Stop cluster |
| `DELETE` | `/compute/clusters/{id}` | ADMIN | Deregister cluster |

### Notebook Module

| Method | Path | Role | Description |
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

**Kafka configuration (`application.yml`):**
```yaml
spring:
  kafka:
    bootstrap-servers: ${KAFKA_BROKERS:localhost:9092}
    producer:
      key-serializer: org.apache.kafka.common.serialization.StringSerializer
      value-serializer: org.springframework.kafka.support.serializer.JsonSerializer
      acks: all                           # wait for all ISR replicas
      retries: 3
      properties:
        enable.idempotence: true          # exactly-once producer semantics
        max.in.flight.requests.per.connection: 5
    consumer:
      group-id: aurora-backend
      auto-offset-reset: earliest
      key-deserializer: org.apache.kafka.common.serialization.StringDeserializer
      value-deserializer: org.springframework.kafka.support.serializer.JsonDeserializer
      enable-auto-commit: false           # manual commit — at-least-once delivery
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
    PES->>PES: graph.validateAcyclic()
    PES->>DB: INSERT pipeline_runs (status=QUEUED)
    DB-->>PES: PipelineRun (runId)
    PES->>KP: publish RunSubmitted event

    KP->>KAF: pipeline.events  key=runId

    API-->>UI: 202 Accepted {runId, status: QUEUED, wsUrl}
    UI->>WS: STOMP SUBSCRIBE /topic/runs/{runId}

    KAF->>KC: (async) RunSubmitted consumed by SparkJobBridge
    KC->>SJB: dispatchSparkJob(run)
    SJB->>SPARK: POST /api/v1/submissions/create\n{mainClass, sparkProperties, graph JSON as arg}
    SPARK-->>SJB: {submissionId}
    SJB->>DB: UPDATE pipeline_runs SET spark_application_id=?, status=RUNNING
    SJB->>KP: publish NodeStarted (first node)

    loop Per node in topological order
        KAF->>KC: NodeStarted
        KC->>NET: markNodeRunning(runId, nodeId)
        NET->>DB: UPDATE node_executions SET status=RUNNING, started_at=now()
        NET->>WS: convertAndSend(/topic/runs/{runId}, NodeStatusDto)
        WS-->>UI: node highlight → RUNNING (blue)

        SPARK->>KP: NodeCompleted {rowsProcessed}
        KAF->>KC: NodeCompleted
        KC->>NET: markNodeCompleted(runId, nodeId, rows)
        NET->>DB: UPDATE node_executions SET status=COMPLETED
        NET->>WS: convertAndSend → NodeStatusDto
        WS-->>UI: node highlight → COMPLETED (green)
    end

    SPARK->>KP: RunCompleted
    KAF->>KC: RunCompleted
    KC->>NET: finalizeRun(runId, COMPLETED)
    NET->>DB: UPDATE pipeline_runs SET status=COMPLETED, completed_at=now()
    NET->>WS: convertAndSend → RunCompletedDto
    WS-->>UI: run complete toast notification
```

### 9.2 SQL Query Execution with Streaming

```mermaid
sequenceDiagram
    actor User
    participant UI as React SPA
    participant API as SqlController
    participant SES as SqlExecutionService
    participant VT as Virtual Thread (JDK 21)
    participant CPM as ConnectionPoolManager
    participant WA as WarehouseAdapter
    participant JDBC as JDBC Driver
    participant DB as PostgreSQL (history)

    User->>UI: Write SQL, click Ausführen
    UI->>API: POST /api/v1/sql/execute\n{warehouseId, sql, maxRows: 5000}

    API->>SES: executeAsync(request, userId)
    SES->>DB: INSERT query_history (status=RUNNING) → queryId
    API-->>UI: 202 {queryId, streamUrl}

    UI->>API: GET /api/v1/sql/{queryId}/stream\nAccept: text/event-stream
    API-->>UI: SSE stream open (SseEmitter)

    API->>VT: Thread.ofVirtual().start(queryTask)
    VT->>CPM: acquireConnection(warehouseId)
    CPM-->>VT: Connection from HikariCP pool

    VT->>WA: executeQuery(conn, sql)
    WA->>JDBC: preparedStatement.executeQuery()
    JDBC-->>WA: ResultSet (cursor open)

    loop Batch every 500 rows
        WA->>WA: read 500 rows from ResultSet
        WA-->>VT: List<ResultRow>
        VT-->>UI: emitter.send(SSE event: data: [{...},...])
        UI->>UI: append rows to result table
    end

    JDBC-->>WA: ResultSet exhausted / maxRows reached
    CPM->>CPM: return connection to pool
    VT->>DB: UPDATE query_history SET status=COMPLETED, rows=?, ms=?
    VT-->>UI: emitter.send(data: {done: true, rowCount: 4820, ms: 340})
    VT->>UI: emitter.complete()
    UI->>UI: "4820 Zeilen · 340 ms"
```

### 9.3 File Upload (Multipart + S3)

```mermaid
sequenceDiagram
    actor User
    participant UI as React SPA
    participant API as FileController
    participant FUS as FileUploadService
    participant S3 as MinIO / S3
    participant DB as PostgreSQL

    User->>UI: Drag-drop file (250 MB CSV)
    UI->>UI: compute SHA-256 checksum (Web Crypto API)

    UI->>API: POST /api/v1/files/upload\nmultipart/form-data\nX-Checksum: sha256hex\nparentId: uuid

    API->>FUS: store(inputStream, metadata)

    alt File > 5 MB
        FUS->>S3: createMultipartUpload(bucket, key)
        S3-->>FUS: uploadId
        loop 5 MB chunks
            FUS->>S3: uploadPart(uploadId, partN, chunk)
            S3-->>FUS: ETag
        end
        FUS->>S3: completeMultipartUpload(uploadId, eTags)
    else File <= 5 MB
        FUS->>S3: putObject(bucket, key, stream)
    end

    S3-->>FUS: stored (server-side ETag / checksum)
    FUS->>FUS: assert serverChecksum == X-Checksum header
    FUS->>DB: INSERT file_nodes (name, parent_id, s3_key, size, checksum)
    DB-->>FUS: FileNode entity

    API-->>UI: 201 Created {id, name, sizeBytes, path}
    UI->>UI: add entry to file tree
```

### 9.4 JWT Authentication Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as React SPA
    participant IDP as Keycloak / Entra ID
    participant API as Spring Boot API
    participant SEC as SecurityFilterChain
    participant JWKS as JWKS Endpoint
    participant REDIS as Redis

    User->>UI: navigate to AuroraData
    UI->>IDP: OIDC Authorization Code + PKCE\nGET /auth/realms/aurora/.../auth
    IDP->>User: Login page
    User->>IDP: credentials
    IDP-->>UI: Authorization Code
    UI->>IDP: POST /token {code, code_verifier}
    IDP-->>UI: {access_token (JWT), refresh_token, expires_in}

    UI->>API: GET /api/v1/pipelines\nAuthorization: Bearer eyJhbGc...

    API->>SEC: BearerTokenAuthenticationFilter intercepts
    SEC->>REDIS: GET aurora:jwt:{fingerprint}
    alt Not cached
        SEC->>JWKS: GET /.well-known/jwks.json
        JWKS-->>SEC: RSA public key set
        SEC->>SEC: verify signature, exp, iss, aud
        SEC->>REDIS: SET aurora:jwt:{fingerprint} TTL=(exp - now)
    end
    SEC->>SEC: extract claims → AuroraUser{id, email, roles}
    SEC->>SEC: @PreAuthorize hasRole(VIEWER) → granted
    SEC-->>API: SecurityContext populated

    API-->>UI: 200 [Pipeline list]

    Note over UI,IDP: Silent refresh 60s before access_token expiry
    UI->>IDP: POST /token {grant_type: refresh_token}
    IDP-->>UI: new access_token
```

---

## 10. Security Architecture

### Role Model

| Role | Permissions |
|---|---|
| `VIEWER` | Read-only: GET all endpoints |
| `EDITOR` | VIEWER + create/edit pipelines, run SQL, upload files, execute notebooks |
| `ADMIN` | EDITOR + manage warehouses, clusters, users; trigger catalog sync; hard delete any resource |

Roles are JWT claims: `"realm_access": {"roles": ["aurora_editor"]}`. `JwtClaimsExtractor` maps these to Spring `GrantedAuthority` instances.

### Method Security (Java)

```java
@Service
public class PipelineService {

    @PreAuthorize("hasRole('VIEWER')")
    public Page<PipelineDto> findAll(Pageable pageable) { ... }

    @PreAuthorize("hasRole('EDITOR')")
    public PipelineDto create(CreatePipelineRequest req,
                              @AuthenticationPrincipal AuroraUser user) { ... }

    @PreAuthorize("hasRole('EDITOR') and @ownerGuard.check(#id, authentication)")
    public PipelineDto update(UUID id, UpdatePipelineRequest req) { ... }

    @PreAuthorize("hasRole('ADMIN')")
    public void deletePermanently(UUID id) { ... }
}
```

### Sensitive Data Handling

- Warehouse `connection_config` (passwords, access tokens) is **AES-256-GCM encrypted at the application layer** before writing to `JSONB`. The key comes from `AURORA_ENCRYPTION_KEY` env variable. Key rotation is supported: the ciphertext stores a `keyVersion` prefix, so old rows decrypt with the previous key while new rows use the new key.
- JWTs are **never written to logs** — `AuditInterceptor` logs only the user ID extracted from the validated token.
- The `audit.log` Kafka topic has a **90-day retention** policy and is consumer-read-only — no producer other than `AuditInterceptor` is authorized to write to it.

---

## 11. Resilience & Error Handling

### Circuit Breaker (Resilience4j)

```java
@Service
public class SqlExecutionService {

    // Circuit opens after 50% failure rate over a 60s window
    @CircuitBreaker(name = "warehouse-jdbc", fallbackMethod = "jdbcFallback")
    @TimeLimiter(name = "warehouse-jdbc")
    public CompletableFuture<Stream<ResultRow>> executeQuery(UUID warehouseId, String sql) { ... }

    public CompletableFuture<Stream<ResultRow>> jdbcFallback(UUID warehouseId, String sql, Throwable t) {
        throw new WarehouseUnavailableException(
            "Warehouse " + warehouseId + " is temporarily unavailable. Circuit is OPEN.", t);
    }
}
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
        exponential-backoff-multiplier: 2.0
  time-limiter:
    instances:
      warehouse-jdbc:
        timeout-duration: 30s
```

### Bulkhead — Thread Pool Isolation

Each warehouse has its own bounded executor so one overloaded warehouse cannot starve others:

```java
@Bean
public Map<UUID, ExecutorService> warehouseExecutors(List<Warehouse> warehouses) {
    return warehouses.stream().collect(Collectors.toMap(
        Warehouse::getId,
        w -> Executors.newFixedThreadPool(w.getMaxConnections())
    ));
}
```

### Rate Limiting

Redis token-bucket on `POST /api/v1/sql/execute`:
- 100 requests / minute per user
- 20 concurrent queries per warehouse
- `X-RateLimit-Remaining` and `Retry-After` headers returned on every response

### Idempotency

`POST /pipelines/{id}/run` accepts `Idempotency-Key: <uuid>`. The key is stored in Redis with a 24-hour TTL. A duplicate request within the window returns the original 202 response without re-submitting to Spark.

### Error Response Shape (RFC 7807)

```json
{
  "type": "https://auroradata.io/errors/warehouse-unavailable",
  "title": "Warehouse Unavailable",
  "status": 503,
  "detail": "Could not acquire JDBC connection to 'Prod-Heavy-SQL-Cluster' within 30s. Circuit breaker OPEN.",
  "instance": "/api/v1/sql/execute",
  "timestamp": "2024-11-01T14:23:00Z",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736"
}
```

```java
// aurora-common: GlobalExceptionHandler
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(NotFoundException.class)
    public ProblemDetail handleNotFound(NotFoundException ex, HttpServletRequest req) {
        var pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        pd.setType(URI.create("https://auroradata.io/errors/not-found"));
        pd.setProperty("instance", req.getRequestURI());
        pd.setProperty("traceId", MDC.get("traceId"));
        return pd;
    }

    @ExceptionHandler(WarehouseUnavailableException.class)
    public ProblemDetail handleWarehouseUnavailable(WarehouseUnavailableException ex, ...) { ... }

    @ExceptionHandler(CyclicGraphException.class)
    public ProblemDetail handleCyclicGraph(CyclicGraphException ex, ...) { ... }
}
```

---

## 12. Caching Strategy

| Cache Name | Backend | TTL | Invalidated By |
|---|---|---|---|
| `catalog-tables` | Redis | 5 min | `POST /catalog/sync` completion event |
| `catalog-databases` | Redis | 10 min | Catalog sync completion |
| `warehouse-status` | Redis | 30 sec | `compute.state` Kafka event |
| `user-roles` | Redis | 60 min | Admin role-change endpoint |
| `pipeline-run-status` | Redis | 24 h | Every state transition in `NodeExecutionTracker` |
| JWT fingerprint | Redis | `exp - now` | Explicit logout |

Redis key convention: `aurora:{module}:{entity}:{id}` — e.g. `aurora:catalog:tables:eu-west-sales`.

```java
@Service
public class CatalogQueryService {

    @Cacheable(value = "catalog-tables", key = "#databaseName")
    public List<CatalogTableDto> listTables(String databaseName) {
        return tableRepository.findByDatabaseName(databaseName)
            .stream().map(mapper::toDto).toList();
    }

    @CacheEvict(value = "catalog-tables", allEntries = true)
    @KafkaListener(topics = "catalog.sync.completed")
    public void onSyncCompleted(CatalogSyncCompletedEvent event) {
        log.info("Catalog cache evicted after sync, databaseCount={}", event.databaseCount());
    }
}
```

---

## 13. Observability Stack

```mermaid
graph LR
    subgraph app["aurora-backend (JVM)"]
        OT["OpenTelemetry Java Agent\nauto-instrumentation\n(HTTP, JDBC, Kafka, Redis)"]
        MIC["Micrometer\ncustom business metrics"]
        LOG["Logback\nstructured JSON\ntraceId in every line"]
    end

    subgraph infra["Observability Infrastructure"]
        TEMPO["Grafana Tempo\nDistributed Tracing"]
        PROM["Prometheus\nTime-series metrics"]
        LOKI["Grafana Loki\nLog aggregation"]
        GRAF["Grafana\nDashboards + Alerts"]
        ALERT["Alertmanager\nPagerDuty / Slack"]
    end

    OT -->|OTLP gRPC :4317| TEMPO
    MIC -->|Prometheus scrape\n/actuator/prometheus| PROM
    LOG -->|Loki4j appender| LOKI
    TEMPO --> GRAF
    PROM --> GRAF
    LOKI --> GRAF
    PROM --> ALERT
```

### Custom Business Metrics (Java + Micrometer)

```java
@Component
public class PipelineMetrics {

    private final Counter runsSubmitted;
    private final Counter runsFailed;
    private final Timer executionTimer;

    public PipelineMetrics(MeterRegistry registry) {
        this.runsSubmitted = Counter.builder("pipeline.runs.submitted")
            .description("Total pipeline runs submitted")
            .register(registry);
        this.runsFailed = Counter.builder("pipeline.runs.failed")
            .description("Total pipeline runs failed")
            .register(registry);
        this.executionTimer = Timer.builder("pipeline.runs.duration")
            .description("Pipeline execution wall-clock time")
            .publishPercentiles(0.5, 0.95, 0.99)
            .register(registry);
    }

    public void recordRunCompleted(Duration duration) {
        executionTimer.record(duration);
    }

    public void recordRunFailed() {
        runsFailed.increment();
    }
}
```

### Key Grafana Dashboards

| Dashboard | Key Panels |
|---|---|
| **Pipeline Health** | Runs/min by status, P95 execution time, failed node heatmap, Spark job queue depth |
| **SQL Performance** | Query latency by warehouse (P50/P95/P99), rows/sec throughput, connection pool saturation per warehouse, error rate by adapter type |
| **Storage I/O** | Upload throughput MB/s, MinIO request latency, file count growth by type |
| **System Health** | JVM heap used, GC pause duration (G1GC), virtual thread count, HTTP 5xx rate by endpoint, Kafka consumer lag per topic |

### Structured Log Format

```json
{
  "timestamp": "2024-11-01T14:23:00.123Z",
  "level": "INFO",
  "logger": "com.auroradata.pipeline.service.PipelineExecutionService",
  "message": "Pipeline run submitted to Spark",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "spanId": "00f067aa0ba902b7",
  "userId": "a1b2c3d4-...",
  "pipelineId": "e5f6a7b8-...",
  "runId": "c9d0e1f2-...",
  "sparkApplicationId": "driver-20241101142300-0001"
}
```

---

## 14. Testing Strategy

### Pyramid

```
          [E2E]           ← minimal; smoke tests on staging only
        [Contract]        ← Spring Cloud Contract; API consumer/producer pairs
      [Integration]       ← Testcontainers; full Spring context; real DB/Kafka/Redis
    [Unit]                ← pure domain logic; no Spring; Mockito for collaborators
```

### Unit Tests — Pure Domain Logic

```java
// No Spring context, no mocks — plain Java logic
class PipelineGraphTest {

    @Test
    void shouldDetectCycleInDag() {
        var graph = new PipelineGraph(
            List.of(node("A"), node("B"), node("C")),
            List.of(edge("A","B"), edge("B","C"), edge("C","A"))   // cycle
        );
        assertThrows(CyclicGraphException.class, graph::validateAcyclic);
    }

    @Test
    void shouldAcceptValidDag() {
        var graph = new PipelineGraph(
            List.of(node("A"), node("B"), node("C")),
            List.of(edge("A","B"), edge("A","C"), edge("B","C"))   // diamond, valid
        );
        assertDoesNotThrow(graph::validateAcyclic);
    }
}
```

### Integration Tests — Testcontainers

```java
@SpringBootTest
@Testcontainers
class PipelineExecutionIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres =
        new PostgreSQLContainer<>("postgres:16-alpine");

    @Container
    static KafkaContainer kafka =
        new KafkaContainer(DockerImageName.parse("confluentinc/cp-kafka:7.7.0"));

    @Container
    static GenericContainer<?> redis =
        new GenericContainer<>("redis:7.2-alpine").withExposedPorts(6379);

    @DynamicPropertySource
    static void overrideProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.kafka.bootstrap-servers", kafka::getBootstrapServers);
        registry.add("spring.data.redis.host", redis::getHost);
        registry.add("spring.data.redis.port", () -> redis.getMappedPort(6379));
    }

    @Autowired PipelineService pipelineService;
    @Autowired PipelineRunRepository runRepository;

    @Test
    void submittingRunCreatesQueuedRunAndPublishesToKafka() {
        var pipeline = pipelineService.create(validCreateRequest(), testUser());

        var run = pipelineService.submitRun(pipeline.id(), testUser());

        assertThat(run.status()).isEqualTo(RunStatus.QUEUED);
        assertThat(runRepository.findById(run.id())).isPresent();
        // assert Kafka message published via embedded consumer
    }
}
```

### Architecture Tests — ArchUnit

```java
@AnalyzeClasses(packages = "com.auroradata")
class ModuleBoundaryTest {

    @ArchTest
    static final ArchRule pipeline_must_not_import_sql =
        noClasses().that().resideInAPackage("..pipeline..")
            .should().accessClassesThat().resideInAPackage("..sql..");

    @ArchTest
    static final ArchRule domain_must_not_use_spring =
        noClasses().that().resideInAPackage("..domain..")
            .should().accessClassesThat()
            .resideInAnyPackage("org.springframework..");

    @ArchTest
    static final ArchRule controllers_must_not_access_repositories_directly =
        noClasses().that().resideInAPackage("..api..")
            .should().accessClassesThat().resideInAPackage("..repository..");
}
```

### Contract Tests — Spring Cloud Contract

Each module declares Groovy contracts in `src/test/resources/contracts/`. CI generates WireMock stubs from these. The React SPA's Jest tests run against the stubs — any API shape change is caught before integration.

---

## 15. Deployment Architecture

```mermaid
graph TB
    subgraph internet["Internet"]
        USER["Users\n(browser)"]
    end

    subgraph ingress_layer["Ingress Layer"]
        CDN["CDN / Nginx\nServes React SPA\n(static assets, gzipped)"]
        ING["Kubernetes Ingress\n(nginx-ingress)\nTLS termination (cert-manager)"]
    end

    subgraph k8s["Kubernetes Cluster"]

        subgraph app_ns["Namespace: aurora-app"]
            API_PODS["aurora-backend\nDeployment\n3–10 pods (HPA)\nJava 21 / 1 vCPU / 2 GB RAM"]
        end

        subgraph infra_ns["Namespace: aurora-infra"]
            PG_SS["PostgreSQL 16\nStatefulSet\n1 primary + 1 replica\n100 GB PVC (SSD)"]
            KAFKA_SS["Kafka 3.7\nStrimzi KafkaNodePool\n3 brokers / 3 controllers\n200 GB PVC each"]
            REDIS_SS["Redis 7.2\nStatefulSet\n1 primary + 1 replica\n10 GB PVC"]
            MINIO_SS["MinIO\nStatefulSet\n4 nodes (erasure coding 2+2)\n500 GB PVC each"]
        end

        subgraph spark_ns["Namespace: aurora-spark"]
            SPARK_OP["Spark Operator\nsparkoperator.k8s.io"]
            SPARK_DR["SparkApplication CRD\n1 driver + N executors\nper pipeline run (ephemeral)"]
        end

        subgraph obs_ns["Namespace: aurora-obs"]
            PROM_POD["Prometheus\nkube-prometheus-stack"]
            TEMPO_POD["Grafana Tempo"]
            LOKI_POD["Grafana Loki"]
            GRAF_POD["Grafana :3000"]
        end

    end

    subgraph external_idp["External"]
        KC["Keycloak\n(dedicated cluster\nor cloud OIDC)"]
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
├── values.yaml                 # defaults
├── values-dev.yaml             # 1 replica, smaller resources, debug logging
├── values-prod.yaml            # HPA, PodDisruptionBudget, anti-affinity rules
└── templates/
    ├── deployment.yaml
    ├── service.yaml
    ├── ingress.yaml
    ├── hpa.yaml                # HorizontalPodAutoscaler  — scale at CPU > 70%
    ├── pdb.yaml                # PodDisruptionBudget      — minAvailable: 2
    ├── configmap.yaml          # non-secret env config
    ├── secret.yaml             # AURORA_ENCRYPTION_KEY, DB password
    │                           # (sourced from Vault or SealedSecrets)
    └── serviceaccount.yaml
```

### CI/CD Pipeline (GitHub Actions)

```mermaid
flowchart LR
    PR["Pull Request"] --> CI

    subgraph CI["CI — on every PR"]
        COMPILE["./gradlew build\ncompile + unit tests"]
        ARCH["./gradlew archUnit\nmodule boundary enforcement"]
        INT["./gradlew integrationTest\nTestcontainers (PG + Kafka + Redis)"]
        CONTRACT["./gradlew contractTest\nSpring Cloud Contract stubs"]
        SONAR["SonarQube\nquality gate: coverage ≥ 80%\nno blocker / critical issues"]
    end

    CI --> MERGE["Merge to main"]
    MERGE --> CD

    subgraph CD["CD — on main"]
        JAR["./gradlew bootJar\nfat JAR with embedded Tomcat"]
        IMG["docker build\ndistroless base image\npush to registry"]
        HELM_DEV["helm upgrade aurora\n--values values-dev.yaml\ndev cluster (auto)"]
        E2E["E2E smoke tests\nPostman / Newman\nagainst dev"]
        APPROVE["Manual approval gate\n(team lead)"]
        HELM_PROD["helm upgrade aurora\n--values values-prod.yaml\nprod cluster"]
    end

    COMPILE --> ARCH --> INT --> CONTRACT --> SONAR
    JAR --> IMG --> HELM_DEV --> E2E --> APPROVE --> HELM_PROD
```

### Resource Sizing (Production Baseline)

| Component | Replicas | CPU Request / Limit | Memory Request / Limit | Storage |
|---|---|---|---|---|
| aurora-backend | 3–10 (HPA) | 500m / 2000m | 1.5 Gi / 3 Gi | — |
| PostgreSQL primary | 1 | 2000m / 4000m | 4 Gi / 8 Gi | 100 Gi SSD |
| PostgreSQL replica | 1 | 1000m / 2000m | 2 Gi / 4 Gi | 100 Gi SSD |
| Kafka broker | 3 | 1000m / 2000m | 4 Gi / 6 Gi | 200 Gi each |
| Redis primary | 1 | 200m / 500m | 512 Mi / 1 Gi | 10 Gi |
| MinIO node | 4 | 1000m / 2000m | 2 Gi / 4 Gi | 500 Gi each |
| Spark driver | 1 per run | 1000m / 2000m | 2 Gi / 4 Gi | — (ephemeral) |
| Spark executor | 2–8 per run | 2000m / 4000m | 4 Gi / 8 Gi | — (ephemeral) |
