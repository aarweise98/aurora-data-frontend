# AuroraData Backend — Implementierungsaufgaben

> **Für den ausführenden Claude:** Lies diese Datei vollständig, bevor du anfängst.
> Die vollständige Architekturspezifikation liegt in `architecture.md` im selben Verzeichnis.
> Erstelle zu Beginn eine `dokumentation.md` und halte sie bei **jedem abgeschlossenen Task** aktuell.
> Falls du wegen Usage-Limits abbrechen musst, **schreibe zuerst** in `dokumentation.md` und `tasks.md`,
> wo du aufgehört hast — bevor der Kontext endet. Das ist wichtiger als der letzte Halbschritt Code.

---

## Verhaltensregeln

1. **Dokumentiere kontinuierlich.** Nach jedem abgeschlossenen Task-Block trägst du in `dokumentation.md` ein, was erstellt wurde, welche Entscheidungen du getroffen hast und was der nächste Schritt ist.
2. **Markiere Tasks.** Ändere `[ ]` zu `[x]` sobald ein Task abgeschlossen ist. Ändere `[ ]` zu `[~]` wenn du mittendrin abbrechen musstest.
3. **Abbruch-Protokoll.** Spürst du, dass das Kontext- oder Usage-Limit naht (lange Antworten werden abgeschnitten, du wiederholst dich, etc.), unterbreche die Arbeit sofort und:
   - Trage in `dokumentation.md` unter `## Aktueller Stand` ein, was der exakt letzte abgeschlossene Schritt war
   - Trage in `tasks.md` beim laufenden Task `[~]` ein und schreibe darunter einen `> Abgebrochen bei:` Kommentar mit dem genauen Dateinamen und was noch fehlte
   - Schreibe **keinen** halbfertigen Code mehr — lieber sauber abbrechen
4. **Reihenfolge einhalten.** Die Phasen bauen aufeinander auf. Überspringe keine Phase.
5. **Ein Modul = ein Commit.** Nach jedem vollständigen Modul einen Git-Commit erstellen.

---

## Projektstruktur (Ziel)

```
aurora-backend/
├── settings.gradle.kts
├── build.gradle.kts
├── gradle/libs.versions.toml
├── docker-compose.yml           ← lokale Infrastruktur
├── dokumentation.md             ← dein Arbeitslog (von dir erstellt und gepflegt)
├── aurora-api/
├── aurora-auth/
├── aurora-common/
├── aurora-pipeline/
├── aurora-sql/
├── aurora-storage/
├── aurora-catalog/
├── aurora-compute/
└── aurora-notebook/
```

---

## Phase 1 — Projektgerüst & Infrastruktur

> Ziel: Das Projekt kompiliert, startet und verbindet sich mit der lokalen Infrastruktur.

- [ ] **1.1** `settings.gradle.kts` erstellen — alle Subprojekte einbinden
- [ ] **1.2** Root `build.gradle.kts` erstellen — gemeinsame Plugins, Java 21, `spring.threads.virtual.enabled=true`
- [ ] **1.3** `gradle/libs.versions.toml` erstellen — exakt die Versionen aus `architecture.md` Abschnitt 5
- [ ] **1.4** `aurora-api/build.gradle.kts` erstellen — `@SpringBootApplication`, Abhängigkeit auf alle anderen Module
- [ ] **1.5** `AuroraApplication.java` erstellen — minimaler Einstiegspunkt
- [ ] **1.6** `application.yml` erstellen mit Profilen `dev` und `prod`:
  - Datenbankverbindung (PostgreSQL)
  - Kafka Bootstrap-Server
  - Redis-Verbindung
  - `spring.threads.virtual.enabled: true`
  - Flyway aktiviert, `locations` pro Modul konfiguriert
  - Logging als strukturiertes JSON (Logback)
- [ ] **1.7** `docker-compose.yml` erstellen mit:
  - PostgreSQL 16 (Port 5432, DB `aurora`, User `aurora`, Passwort `aurora`)
  - Apache Kafka + Zookeeper (Port 9092)
  - Redis 7.2 (Port 6379)
  - MinIO (Port 9000 API, 9001 Console)
