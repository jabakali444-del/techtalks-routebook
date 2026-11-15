# Approved Project Discovery & Validation Template

**TechTalks Internship | Approved Project: Discovery & Validation**

Complete this page together as a team. Keep answers brief and specific. Do not start coding yet. Only include findings you actually have. If something is still unknown, write "Not yet validated."

## 1. Team & Project

**Project name:** [RouteBook – Distributor Sales & Stock Management]

**Team leader:** Ali Jabak

**Team members:** Ali Jabak, Hussein Al Masri, Ammar Khalil, Mahmoud Ballout

**Development track:** Next.js

## 2. The Problem

**Who faces this problem?**
Small distributors and van sales representatives delivering products to local shops.

**What problem do they face?**
Our hypothesis is that manually tracking van stock, sales, payments, and customer balances can cause errors and make daily reconciliation difficult. Not yet validated with users.

**How do they handle it currently?**
We assume some distributors use paper records, spreadsheets, or accounting software. Their actual processes and difficulties are not yet validated.

## 3. Competitors

**Name at least two existing software products that address this problem.**

- **Competitor 1:** Odoo – Offers inventory, sales, invoicing, and accounting management.
- **Competitor 2:** Zoho Inventory – Provides inventory tracking, order management, and integrations with other business tools.

**What is missing or difficult in these existing solutions?**
RouteBook aims to simplify the daily van-sales workflow. Whether existing products are too complex or lack relevant features for our users is not yet validated.

## 4. User Feedback

Speak with people who actually experience the problem. Record a short summary of what you learned. Do not include private personal information.

**Who did you speak with?**
We did not conduct user interviews. For online secondary research, we reviewed the WFP Lebanon Trader Survey report, a published study that included interviews with small-store owners in emerging markets, and a documented case study of an unnamed Lebanese packaged-goods distributor.

**What problems did they confirm?**
The sources describe several operational issues and needs: cash vans manage deliveries, retailer collections, and van stock; small-store ordering may rely on informal judgments and available cash; and the Lebanese distributor case study describes the need to reconcile USD and LBP cash, prevent sales beyond van stock, and handle saleable, damaged, and expired returns separately. These are findings reported by the sources, not problems confirmed by RouteBook users.

**What surprised you or challenged your original assumptions?**
The online research highlighted workflow details beyond basic sales entry, including cash reconciliation in two currencies, van-stock limits, and different handling for returned goods. These points come from external sources and have not been tested with RouteBook's intended users.

**If you have not interviewed users yet, who will you speak with?**
No interview participants have been identified or scheduled. The online research suggests that future conversations with local distributors or van sales representatives could explore stock loading and tracking, sales and collections, customer balances, returns, and end-of-day reconciliation.

## 5. Proposed MVP

**Describe the one main workflow your software will deliver.**
Load van stock → Record one customer sale → Record full or partial payment → Reconcile stock, cash, and customer balances at day end.

**Approved MVP features (maximum five):**

1. Van stock loading.
2. Recording one customer sale.
3. Recording full or partial payment.
4. End-of-day reconciliation of stock, cash, and customer balances.
5. Traceable corrections to keep totals consistent.

**What will NOT be included in the MVP?**
Offline synchronization, route planning, returns workflows, multi-van support, and advanced reporting.

**Biggest technical challenge:**
Keeping stock, sales, and payment updates consistent; preventing duplicate submissions; and preserving an audit trail for corrections.

**How will you know the MVP works?**
Simulate one day: load 100 units, record one sale of 20 units for $40, and collect $25. Verify 80 units remain and $15 is owed. Then correct a sale and verify the totals remain consistent, with the correction traceable.

## 6. Final Team Conclusion

**Do your findings support building this MVP? Why?**
The online secondary research provides relevant examples of van-sales and distribution workflows, including in Lebanon, but it does not confirm how common these issues are among RouteBook's intended users or whether they want the proposed product. No RouteBook user interviews have been conducted, so local problem validation and demand remain unconfirmed.

**What still needs to be confirmed before development?**
Interview local distributors or van sales representatives to learn their actual workflows, recurring pain points, current tools, and willingness to use RouteBook. Validate competitor limitations with evidence. Keep development on hold until the required review and explicit authorization.

---

**Next step:** Complete and document user interviews and competitor validation, then review and finalize the MVP scope. Do not start development until the required authorization is explicit.

**The TechTalks Team**

## 7. Online Research (Secondary Sources — Not RouteBook Interviews)

The findings below come from published research and a documented industry case study. They provide background examples only; they are not interviews conducted by the RouteBook team and do not validate demand for RouteBook.

### Source 1 — Lebanon: Retailers and cash vans

**Who was studied?** The WFP Lebanon Trader Survey 2015 and the related report examined traders and supply chains in Lebanon. The report defines cash-van representatives as staff of FMCG importers or distributors who deliver goods, collect retailer payments, manage van stock, and regularly visit retailers.

**What did the source report?** Cash vans form part of the supply chains used by retailers, including in Bekaa and other areas. The report describes their responsibilities as including deliveries, collections, stock management, and sales/receivables targets.

**Source:** Exploring Food Assistance Programmes: Evidence for Lebanon (WFP trader survey and report)

### Source 2 — Small retailers: ordering, cash, and credit

**Who was studied?** Researchers surveyed and interviewed owners of small traditional retailers (nanostores) in emerging markets; the paper discusses ordering and inventory practices for products including milk, bread, and water.

**What did the source report?** Interviewed owners said ordering decisions were often informal and based on intuition and perceived recent sales. In van-sales settings, retailers ordered during the salesperson's visit and paid immediately in cash. The paper also reports that available cash could constrain order size, while retailer credit to their own customers affected their cash position.

**Source:** Understanding the fragmented demand for transportation — Small traditional retailers in emerging markets (Transportation Research Part A, 2019)

### Source 3 — Lebanese distributor case study

**Who was described?** An unnamed Lebanese packaged-goods distributor selling from vans; this is a company case study, not a RouteBook interview.

**What did the case study report?** Customers paid in US dollars, Lebanese pounds, or a mix. The case study describes the need to count cash by currency, prevent sales beyond van stock, and process returns differently depending on whether goods were saleable, damaged, or expired.

**Source:** How a Lebanese Distributor Made Van Sales in Two Currencies Easier with Odoo

### Source 4 — FMCG field-sales reporting (Bangladesh)

**Who was studied?** UNCDF's research examined FMCG supply-chain and payment operations in Bangladesh and reports activity mapping with multiple FMCG companies.

**What did the source report?** The report describes time spent by sales representatives on travel and day-end manual reporting, paper order books, and manual transfer and preparation of reports. This is evidence from a different market and should not be assumed to describe Lebanese teams.

**Source:** UNCDF — Digital Transformations of FMCG Supply Chain Operations and Payments in Bangladesh

### What this online research suggests for RouteBook

Potential workflows worth validating include van-stock loading and tracking, recording sales and collections at the shop, handling partial payments and customer balances, recording returns, and reconciling cash and remaining stock at day-end. These are research-informed hypotheses, not confirmed needs of RouteBook's target users.

### Research limitations and conclusion

This secondary research offers examples from Lebanon and other markets, but it does not establish how common these issues are among RouteBook's intended users, whether local distributors want RouteBook, or whether the proposed MVP is the right solution. No RouteBook user interviews have been conducted. Treat the MVP as a hypothesis until local user feedback is collected and the required review and explicit development authorization are received.
