# Product Requirements Document (PRD)

**TechTalks | Software Engineering Internship — November 2026**  
**Document type:** Team PRD · **Status:** Draft for team review · **Version:** 0.1

> **Purpose**  
> Define what the RouteBook MVP must deliver, who it is intended to serve, and how the team will verify its success. This document records product requirements and does not specify technical implementation.

## Document Control

| Field | Team response |
|---|---|
| Project name | RouteBook – Distributor Sales & Stock Management |
| Development track | Next.js (Full-Stack) |
| Team leader | Ali Jabak |
| Team members | Ali Jabak, Hussein Al Masri, Ammar Khalil, Mahmoud Ballout |
| PRD version | 0.1 |
| Last updated | 2026-11-15 |
| Discovery & Validation document | [Approved Project Discovery & Validation Template](https://app.notion.com/p/a467f249bc70839b845c81df99cb0d97) |
| Review status | Team review completed 2026-12-01; requirements remain a draft; Sprint 3 development authorized by TechTalks per team-lead confirmation |

> **Executive summary:** RouteBook is proposed for small distributors and van sales representatives who manage stock, sales, collections, and customer balances while serving local shops. The MVP focuses on one day’s workflow: load van stock, record a customer sale and full or partial payment, then reconcile stock, cash, and balances. The problem and local demand remain unvalidated with RouteBook users because the team has not conducted interviews.

---

## 1. Problem & Target Users

### 1.1 Problem Statement

Small distributors and van sales representatives serving local shops need to track the stock carried in a van, customer sales, collected payments, and outstanding balances. The team’s proposal states that paper invoices, notebooks, or spreadsheets and manual end-of-day checks may be used, but the team has not verified these current practices with RouteBook users. Errors or delays in records could make it harder to reconcile stock and money at the end of a day; this impact remains a hypothesis pending local user validation.

### 1.2 Primary User

- **Primary user / role:** A van sales representative working for a small distributor.
- **Relevant context:** The representative starts a workday with stock loaded onto a van, visits local shops, records a sale and any payment received, and closes the day by reconciling remaining stock, cash, and customer balances.
- **Primary need:** Keep a clear, consistent record of stock loaded, sales made, money collected, and amounts still owed during the daily route.
- **Validation status:** This user role and need are based on the approved project proposal and secondary research; they have not been confirmed through RouteBook team interviews.

**Secondary users (only if necessary):** A distributor or office staff member who reviews the representative’s end-of-day reconciliation. Their exact role and permissions are not yet validated and must be clarified during product and technical review.

### 1.3 Evidence From Discovery

The evidence below comes from the team’s approved proposal and published secondary sources. It is not primary research conducted by the RouteBook team.

| Finding | Evidence or source | Implication for the MVP |
|---|---|---|
| In Lebanon, cash-van representatives are described as delivering goods, collecting payments from retailers, managing van stock, and meeting sales and receivables targets. | WFP, *Exploring Food Assistance Programmes: Evidence for Lebanon*, based in part on the WFP Lebanon Trader Survey 2015. [Source](https://www.calpnetwork.org/wp-content/uploads/2020/01/exploring-food-assistance-programmes-evidence-for-lebanon-wfp.pdf) | The proposed journey combines stock, sale, collection, and end-of-day reconciliation. These tasks are relevant examples, not proof of RouteBook user demand. |
| A published Lebanese distributor case study describes van sales involving USD and LBP cash, limits on selling beyond van stock, and different handling for saleable, damaged, or expired returns. | Al Jawad Software House, unnamed Lebanese packaged-goods distributor case study. [Source](https://www.al-jawad.ae/case-studies/packaged-goods-van-sales-dual-currency-lebanon) | Currency handling and returns are relevant context, but the approved MVP explicitly excludes returns workflows. Currency rules for RouteBook are not yet defined. |
| Research involving small-store owners in emerging markets reports informal ordering decisions, immediate cash payment in some van-sales settings, and cash availability affecting order size. | Boulaksil et al., *Understanding the fragmented demand for transportation – Small traditional retailers in emerging markets*, Transportation Research Part A (2019). [Source](https://pure.uvt.nl/ws/portalfiles/portal/78302619/1-s2.0-S0965856419300953-main.pdf) | Customer payment and balance recording may be relevant, but the study is not specific to RouteBook’s intended local users. |
| The team’s approved proposal identifies paper invoices, notebooks, spreadsheets, and manual day-end checks as the current workaround. | RouteBook one-page proposal submitted to TechTalks and approved by email on 2026-11-11. This is the team’s proposal, not independently verified user evidence. | The MVP should test whether recording a sale and payment and reconciling totals can be done accurately in one workflow. |

**Unvalidated assumptions:**

- RouteBook’s intended local users experience frequent errors or delays with stock, sale, payment, or balance records.
- The proposed end-of-day workflow matches how local distributors and van sales representatives actually work.
- Users need both full and partial payment recording in the MVP.
- The team’s described paper, notebook, or spreadsheet workaround is used by the target users.
- Users would adopt RouteBook and find the proposed workflow valuable.
- Currency handling and account rules for the MVP are not yet specified.

---

## 2. MVP Goal & Product Outcome

### 2.1 One-Sentence Goal

> Our MVP enables a van sales representative to record a day’s van-stock loading, one customer sale, and a full or partial payment, then reconcile stock, cash, and the customer balance without relying on disconnected manual totals.

### 2.2 Expected User Outcome

At the end of the workflow, the representative can see how much stock remains from the initial load, the value of the sale, how much was collected, and the remaining customer balance. A correction to a recorded sale should leave totals consistent and be traceable. The need for this outcome among RouteBook’s local users has not yet been validated.

### 2.3 Success Indicator

| Metric / indicator | How it will be measured | Target or pass condition |
|---|---|---|
| Correct stock, sale, payment, and balance totals for the agreed sample day | Run the end-to-end test in Section 6 using synthetic data | Load 100 units; sell 20 units for $40; collect $25; show 80 units remaining and $15 owed |
| Correctness after a sale correction | Correct the sample sale and inspect resulting totals and correction history | Totals remain consistent and the correction is traceable |
| Duplicate submission handling | Submit the same sale or payment action twice using the same test action/request | The duplicate must not create a second transaction or double-count stock/payment; exact user-facing behavior to be specified in TDD |

*These indicators match the approved proposal’s success example and the subsequent TechTalks review. The precise correction scenario is still to be defined by the team.*

---

## 3. Core User Journey

**Scenario:** A van sales representative loads 100 units, sells 20 units to a shop for $40, collects $25, and checks the remaining stock and balance at day end.

1. **Starting point:** The representative has a customer sale to record and begins with 100 units loaded onto the van.
2. **First action:** The representative records the van stock load.
3. **System response:** The product record shows 100 units available on the van.
4. **Core action:** The representative records one sale of 20 units for $40 and records a $25 payment.
5. **System outcome:** The sale reduces van stock by 20 units, records the $25 collected, and calculates $15 remaining due for that sale.
6. **Completion:** At day end, the representative reviews the reconciliation and sees 80 units remaining, $25 collected, and $15 still owed against the $40 sale. If a correction is made, it is recorded so the resulting totals remain consistent and the change is traceable.

### Alternative & Failure Paths

| Situation | Expected product behavior |
|---|---|
| Sale quantity is zero, negative, or greater than available van stock | Reject the sale, explain the validation issue, and leave stock, sales, and payment totals unchanged. |
| The same sale or payment is submitted again | Do not count the transaction twice; return or display a clear duplicate/conflict outcome. Exact behavior is a TDD decision. |
| Payment is greater than the amount due | Product rule not yet validated. The MVP should reject the payment or require an explicit supported credit/advance rule; the team must decide and document the rule before implementation. |
| Sale or payment correction is requested | Preserve a traceable correction and keep stock, cash, and balance totals consistent. Correction reasons and permissions remain to be specified in the TDD. |
| User is not authorized to access or change the relevant records | Authorization behavior and user roles are not yet defined; specify them in the TDD before implementation. |

---

## 4. Functional Requirements

The following five requirements align with the approved proposal: products/customers, van-stock loading, sales entry, payments and balances, and end-of-day reconciliation with corrections. Product/customer records are included only as the minimum reference data needed to identify a sale and its customer; broader customer or product management is not implied.

### R1 — Select Product and Customer for a Transaction

- **Priority:** Must-have
- **User story:** As a van sales representative, I want to identify the product and customer for a transaction so that the sale and balance are associated with the correct items and shop.
- **Expected behavior:** The representative can select an existing product and customer when loading stock or recording a sale. Creating, importing, or extensively managing product/customer records is not defined as a separate MVP workflow.
- **Acceptance criteria:**
  - **Given** at least one product and one customer are available, **when** the representative starts a sale, **then** they can select the product and customer before submitting.
  - **Given** a required product or customer is missing, **when** the representative attempts to submit a sale, **then** the transaction is not recorded and the missing information is identified.

### R2 — Load Van Stock

- **Priority:** Must-have
- **User story:** As a van sales representative, I want to record the quantity loaded onto my van so that I know the starting stock available for the day.
- **Expected behavior:** A stock-load record increases the van’s available quantity by the recorded amount. RouteBook’s approved success example uses a starting load of 100 units.
- **Acceptance criteria:**
  - **Given** a product is available for loading, **when** the representative records a load of 100 units, **then** the van’s available quantity is shown as 100 units.
  - **Given** the load quantity is zero, negative, or invalid, **when** the representative submits it, **then** the load is rejected and available stock remains unchanged.

### R3 — Record a Customer Sale

- **Priority:** Must-have
- **User story:** As a van sales representative, I want to record one customer sale from my van stock so that the sale and remaining stock are recorded together.
- **Expected behavior:** A sale records the selected customer, product, quantity, and sale amount and reduces available van stock by the sold quantity. This MVP supports the approved end-to-end example; broader discounts, promotions, invoices, returns, or multi-product order handling are not yet specified.
- **Acceptance criteria:**
  - **Given** the van has 100 units, **when** the representative records a sale of 20 units for $40, **then** the sale is recorded and available van stock becomes 80 units.
  - **Given** the van has fewer units than the requested sale quantity, **when** the representative submits the sale, **then** the sale is rejected and neither the stock nor financial totals change.
  - **Given** the same sale is accidentally submitted twice, **when** the duplicate is detected, **then** it is not counted twice. The detailed duplicate-detection contract is to be defined in the TDD.

### R4 — Record Full or Partial Payment and Customer Balance

- **Priority:** Must-have
- **User story:** As a van sales representative, I want to record the amount collected against a customer sale so that the collected amount and remaining amount due are clear.
- **Expected behavior:** The representative can record full or partial payment against the sale. For the approved example, a $25 collection against a $40 sale leaves $15 due. Currency and exchange-rate handling are not yet defined.
- **Acceptance criteria:**
  - **Given** a $40 sale with no payment recorded, **when** the representative records a $25 payment, **then** the collected amount is $25 and the remaining amount due is $15.
  - **Given** an invalid negative payment is entered, **when** it is submitted, **then** it is rejected and the sale balance remains unchanged.
  - **Given** a payment submission is repeated, **when** it is recognized as a duplicate, **then** the customer balance is not reduced twice. Detailed duplicate behavior is to be defined in the TDD.

### R5 — Reconcile the Day and Trace Corrections

- **Priority:** Must-have
- **User story:** As a van sales representative, I want to review stock, cash collected, and outstanding customer balances at day end and correct an error traceably so that I can close the day with consistent records.
- **Expected behavior:** The end-of-day view reflects recorded loads, sales, payments, remaining stock, and outstanding balances. A correction updates affected totals consistently and remains traceable. The specific correction flow and required audit details are to be defined in the TDD.
- **Acceptance criteria:**
  - **Given** the approved sample workflow has been completed, **when** the representative opens day-end reconciliation, **then** 80 units remain, $25 has been collected, and $15 is outstanding on the $40 sale.
  - **Given** the representative corrects a transaction using the agreed correction process, **when** reconciliation is reviewed again, **then** totals reflect the correction consistently and the correction is traceable.
  - **Given** the same transaction correction is submitted twice, **when** the duplicate is recognized, **then** it does not apply twice.

---

## 5. MVP Scope, Boundaries & Product Rules

### 5.1 In Scope

- Minimum product and customer identification needed for the transaction workflow.
- Recording van-stock loading.
- Recording one customer sale against available van stock.
- Recording full or partial payment and calculating the remaining amount due.
- End-of-day reconciliation of stock, cash collected, and customer balances.
- Traceable corrections that preserve consistent totals.
- Preventing duplicate submissions from creating duplicate transactions.

### 5.2 Explicitly Out of Scope

- Offline synchronization.
- Route planning.
- Advanced reports.
- Returns workflows.
- Multi-van support.
- Broader accounting, invoicing, inventory purchasing, or external integrations unless separately approved.
- Multi-currency and exchange-rate rules are not part of the approved feature list and remain undecided; do not assume they are included merely because a Lebanese case study describes them.

### 5.3 Product Rules & Constraints

| Rule ID | Product rule | Reason |
|---|---|---|
| BR-01 | A sale cannot reduce van stock below zero. | The approved workflow requires sales to reflect stock physically available on the van. |
| BR-02 | A sale records its customer, product, quantity, and amount before it affects reconciliation. | These fields are needed to identify the transaction and calculate stock and balance outcomes. |
| BR-03 | A payment is associated with a customer sale; a partial payment leaves the unpaid remainder visible. | The approved proposal includes full/partial payments and the example leaves $15 owed. |
| BR-04 | Repeating a sale, payment, or correction must not count the same action twice. | TechTalks requested duplicate prevention and consistent updates. |
| BR-05 | Corrections must keep related totals consistent and be traceable. | The approved proposal and TechTalks review call for traceable corrections and an audit trail. |
| BR-06 | The sample success criterion uses USD values only. Currency selection, conversion, and exchange-rate rules are not yet validated or included in the agreed MVP scope. | Avoid assuming a multi-currency requirement from external research. |
| BR-07 | No real sensitive customer data is needed for the acceptance test; use synthetic sample records. | Keeps review and demonstration data minimal. |

---

## 6. End-to-End MVP Acceptance Test

| Item | Required description |
|---|---|
| Test name | One-day van stock, sale, partial payment, reconciliation, and correction |
| Related requirements | R1, R2, R3, R4, R5 |
| Test users / roles | One synthetic van sales representative; reviewer observes results. User/permission model remains to be specified in TDD. |
| Test data / initial state | One test product; one test customer; zero starting van stock; no prior sale or payment; USD used for the sample. |
| Test actions | 1. Load 100 units. 2. Record one customer sale of 20 units for $40. 3. Record a $25 payment. 4. Review day-end reconciliation. 5. Correct the sale using the agreed correction procedure and review updated totals and correction history. 6. Attempt to submit the same sale or payment again. |
| Expected results | Before correction: 80 units remain, $25 has been collected, and $15 is owed against the $40 sale. After the correction: all affected totals reflect the corrected transaction consistently, and the correction can be identified in the history. A duplicate submission does not double-count. |
| Measurable pass condition | All specified values before correction match exactly; after correction, totals match the chosen correction test data; the correction is traceable; and no duplicate transaction is created. The exact correction test data must be agreed by the team before testing. |
| Failure / abuse test | Try to sell more than the 100 units loaded, or submit a negative quantity/payment. The invalid action is rejected and the recorded stock, sale, and payment totals do not change. |

### Test Procedure

1. Prepare a synthetic customer and product with zero van stock and no transactions.
2. Record a load of 100 units and verify that available van stock is 100.
3. Record a sale of 20 units for $40 and a payment of $25.
4. Verify that 80 units remain, $25 is collected, and $15 is owed.
5. Apply an agreed correction and verify consistent recalculated totals and a traceable correction record.
6. Retry a duplicate transaction and verify that it is not counted again; attempt an invalid over-stock sale and verify it is rejected.

**Pass condition:** The system produces the exact pre-correction sample totals (100 loaded, 20 sold, 80 remaining, $40 sale, $25 collected, $15 owed), applies an agreed correction consistently with a traceable record, rejects invalid/over-stock actions without changing totals, and does not double-count duplicate submissions.

---

## 7. Open Questions & Assumptions

| Open question / assumption | Why it matters | How the team will resolve it |
|---|---|---|
| Do local distributors and van sales representatives experience the proposed stock, payment, and reconciliation problems, and would they use RouteBook? | The team has conducted no user interviews; secondary research does not validate local demand. | Record this limitation in the current draft and seek user validation when access is available. Do not describe external findings as RouteBook interviews. |
| What exact correction scenario and audit details are required (for example, reason, actor, time, and which original values remain visible)? | Needed to make correction acceptance criteria repeatable and to guide the TDD. | Agree on one synthetic correction scenario as a team during PRD review, then specify technical handling in the TDD. |
| Are multiple currencies, exchange rates, multiple products per sale, or multiple vans required? | These can materially increase scope; secondary sources mention some of these contexts, but they are not in the approved MVP. | Keep them out of scope unless the team or program reviewer explicitly approves a scope change. |

---

## 8. Team Readiness Checklist

- [x] The PRD identifies the target role and labels the problem as unvalidated with local users.
- [x] The MVP has one defined end-to-end journey.
- [x] The PRD contains five essential requirements with Must-have priority.
- [x] Each requirement has observable acceptance criteria.
- [x] In-scope and out-of-scope capabilities are listed.
- [x] Product rules, key invalid actions, duplicate submissions, and correction expectations are documented.
- [x] The main acceptance test is repeatable and measurable; the correction data remains a team decision.
- [x] Unvalidated assumptions and open questions are identified.
- [x] This PRD does not prescribe architecture, database schema, ER diagrams, or API contracts.
- [x] The team lead confirmed that all team members reviewed this draft on 2026-12-01.
- [x] No product development code is part of preparing this PRD. Sprint 3 implementation was separately authorized by TechTalks per the team lead on 2026-12-01.

---

## Submission & Next Steps

**Team deliverable:** One shared PRD for RouteBook. The team reviewed this draft on 2026-12-01. It remains a draft product document and has not been formally approved as the final PRD by TechTalks. The team leader coordinates revisions and submits it according to internship instructions.

The project proposal itself was approved by TechTalks in an email dated 2026-11-11. Separately, the team lead confirmed that TechTalks explicitly authorized Sprint 3 implementation on 2026-12-01. User interviews have not been conducted, so local demand and user needs remain unvalidated; this authorization does not change that discovery limitation.

The team lead confirmed that the team reviewed the PRD and TDD before Sprint 3 implementation began. Remaining technical decisions and open checklist items must still be resolved in the relevant sprint tasks.

---

*Software Engineering Internship · November 2026*

