# Technical Design Document (TDD)

**TechTalks | Software Engineering Internship — November 2026**  
**RouteBook – Distributor Sales & Stock Management**

## Document Control

| Field | Team response |
|---|---|
| Project name | RouteBook – Distributor Sales & Stock Management |
| Development track | Next.js (Full-Stack) |
| Team leader | Ali Jabak |
| Team responsibilities | Ali Jabak — data model, migrations, seed, and team coordination. Hussein Al Masri — load validation and duplicate-safe persistence. Ammar Khalil — van-loading UI and save integration. Mahmoud Ballout — stock display and end-to-end verification. Assign later feature work in Jira. |
| TDD version | 0.1 |
| Last updated | 2026-11-21 |
| PRD reference | [RouteBook PRD, draft v0.1](https://chatgpt.com/library?file_id=libfile_663ff227458481919388537d1a17d551&account_id=personal) |
| Review status | Team review completed 2026-12-01; Sprint 3 development authorized by TechTalks per team-lead confirmation; open technical checklist items remain |

### Executive Technical Summary

We are building RouteBook for a sales rep who works with one van. The rep can load stock, record a sale and a payment, and check the totals at the end of the day. We plan to use Next.js for the screens and server code, with Prisma to read and write data in PostgreSQL. If an operation changes both the stock and the sale, the server will save both changes together. This draft describes the design we plan to review as a team.

### Requirements Traceability

| PRD ID | Requirement | Component | Test |
|---|---|---|---|
| R1 | Select product and customer | Reference-data query and selectors | T-01 |
| R2 | Load van stock | Load form, stock service, PostgreSQL | T-02, T-07 |
| R3 | Record sale | Sale form and transactional sales service | T-03, T-06 |
| R4 | Record payment and calculate balance | Payment service and balance query | T-04, T-07 |
| R5 | Reconcile day and trace corrections | Daily summary and correction service | T-05, T-08, T-09 |

## 1. Technology Stack

| Layer | Technology | Responsibility and rationale |
|---|---|---|
| UI | Next.js, React, TypeScript | Browser forms and reconciliation view within the assigned development track |
| Backend | Next.js server modules and proposed Server Actions | Keep validation and transaction logic beside the UI in one application |
| Database | PostgreSQL, proposed | Relational constraints and transactions across inventory and payments |
| ORM | Prisma, proposed | Typed queries, schema migrations, and fixture initialization |
| Authentication | Ali | Single-representative login with a signed HMAC session cookie; credentials and signing secret come from local/server environment configuration |
| Storage and background processing | None planned | The workflow uses structured data and immediate confirmation |
| Hosting | TBD, Ali | Confirm the application host, hosted database, cost, and limits before demo deployment |
| Testing and CI | Test runner and browser tool TBD, Mahmoud. GitHub Actions proposed for PR checks | Verify database behavior and the browser workflow |

We plan to keep the screens and server code in one Next.js app so the team has one app to deploy. PostgreSQL runs separately. Payments are entered by the rep, so the MVP does not need a payment gateway. We will record the framework and runtime versions once the project dependencies are set up.

## 2. System Architecture

### 2.1 Architecture Diagram

```mermaid
flowchart TD
    Rep["Van sales representative"] --> UI["Next.js browser interface"]
    UI --> Boundary["Server session and permission checks"]
    Boundary --> Services["Reference data, inventory, sales, payments, reconciliation"]
    Services -->|Prisma queries and transactions| DB["PostgreSQL"]
    DB -->|Records or transaction result| Services
    Services -->|Validated result or error| UI
```

### 2.2 Component Responsibilities

| Component | Inputs | Outputs |
|---|---|---|
| Browser UI | Selected records, quantities, payment amounts | Validated form submissions and displayed results |
| Protected server operations | Session and typed operation input | Domain result or field/conflict error |
| Domain services | Authorized actor, operation input, database state | Transactional updates and calculated totals |
| PostgreSQL | Queries, writes, and constraints | Persistent state and consistent read results |

### 2.3 Primary Request / Data Flow

1. The representative selects a product and submits a load with a stable request ID.
2. The server checks the session and permission, validates input, and records the load and stock increment together.
3. The sales service verifies the customer and locks the affected stock row before checking available quantity and recording the sale.
4. The payment service records full or partial payment and returns the remaining amount due. If collected at sale creation, the initial payment shares the sale transaction.
5. Reconciliation reads a consistent snapshot. For the selected date it reports loads, sales, payments by payment date, and amounts due on sales from that date. The live stock view uses VanStock. A correction writes an audit record and updates linked totals inside one transaction.

### 2.4 Architecture Boundaries

The Next.js app handles the screens and the rules for saving transactions. PostgreSQL stores the records. The browser keeps what the rep is typing and the ID for each submission. For the demo, we will use one van, an internet connection, and made-up data.

## 3. Data Model & ERD

Proposed schema for the single-product sale workflow in the PRD. A load may contain multiple products.

```mermaid
erDiagram
    PRODUCT ||--o| VAN_STOCK : tracks
    PRODUCT ||--o{ VAN_LOAD_ITEM : appears_in
    VAN_LOAD ||--|{ VAN_LOAD_ITEM : contains
    PRODUCT ||--o{ SALE : sold_as
    CUSTOMER ||--o{ SALE : places
    SALE ||--o{ PAYMENT : receives
    SALE ||--o{ SALE_CORRECTION : audited_by
    VAN_LOAD {
        uuid id PK
        uuid request_id UK
    }
    VAN_LOAD_ITEM {
        uuid id PK
        uuid load_id FK
        uuid product_id FK
    }
    PRODUCT {
        uuid id PK
    }
    VAN_STOCK {
        uuid product_id PK, FK
    }
    CUSTOMER {
        uuid id PK
    }
    SALE {
        uuid id PK
        uuid customer_id FK
        uuid product_id FK
        uuid request_id UK
    }
    PAYMENT {
        uuid id PK
        uuid sale_id FK
        uuid request_id UK
    }
    SALE_CORRECTION {
        uuid id PK
        uuid sale_id FK
        uuid request_id UK
    }
```

### 3.2 Entity Catalog

| Entity | Purpose |
|---|---|
| Product, Customer | Identify the records selected during a transaction |
| VanStock | Store stock available per product and provide a lockable row |
| VanLoad, VanLoadItem | Store a load and the quantities loaded per product |
| Sale | Store the selected product and customer, quantity, and price |
| Payment | Store a collection against a sale |
| SaleCorrection | Store who changed a sale, when, why, and the before/after values |

### 3.3 Data Lifecycle

Seed sample products and customers for development. Mark products or customers inactive when they should no longer be selectable. Keep old transactions available. If a product or customer is linked to a transaction, mark the record inactive when needed and keep it in the database. Keep load and payment records. To change the quantity on a sale, use the correction action so there is a record of the change. Store actor IDs from the session. Final account storage depends on the authentication choice.

## 4. Database Schema & Data Integrity

### 4.1 Core Table Schemas

Types and constraints below are proposed. UUIDs identify records. Required fields are shown in the schema, with nullable fields explicitly marked.

| Table | Fields, types, and constraints | Indexes and validation |
|---|---|---|
| Product | id UUID PK, sku text unique, name text, unit text, active boolean default true | Require non-empty SKU, name, and unit. Demo product TEST-01. |
| Customer | id UUID PK, display_name text, active boolean default true | Require non-empty name. Demo customer Demo Shop. |
| VanStock | product_id UUID PK/FK, quantity integer default 0, updated_at timestamptz | Quantity >= 0. Initialize one row per available product. |
| VanLoad | id UUID PK, request_id UUID unique, request_fingerprint text, actor_id text, business_date date, created_at timestamptz | Index business_date. Require at least one valid line. |
| VanLoadItem | id UUID PK, load_id UUID FK, product_id UUID FK, quantity integer | Unique load_id + product_id. Quantity > 0. Index product_id for history queries. |
| Sale | id UUID PK, request_id UUID unique, request_fingerprint text, customer_id UUID FK, product_id UUID FK, actor_id text, quantity integer, unit_price_cents integer, version integer default 1, business_date date, created_at timestamptz | Index business_date, customer_id, and product_id. Quantity and price > 0, with bounds that keep arithmetic in range. Sale total = quantity × unit price. |
| Payment | id UUID PK, request_id UUID unique, request_fingerprint text, sale_id UUID FK, actor_id text, amount_cents integer, business_date date, created_at timestamptz | Index sale_id and business_date. Amount > 0 and no greater than remaining balance at commit. |
| SaleCorrection | id UUID PK, request_id UUID unique, request_fingerprint text, sale_id UUID FK, actor_id text, reason text, old_quantity integer, new_quantity integer, old_total_cents integer, new_total_cents integer, before_version integer, created_at timestamptz | Index sale_id + created_at. Reason non-empty. Unique sale_id + before_version. Append-only. |

Foreign keys restrict deletion of referenced records. Proposed demo convention is whole units and USD cents. Multi-currency handling stays outside the MVP. Confirm real unit rules and the business-day cutoff before locking the data contract.

### 4.2 Cross-Entity Integrity Rules

| Rule | Enforcement | Failure |
|---|---|---|
| Available stock remains nonnegative | Lock stock row before changing it and enforce database quantity check | Reject without writing a sale or correction |
| Payment cannot exceed sale balance | Lock sale row before reading payments or processing a correction | Reject and preserve the existing balance |
| Repeated operation applies once | Unique request ID per write operation type, verified against actor and original normalized input | Return existing operation on exact retry or a conflict if input differs |
| Correction preserves audit and balances | Update stock and sale and insert audit row in one transaction | Roll back every write if any step fails |

### 4.3 Transactions & Concurrency

When the rep saves a load, we save the load record, its items, and the new stock quantities in one transaction. If the load contains several products, we lock the stock rows in product ID order. When a sale changes stock, we lock the stock row before checking the available quantity. When correcting a sale, we lock the sale first and then the stock row. When saving a payment, we lock the sale before calculating how much is still owed. The correction also checks the sale version so it cannot overwrite a newer edit.

We save a fingerprint of the original submission with each operation. It includes who submitted it, the operation type, and the original inputs in a consistent format. A correction keeps the original sale fingerprint intact. If two identical requests arrive together, the database accepts one. The other request rolls back, then reads the saved record. A matching retry gets the same operation ID, and the screen loads the latest totals. If a database error is temporary, retry with the same ID.

## 5. API & Interface Design

### 5.1 Operation Overview

| ID | Proposed interface | Role | PRD |
|---|---|---|---|
| OP-01 | listProductsAndCustomers | Representative | R1 |
| OP-02 | loadVanStock, readVanStock | Representative | R2 |
| OP-03 | recordSale | Representative | R3 |
| OP-04 | recordPayment | Representative | R4 |
| OP-05 | getDailyReconciliation, correctSaleQuantity | Representative, correction permission subject to review | R5 |

### 5.2 Detailed Contracts

| Operation | Input | Success and database changes | Failure and retry |
|---|---|---|---|
| loadVanStock | requestId UUID, nonempty items of productId UUID and positive integer quantity, each product once | Returns load ID and saved quantities. Records load and increments stock together. | Reject invalid/inactive product or invalid quantity. A matching retry returns the prior load ID. |
| recordSale | requestId UUID, customerId UUID, productId UUID, positive quantity and unitPriceCents, optional positive initialPaymentCents | Returns sale ID, sale total, collected amount, and amount due. Decrements stock and optionally records initial payment atomically. | Reject missing records, insufficient stock, invalid totals, or excessive initial payment. Same-ID replay creates no extra sale or payment. |
| correctSaleQuantity | requestId UUID, saleId UUID, expectedVersion integer, newQuantity positive integer, non-empty reason | Returns correction ID, updated sale version, stock, and amount due. Keeps existing payments and records audit values. | Reject stale versions, insufficient stock, or totals below already-collected payments. Check exact retry before applying the version check. |

All operations require a valid session and server-side permission. Return structured errors such as INVALID_INPUT, UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, CONFLICT, INSUFFICIENT_STOCK, and UNAVAILABLE. Derive actor and date server-side. An initial payment generated inside a sale uses a server-generated payment request ID. A standalone payment requires its own stable client request ID.

## 6. Authentication, Authorization & Privacy

| Action | Unauthenticated visitor | Van sales representative |
|---|---|---|
| Read reference data, stock, and daily totals | Deny | Allow within assigned single-van scope |
| Load stock, record a sale, or collect a payment | Deny | Allow within scope |
| Correct sale quantity | Deny | Proposed allow within scope with reason and audit record |

A separate office role is TBD. Validate the signed representative session and operation permission server-side before reads or writes. The representative session uses an HMAC-signed, HTTP-only, SameSite Strict cookie, Secure in production, with an eight-hour expiry and a signing secret from server environment configuration. Validate recognized IDs, quantities, allowed sizes, and monetary ranges server-side. Keep credentials and secrets in server environment configuration. Demo records use fictional customer display names and product data. Use HTTPS for hosted access and restrict database credentials to the application. The main risk is someone changing stock or balances without permission. We will record the representative actor on each operation.

## 7. Business Rules, State Transitions & Failure Cases

| Scenario | Enforcement | User feedback |
|---|---|---|
| Sale exceeds stock | Transaction locks and verifies available quantity | Show available quantity and keep the form editable |
| Same submission is retried | Compare stored request identity and original input | Show previous confirmation or a conflict |
| Payment exceeds amount due | Lock sale and recalculate remaining balance | Show the updated amount due |
| Correction changes the sale total | Recheck stock and collected payments. Keep actor, reason, time, and before/after values. | Show new totals or explain why the correction failed |
| Database unavailable | Roll back the write operation on failure | Show retry guidance. Reuse the operation ID if the result is uncertain. |

We will use the sale total and recorded payments to show whether a sale is unpaid, partially paid, or paid. A correction can change that status. The rep can reopen the daily summary to see the updated totals. The team still needs to decide whether closing a day should lock it.

## 8. Testing & Quality Strategy

| Test | Level | Scenario and pass condition |
|---|---|---|
| T-01 | Integration | Active products and customers are selectable. Reject inactive IDs for new transactions. |
| T-02 | Integration | Load 100 units from zero. A retry leaves stock at 100 with one load record. |
| T-03 | Integration | Sell 20 of 100 units at USD 2 each. Record one USD 40 sale and leave 80 available. |
| T-04 | Unit and integration | USD 25 payment against USD 40 leaves USD 15 due. Accept exact remaining payment and reject excess or negative amounts. |
| T-05 | End-to-end | Load, sell, pay, reconcile, and correct through the UI. Compare the exact values below. |
| T-06 | Integration | Two concurrent 15-unit sales with 20 available produce one sale and leave five units. |
| T-07 | Integration | Same ID with different input returns a conflict. Exact concurrent retries commit only once. |
| T-08 | Integration | Reject a stale correction, a correction below the amount already paid, and a request with no valid session. Preserve committed totals. |
| T-09 | Integration | Inject a write failure before commit. Verify that no partial change remains and replay commits only once. |

### Primary MVP Acceptance Test

Start with a synthetic product, a synthetic customer, and zero stock on one business date. Load 100 units and sell 20 for USD 40. Collect USD 25 and verify 80 units remaining, USD 25 collected, and USD 15 due. Correct the sale to 15 units and verify 85 units remaining, USD 30 sale total, USD 25 collected, USD 5 due, and one audit entry with the original and corrected values. Repeat the original submissions and verify they do not change stock or financial totals. Manually check form labels, keyboard navigation, mobile layout, and visible feedback.

## 9. Development Workflow & Deployment

| Environment | Purpose | Plan |
|---|---|---|
| Local | Develop and test | Next.js with a separate development database and repeatable synthetic seed |
| Demo/staging | Team and mentor review | Hosted application and database, both TBD. Synthetic fixtures only. |
| Production | If required by TechTalks | TBD after MVP review and confirmation of data and hosting expectations |

Use the private techtalks-routebook repository. Confirm its default branch and connect feature branches and PRs to Jira. Mahmoud is the proposed reviewer for Ali's database handoff, with Hussein involved in integrity review. PRs should report the checks actually run. Proposed CI checks are lint, build, tests, and migration verification against a disposable database. Local database, migration, seed, and representative sign-in setup are documented in the README. Keep DATABASE_URL and all representative credentials in local or deployment secret configuration. Log request IDs and failure categories with sensitive details omitted. If a release fails, we want to be able to switch back to the previous app version. Before changing the database, check that the previous app can still use it or test how to restore the database.

## 10. Technical Risks & Design Decisions

| Risk | Probability / impact | Mitigation and contingency | Proposed owner |
|---|---|---|---|
| Concurrent sales oversell stock | Medium / High | Lock stock rows, check available quantity in the transaction, reject and refresh after conflict | Ali |
| Retried write operations count twice | High / High | Stable request IDs, unique constraints, and fingerprint verification | Hussein |
| Sale correction changes balances inconsistently | Medium / High | Lock sale and stock, verify version and payment totals, write audit in the transaction | Ali |

| Decision | Alternative | Rationale and trade-off |
|---|---|---|
| One Next.js application | Separate API service | Fewer deployments for the MVP. Keep domain functions independent of the UI for testing. |
| PostgreSQL with an explicit stock balance row | Derive stock from every historical entry on each write | A lockable row simplifies concurrent sales. All stock-changing operations must keep it synchronized with history. |
| Audited quantity correction | Delete and recreate the sale | Keeps linked payments and original values. Requires a transaction and a version check. |

| Open question | Owner | Resolve by |
|---|---|---|
| Confirm whole units, price entry, business-day boundary, and the quantity correction scenario | Ali with team | Schema and domain contract review |
| Confirm authentication, account storage, and correction permissions | Ali with team | Protected demo |
| Confirm action signatures and loading payload | Hussein and Ammar | Load UI integration |
| Confirm test runner, hosting, and CI setup | Mahmoud and Ali | Demo readiness |

## 11. Implementation Readiness & Milestones

| Milestone | Completion condition |
|---|---|
| M1 — Architecture baseline | Team confirms stack and module boundaries |
| M2 — Data and contracts | Team aligns ERD, schema, validation, and contracts with the PRD |
| M3 — Security and quality | Permission checks and failure tests pass on synthetic data |
| M4 — Demo readiness | A teammate follows the setup guide successfully, and the team reviews the full MVP demo |

**First implementation slice:** Seed one product, load it through the UI, view updated stock, and confirm that repeating the same load does not double-count.  
**Open dependencies:** PRD review and team confirmation of the proposed schema and contracts. Authentication and hosting decisions are required for the protected hosted demo.

## 12. Final Review Checklist

- [ ] Confirm PRD version and scope with the team.
- [ ] Review both diagrams against the selected stack and schema.
- [ ] Confirm primary keys, foreign keys, constraints, retry handling, and transaction boundaries.
- [ ] Validate operation contracts, roles, privacy, and failure responses.
- [ ] Run the traceability tests, including concurrency and duplicate cases.
- [ ] Verify onboarding, CI checks, and demo deployment steps.
- [ ] Record reviewers, outcomes, and remaining decisions.

| Reviewer | Focus | Review status |
|---|---|---|
| Ali Jabak | PRD alignment, architecture, schema | Reviewed per team-lead confirmation (2026-12-01) |
| Hussein Al Masri | Validation, save contract, duplicates | Reviewed per team-lead confirmation (2026-12-01) |
| Ammar Khalil | UI flow and integration | Reviewed per team-lead confirmation (2026-12-01) |
| Mahmoud Ballout | Stock read, setup verification, E2E tests | Reviewed per team-lead confirmation (2026-12-01) |

**Final team status:** Team review completed; technical checklist remains open. **Version submitted:** Not submitted.