- [ ] **1.8** Verifizieren: `./gradlew bootRun` startet ohne Fehler gegen `docker-compose up`

---

## Phase 2 — aurora-common

> Ziel: Gemeinsame Basisklassen, die alle anderen Module verwenden.

- [ ] **2.1** `AuditableEntity.java` — `@MappedSuperclass` mit `createdAt`, `updatedAt` (`@PrePersist`, `@PreUpdate`)
- [ ] **2.2** `DomainEvent.java` — `sealed interface` mit `occurredAt()` Methode
- [ ] **2.3** Exception-Hierarchie:
  - `AuroraException.java` (Basis, `RuntimeException`)
  - `NotFoundException.java` (404)
  - `ValidationException.java` (400)
  - `ConflictException.java` (409)
  - `WarehouseUnavailableException.java` (503)
  - `CyclicGraphException.java` (422)
- [ ] **2.4** `PagedResponse.java` — generischer Record-Wrapper für `Page<T>`
- [ ] **2.5** `ErrorResponse.java` — RFC 7807 Problem Detail Record
- [ ] **2.6** `GlobalExceptionHandler.java` — `@RestControllerAdvice`, mappt alle Exceptions auf `ProblemDetail` mit `traceId` aus MDC
- [ ] **2.7** `UuidGenerator.java` — Hilfsmethode `randomUUID()`
- [ ] **2.8** Unit-Test: `GlobalExceptionHandlerTest` — prüft dass `NotFoundException` → HTTP 404 mit korrektem JSON-Body

---

## Phase 3 — aurora-auth

> Ziel: Jede API-Anfrage wird per JWT validiert. Rollen werden aus dem Token extrahiert.

- [ ] **3.1** `AuroraUser.java` — Record mit `id`, `email`, `Set<String> roles` — implementiert `UserDetails`
- [ ] **3.2** `JwtClaimsExtractor.java` — liest `realm_access.roles` aus dem JWT, baut `AuroraUser`
- [ ] **3.3** `SecurityConfig.java` in `aurora-api`:
  - `SecurityFilterChain` Bean
  - OAuth2 Resource Server mit JWT
  - Alle `/api/v1/**` Endpoints erfordern Authentifizierung
  - `/actuator/health` öffentlich
  - CSRF deaktiviert (stateless REST)
- [ ] **3.4** `AuditInterceptor.java` — `HandlerInterceptor`, legt `userId` und `userEmail` in MDC für strukturiertes Logging
- [ ] **3.5** `WebSocketConfig.java` — STOMP-Broker konfigurieren, `/ws` Endpoint, `/topic` Prefix
- [ ] **3.6** Integration-Test: `SecurityIntegrationTest` — prüft dass Anfrage ohne Token → 401, mit gültigem Mock-JWT → 200

---

## Phase 4 — Datenbank-Migrationen (Flyway)

> Ziel: Alle Schemas und Tabellen existieren in PostgreSQL.
> Jedes Modul hat seine eigenen Migrations-Skripte unter `src/main/resources/db/migration/`.

- [ ] **4.1** `aurora-pipeline` Migrationen:
  - `V1__pipeline_create_schema.sql` — `CREATE SCHEMA pipeline`
  - `V2__pipeline_create_tables.sql` — exakt das DDL aus `architecture.md` Abschnitt 6 (`pipelines`, `pipeline_runs`, `node_executions`)
  - `V3__pipeline_create_indexes.sql` — alle Indizes aus Abschnitt 6
- [ ] **4.2** `aurora-sql` Migrationen:
  - `V1__sql_create_schema.sql`
  - `V2__sql_create_tables.sql` — `warehouses`, `query_history`
  - `V3__sql_create_indexes.sql`
- [ ] **4.3** `aurora-storage` Migrationen:
  - `V1__storage_create_schema.sql`
  - `V2__storage_create_tables.sql` — `file_nodes` (self-referential mit `parent_id`)
  - `V3__storage_create_indexes.sql`
- [ ] **4.4** `aurora-catalog` Migrationen:
  - `V1__catalog_create_schema.sql`
  - `V2__catalog_create_tables.sql` — `catalog_tables`
  - `V3__catalog_create_indexes.sql`
- [ ] **4.5** `aurora-compute` Migrationen:
  - `V1__compute_create_schema.sql`
  - `V2__compute_create_tables.sql` — `compute_clusters`, `cost_records`
  - `V3__compute_create_indexes.sql`
- [ ] **4.6** `aurora-notebook` Migrationen:
  - `V1__notebook_create_schema.sql`
  - `V2__notebook_create_tables.sql` — `notebooks`, `notebook_cells`
  - `V3__notebook_create_indexes.sql`
- [ ] **4.7** `aurora-auth` Migrationen:
  - `V1__auth_create_schema.sql`
  - `V2__auth_create_tables.sql` — `audit_events`
- [ ] **4.8** Verifizieren: `./gradlew bootRun` — alle Schemas und Tabellen werden angelegt, keine Flyway-Fehler

---

## Phase 5 — aurora-pipeline

> Ziel: Pipelines können erstellt, gespeichert, abgerufen und als Run gestartet werden.
> WebSocket-Push für Node-Status während der Ausführung.

- [ ] **5.1** Domain-Klassen:
  - `Pipeline.java` — `@Entity`, Schema `pipeline`, `@Version` für optimistisches Locking, `graph_json` als `@Type(JsonType.class)`
  - `PipelineRun.java` — `@Entity`, FK zu `Pipeline`
  - `NodeExecution.java` — `@Entity`, FK zu `PipelineRun`
  - `RunStatus.java` — Enum: `QUEUED, RUNNING, COMPLETED, FAILED, CANCELLED`
  - `PipelineStatus.java` — Enum: `DRAFT, ACTIVE, ARCHIVED`
  - `PipelineGraph.java` — Record mit `validateAcyclic()` (Kahn-Algorithmus wie in `architecture.md` Abschnitt 6)
  - `PipelineNode.java` — Record: `id`, `type`, `label`, `x`, `y`, `config`
  - `PipelineEdge.java` — Record: `source`, `target`
- [ ] **5.2** Repositories:
  - `PipelineRepository.java` — `JpaRepository<Pipeline, UUID>` + Query für `next_run_at <= :now AND status = ACTIVE`
  - `PipelineRunRepository.java`
  - `NodeExecutionRepository.java`
- [ ] **5.3** DTOs (Records):
  - `PipelineDto.java`, `CreatePipelineRequest.java`, `UpdatePipelineRequest.java`
  - `PipelineRunDto.java`, `NodeExecutionDto.java`
  - `NodeStatusUpdate.java` (für WebSocket-Push)
- [ ] **5.4** `PipelineService.java`:
  - `findAll(Pageable)`, `findById(UUID)`
  - `create(CreatePipelineRequest, AuroraUser)` — validiert DAG, persistiert
  - `update(UUID, UpdatePipelineRequest)` — optimistisches Locking, DAG-Validierung
  - `archive(UUID)` — Soft-Delete
- [ ] **5.5** `PipelineExecutionService.java`:
  - `submitRun(UUID pipelineId, AuroraUser user)` — erstellt `PipelineRun` mit Status `QUEUED`, publiziert `RunSubmitted` nach Kafka
  - `cancelRun(UUID runId)` — setzt Status `CANCELLED`, publiziert Event
- [ ] **5.6** `SparkJobBridge.java`:
  - `dispatchSparkJob(PipelineRun run)` — baut Spark-Submit-Request, ruft Spark REST API auf, speichert `spark_application_id`
  - Konfigurierbare Spark-REST-URL via `application.yml`
  - Simulationsmodus: falls Spark nicht verfügbar, Status nach 2s manuell auf `COMPLETED` setzen (für lokale Entwicklung)
- [ ] **5.7** `NodeExecutionTracker.java`:
  - Konsumiert `pipeline.events` Kafka-Topic
  - Updated `NodeExecution`-Status in DB
  - Pusht `NodeStatusUpdate` via `SimpMessagingTemplate` auf `/topic/runs/{runId}`
- [ ] **5.8** Kafka:
  - `PipelineEventProducer.java` — `KafkaTemplate<String, PipelineEvent>`
  - `PipelineEventConsumer.java` — `@KafkaListener(topics = "pipeline.events")`, Pattern Matching auf sealed `PipelineEvent`
  - `PipelineEvent.java` — sealed interface mit Records wie in `architecture.md` Abschnitt 8
- [ ] **5.9** `PipelineController.java` — alle Endpoints aus `architecture.md` Abschnitt 7 (Pipeline-Tabelle)
- [ ] **5.10** `RunProgressController.java` — `@MessageMapping` für WebSocket-Subscriptions
- [ ] **5.11** `@PreAuthorize` auf allen Service-Methoden gemäß Rollen-Tabelle in Abschnitt 10
- [ ] **5.12** Integration-Test: `PipelineServiceIntegrationTest` mit Testcontainers (PostgreSQL + Kafka)

---

## Phase 6 — aurora-sql

> Ziel: SQL-Abfragen gegen konfigurierte Warehouses ausführen, Ergebnis per SSE streamen.

- [ ] **6.1** Domain-Klassen:
  - `Warehouse.java` — `@Entity`, `connection_config` als `@Convert(AesEncryptedConverter.class)` (AES-256-GCM Verschlüsselung des JSONB-Feldes)
  - `QueryHistory.java` — `@Entity`
  - `WarehouseType.java` — Enum: `DATABRICKS, SNOWFLAKE, POSTGRESQL, JDBC_GENERIC`
  - `QueryStatus.java` — Enum: `RUNNING, COMPLETED, FAILED, CANCELLED`
  - `ResultRow.java` — Record: `Map<String, Object> columns`
- [ ] **6.2** `WarehouseAdapter.java` — Interface exakt wie in `architecture.md` Abschnitt 4.2
- [ ] **6.3** Adapter-Implementierungen:
  - `JdbcGenericAdapter.java` — funktioniert mit jedem JDBC-Treiber, Basis-Implementierung
  - `PostgreSqlAdapter.java` — extends JdbcGenericAdapter, setzt PostgreSQL-Dialect
  - `DatabricksAdapter.java` — Stub mit `UnsupportedOperationException` + TODO-Kommentar (echter JDBC-Treiber lizenzpflichtig)
  - `SnowflakeAdapter.java` — Stub analog
- [ ] **6.4** `ConnectionPoolManager.java` — `ConcurrentHashMap<UUID, HikariDataSource>`, Lazy-Init, Eviction bei Config-Update
- [ ] **6.5** `WarehouseRegistry.java` — sammelt alle `WarehouseAdapter` Beans per `@Autowired List<WarehouseAdapter>`
- [ ] **6.6** `AesEncryptedConverter.java` — `@Converter`, ver-/entschlüsselt `connection_config` mit Key aus `AURORA_ENCRYPTION_KEY` Env-Variable
- [ ] **6.7** `SqlExecutionService.java`:
  - `executeQuery(SqlExecuteRequest, UUID userId)` — persistiert History, startet Virtual Thread, gibt `queryId` zurück
  - `streamResults(UUID queryId, SseEmitter emitter)` — liest aus JDBC-ResultSet, sendet Batches à 500 Rows, schließt Emitter am Ende
- [ ] **6.8** `QueryHistoryService.java` — CRUD + Pagination
- [ ] **6.9** `SqlController.java` — alle Endpoints aus Abschnitt 7 (SQL-Tabelle) inkl. SSE-Endpoint
- [ ] **6.10** `WarehouseController.java` — CRUD + `/test` Endpoint
- [ ] **6.11** `SqlEventProducer.java` — publiziert `sql.jobs` Events nach Kafka
- [ ] **6.12** Integration-Test: `SqlExecutionIntegrationTest` — führt echte SQL-Query gegen Testcontainers-PostgreSQL aus, prüft SSE-Stream

---

## Phase 7 — aurora-storage

> Ziel: Dateien hochladen, herunterladen, in einer virtuellen Ordnerstruktur verwalten.

- [ ] **7.1** Domain-Klassen:
  - `FileNode.java` — `@Entity`, self-referential `parent_id`, `type` Enum `FILE/FOLDER`
  - `FileType.java` — Enum: `FILE, FOLDER`
- [ ] **7.2** `FileNodeRepository.java` — inkl. `@Query` mit rekursivem CTE (native SQL) für Subtree-Navigation
- [ ] **7.3** `S3ClientConfig.java` — `S3Client` Bean mit konfigurierbarem Endpoint (MinIO oder AWS S3)
- [ ] **7.4** `FileUploadService.java`:
  - Dateien ≤ 5 MB: `PutObject`
  - Dateien > 5 MB: Multipart-Upload (`CreateMultipartUpload` → `UploadPart` × N → `CompleteMultipartUpload`)
  - SHA-256 Prüfsumme verifizieren (Header `X-Checksum` vs. Server-ETag)
  - S3-Key-Schema: `files/{ownerId}/{uuid}/{filename}`
- [ ] **7.5** `FileDownloadService.java`:
  - Dateien < 10 MB: direkt proxyen (Response-Stream)
  - Dateien ≥ 10 MB: Presigned URL (15 min Gültigkeit), Redirect
- [ ] **7.6** `FileTreeService.java` — Navigation, Suche (ILIKE auf `name`), Move/Rename
- [ ] **7.7** `FileController.java` — alle Endpoints aus Abschnitt 7 (Storage-Tabelle)
- [ ] **7.8** Integration-Test: `FileUploadIntegrationTest` mit Testcontainers-MinIO

---

## Phase 8 — aurora-catalog

> Ziel: Tabellen und Schemas aus angebundenen Warehouses entdecken und durchsuchbar machen.

- [ ] **8.1** Domain-Klassen:
  - `CatalogTable.java` — `@Entity`, `columns_json` als JSONB
  - `CatalogColumn.java` — Record: `name`, `dataType`, `nullable`, `comment`
- [ ] **8.2** `CatalogTableRepository.java`
- [ ] **8.3** `CatalogSyncService.java`:
  - `syncAll()` — iteriert alle aktiven Warehouses, ruft `INFORMATION_SCHEMA.TABLES` ab, upserted `catalog_tables`
  - `@Scheduled(cron = "0 0 */6 * * *")` — alle 6 Stunden automatisch
- [ ] **8.4** `CatalogQueryService.java` — mit `@Cacheable("catalog-tables")` und `@CacheEvict` nach Sync
- [ ] **8.5** `LineageService.java` — parst `query_history.sql_text` (einfaches Regex auf `FROM`/`JOIN`), baut Lineage-Graph als `Map<String, Set<String>>`
- [ ] **8.6** `CatalogController.java` — alle Endpoints aus Abschnitt 7 (Catalog-Tabelle)

---

## Phase 9 — aurora-compute

> Ziel: Cluster registrieren, starten/stoppen, Gesundheitszustand überwachen.

- [ ] **9.1** Domain-Klassen:
  - `ComputeCluster.java` — `@Entity`, `config_json` als JSONB
  - `ClusterStatus.java` — Enum: `STOPPED, STARTING, RUNNING, STOPPING, ERROR`
  - `ClusterProvider.java` — Enum: `DATABRICKS, SPARK_K8S`
  - `CostRecord.java` — `@Entity`, tägliche Kosten pro Cluster
- [ ] **9.2** `ClusterAdapter.java` — Interface: `start(cluster)`, `stop(cluster)`, `getStatus(cluster)`
- [ ] **9.3** `SparkK8sAdapter.java` — ruft Kubernetes API auf (oder gibt simulierten Status zurück falls nicht verfügbar)
- [ ] **9.4** `DatabricksClusterAdapter.java` — Stub
- [ ] **9.5** `ClusterService.java` — Lifecycle-Management, ruft passenden Adapter auf
- [ ] **9.6** `HealthCheckService.java` — `@Scheduled(fixedDelay = 30_000)`, pingt alle `RUNNING` Cluster, publiziert `compute.state` nach Kafka bei Status-Änderung
- [ ] **9.7** `ComputeEventProducer.java` — Kafka `compute.state`
- [ ] **9.8** `ComputeController.java` — alle Endpoints aus Abschnitt 7 (Compute-Tabelle)

---

## Phase 10 — aurora-notebook

> Ziel: Notebooks mit Cells erstellen, Cells ausführen, Output per WebSocket streamen.

- [ ] **10.1** Domain-Klassen:
  - `Notebook.java` — `@Entity`, `s3_key` für `.ipynb`-Datei in MinIO
  - `NotebookCell.java` — `@Entity`, `outputs` als JSONB, `cell_type` Enum `CODE/MARKDOWN`
  - `CellType.java` — Enum
- [ ] **10.2** `NotebookService.java` — CRUD, autosave: bei Cell-Änderung neues `.ipynb` nach MinIO schreiben
- [ ] **10.3** `KernelSessionManager.java` — hält `Map<UUID, KernelSession>`, Lazy-Init, Timeout nach 30 min Inaktivität
- [ ] **10.4** `CellExecutionService.java`:
  - Sendet Code an Spark (simuliert: führt mit `ScriptEngine` / Nashorn / Groovy lokal aus für einfache Ausdrücke)
  - Streamt stdout/stderr/result als Events nach Kafka `notebook.output`
- [ ] **10.5** `NotebookEventProducer.java` / `NotebookEventConsumer.java` — Kafka `notebook.output`
- [ ] **10.6** `NotebookController.java` — alle Endpoints aus Abschnitt 7 (Notebook-Tabelle)
- [ ] **10.7** `NotebookKernelController.java` — `@MessageMapping` für WebSocket Cell-Output-Streaming

---

## Phase 11 — Querschnittsthemen

> Ziel: Resilience, Caching, Metriken, Audit-Trail vervollständigen.

- [ ] **11.1** Resilience4j konfigurieren:
  - `application.yml` Einträge exakt wie in `architecture.md` Abschnitt 11
  - `@CircuitBreaker(name = "warehouse-jdbc")` auf `SqlExecutionService.executeQuery()`
  - `@Retry(name = "spark-submit")` auf `SparkJobBridge.dispatchSparkJob()`
- [ ] **11.2** Redis-Cache konfigurieren:
  - `RedisCacheConfig.java` — definiert alle Cache-Namen mit TTLs aus Abschnitt 12
  - `@EnableCaching` in `aurora-api`
- [ ] **11.3** Rate-Limiting:
  - `RateLimitFilter.java` — `OncePerRequestFilter`, Redis Token-Bucket auf `POST /api/v1/sql/execute` (100 req/min pro User)
  - `X-RateLimit-Remaining` Header setzen
- [ ] **11.4** Idempotenz:
  - `IdempotencyFilter.java` — liest `Idempotency-Key` Header, prüft Redis, speichert Response
  - Anwenden auf `POST /api/v1/pipelines/{id}/run`
- [ ] **11.5** Audit-Trail:
  - `AuditEventProducer.java` — publiziert auf `audit.log` Kafka-Topic
  - `AuditPersistenceConsumer.java` — konsumiert `audit.log`, persistiert in `auth.audit_events`
  - `AuditInterceptor.java` (aus Phase 3) vervollständigen: nach jeder mutierenden Anfrage publizieren
- [ ] **11.6** Micrometer Metriken:
  - `PipelineMetrics.java` — Counter für runs (submitted/completed/failed), Timer für Ausführungszeit
  - `SqlMetrics.java` — Timer für Query-Latenzen pro Warehouse-Typ
  - `StorageMetrics.java` — Counter für Upload-Bytes
- [ ] **11.7** OpenTelemetry:
  - `opentelemetry-javaagent.jar` in Docker-Image einbinden
  - `OTEL_EXPORTER_OTLP_ENDPOINT` in `docker-compose.yml` auf lokalen Tempo-Container zeigen
- [ ] **11.8** Logback strukturiertes JSON:
  - `logback-spring.xml` mit `logstash-logback-encoder`
  - `traceId` und `spanId` automatisch aus MDC

---

## Phase 12 — ArchUnit & Tests

> Ziel: Modul-Grenzen sind maschinell durchgesetzt. Keine versteckten Abhängigkeiten.

- [ ] **12.1** `ModuleBoundaryTest.java` in `aurora-api`:
  - `pipeline` darf nicht `sql` importieren (und alle anderen Kreuzabhängigkeiten)
  - `domain`-Pakete dürfen nicht von `org.springframework` abhängen
  - Controller dürfen nicht direkt auf Repositories zugreifen
- [ ] **12.2** Testabdeckung prüfen: `./gradlew test jacocoTestReport` — Ziel ≥ 80% Line Coverage pro Modul
- [ ] **12.3** Spring Cloud Contract:
  - Contract-Stub für `POST /api/v1/pipelines/{id}/run` (Request/Response)
  - Contract-Stub für `POST /api/v1/sql/execute`

---

## Phase 13 — Deployment-Vorbereitung

> Ziel: Das Projekt ist containerisiert und Helm-Chart ist bereit.

- [ ] **13.1** `Dockerfile` erstellen:
  - Multi-stage Build: `gradle:8.8-jdk21` für Build, `eclipse-temurin:21-jre-alpine` für Runtime
  - `ENTRYPOINT ["java", "-jar", "aurora-backend.jar"]`
- [ ] **13.2** `.dockerignore` erstellen
- [ ] **13.3** `helm/aurora-backend/` Verzeichnis mit Struktur aus `architecture.md` Abschnitt 15:
  - `Chart.yaml`, `values.yaml`, `values-dev.yaml`, `values-prod.yaml`
  - Templates: `deployment.yaml`, `service.yaml`, `ingress.yaml`, `hpa.yaml`, `pdb.yaml`, `configmap.yaml`, `secret.yaml`
- [ ] **13.4** `.github/workflows/ci.yml` erstellen:
  - Trigger: `push` auf `main`, `pull_request`
  - Jobs: compile → archUnit → integrationTest → docker build
- [ ] **13.5** `README.md` für das Backend-Repo erstellen:
  - Voraussetzungen (Java 21, Docker)
  - Schnellstart: `docker-compose up -d && ./gradlew bootRun`
  - Verfügbare Profile
  - Link zu `architecture.md`

---

## Abschluss-Checkliste

- [ ] `./gradlew build` läuft ohne Fehler durch
- [ ] `./gradlew test` — alle Tests grün
- [ ] `docker-compose up -d && ./gradlew bootRun` — Anwendung startet, alle Flyway-Migrationen laufen durch
- [ ] `http://localhost:8080/swagger-ui.html` — OpenAPI-Dokumentation erreichbar
- [ ] `http://localhost:8080/actuator/health` — gibt `{"status":"UP"}` zurück
- [ ] ArchUnit-Tests: keine Modul-Grenzen verletzt
- [ ] `dokumentation.md` ist vollständig und auf aktuellem Stand

---

## Abbruch-Template

Falls du abbrechen musst, kopiere diesen Block ans Ende von `dokumentation.md`:

```
## ⚠️ Abgebrochen

**Letzter abgeschlossener Task:** [z.B. "5.9 — PipelineController.java fertig"]
**Aktuell in Bearbeitung:** [z.B. "5.10 — RunProgressController.java, Datei angelegt aber @MessageMapping fehlt noch"]
**Nächster Schritt für den nächsten Claude:** [konkreter erster Schritt]
**Offene Fragen / Probleme:** [falls vorhanden]
```

Und in `tasks.md` beim unterbrochenen Task:

```
- [~] **5.10** RunProgressController.java
  > Abgebrochen bei: Datei erstellt, `@MessageMapping` für `/subscribe/{runId}` fehlt noch
```
