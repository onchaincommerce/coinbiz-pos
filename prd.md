# PRD: Coinbase Business Payment Link POS (PWA on iPhone)

**Version:** v0.1  
**Owner:** Me Me / (TBD product owner)  
**Date:** 2025-12-05  

---

## 1. Overview

### 1.1 Problem

Coinbase Business Payment Link APIs let merchants generate shareable URLs to accept crypto payments (currently USDC on Base) and get real-time webhooks when payment status changes. [oai_citation:0‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/overview)

However, there is no native “point of sale” (POS) experience for in-person retail:

- Small merchants want to take **face-to-face** payments with a terminal-like UX.
- They lack a **simple, secure, mobile-first** interface that:
  - Creates Payment Links for arbitrary amounts/orders.
  - Shows a large QR for customers to scan.
  - Confirms payment in real time via webhooks.
- Today, they’d have to manually create links or use a browser in a clunky way.

### 1.2 Solution

Build a **web-based POS app** optimized for an unused iPhone 14 Pro that:

- Runs as a **PWA** (“Add to Home Screen”) and behaves like a dedicated terminal.
- Talks to a backend that:
  - Authenticates using **Coinbase Business API keys + JWT**. [oai_citation:1‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/introduction/get-started)  
  - Calls the **Create Payment Link** endpoint for each order. [oai_citation:2‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
  - Listens to **Payment Link webhooks** to update order status. [oai_citation:3‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  
- Shows a friendly cashier UI:
  - Enter amount or build from items.
  - Display QR code & countdown to expiration.
  - Auto-update status to **Paid**, **Failed**, or **Expired**.

This closes the POS gap using existing Coinbase Business primitives in a way that feels “official,” even if the first version is scrappy.

---

## 2. Goals & Non-Goals

### 2.1 Goals

1. **Turn an old iPhone into a crypto POS terminal** for USDC on Base, powered by Coinbase Business.
2. **Create Payment Links in a single tap** after entering an amount or selecting items.
3. **Display a large QR code** and minimal instructions for customers.
4. **Reflect real-time payment state** on the device using Coinbase webhooks + a lightweight backend. [oai_citation:4‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/overview)  
5. **Provide basic order history** on the device (last N transactions, statuses).

### 2.2 Non-Goals (v1)

- Issuing refunds directly via API (use Coinbase dashboard/manual process for now).
- Supporting non-USDC currencies or non-Base networks (depends on Coinbase roadmap). [oai_citation:5‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
- Supporting complex inventory management (stock levels, SKU imports).
- Multi-location/cashier RBAC (simple login or shared device for v1).

---

## 3. Users & Use Cases

### 3.1 Primary Users

1. **Shop Owner / Operator**
   - Wants to accept USDC on Base in person.
   - Wants a low-maintenance, “tap and go” terminal that feels trustworthy.
2. **Cashier / Staff**
   - Needs a fast way to take payments without thinking about crypto details.

### 3.2 Secondary Users

3. **Customer**
   - Pays with a crypto wallet (e.g., Coinbase Wallet, Base-integrated wallet, other EVM wallet).
   - Needs clear instructions + reassurance.

### 3.3 Core Use Cases

1. **Simple in-person payment**
   - “Charge customer $25.00 for mixed thrift items.”
2. **Itemized order**
   - “Add 3 items to cart, auto-sum, charge $42.75.”
3. **Payment confirmation**
   - “See payment as **Paid** on the POS screen within ~seconds.”
4. **Order lookup**
   - “Quickly show last few transactions (status + amount + timestamp).”

---

## 4. Assumptions & Dependencies

- Merchant has a **Coinbase Business account**. [oai_citation:6‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/introduction/get-started)  
- Merchant has a **CDP API key** with permissions to use Payment Link APIs + Webhooks. [oai_citation:7‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/introduction/get-started)  
- Supported payment rails:
  - **USDC** as currency. [oai_citation:8‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
  - **base** as the blockchain network (default if omitted). [oai_citation:9‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
- An iPhone 14 Pro, dedicated as the POS:
  - Using Safari/Chrome with **PWA** installed.
  - Connected via Wi-Fi or cellular.
- A backend environment (e.g., Vercel/Cloudflare/Supabase or local Mac).

---

## 5. High-Level Flows

### 5.1 Payment Creation Flow (Happy Path)

1. Cashier opens the POS PWA on the iPhone.
2. Enters **amount** or builds a cart from saved items.
3. Taps **“Charge”**.
4. PWA calls backend: `POST /api/pos/orders`.
5. Backend:
   - Creates internal `order` record (status `CREATED`).
   - Generates a **JWT bearer token** using CDP API key secret. [oai_citation:10‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
   - Calls **Create Payment Link**:
     - `amount` (string)
     - `currency: "USDC"`
     - `network: "base"`
     - `description` (e.g., “Gutter Fairy POS Order #123”)
     - `metadata` (includes `orderId`, maybe `storeId`, `cashierId`) [oai_citation:11‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
     - `expiresAt` (e.g., now + 10 minutes)
     - `successRedirectUrl` and `failRedirectUrl` (optional for later receipts). [oai_citation:12‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
     - `X-Idempotency-Key` header with UUID v4. [oai_citation:13‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
   - Stores `paymentLinkId` + `url` on the order and set status `ACTIVE`.
6. Backend returns JSON with `orderId`, `paymentLinkId`, `url`, `expiresAt`, etc.
7. PWA displays:
   - Large QR for `url`.
   - Amount & currency.
   - Network label “USDC on Base.”
   - Countdown timer.

### 5.2 Payment Completion Flow

1. Customer scans QR → opens Coinbase-hosted payment page (from Payment Link URL). [oai_citation:14‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/overview)  
2. Customer pays via their wallet.
3. Coinbase Business updates payment link status to `COMPLETED` and triggers webhook event:
   - `eventType: "payment_link.payment.success"`  
   - Includes `amount`, `currency`, `status`, `metadata` (with `orderId`), etc. [oai_citation:15‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  
4. Webhook hits backend `/webhooks/cdp`:
   - Backend verifies `X-Hook0-Signature` using `metadata.secret` from subscription. [oai_citation:16‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  
   - Parses event payload; matches `metadata.orderId` to internal order.
   - Updates order status → `PAID`.
   - Emits realtime update to PWA (e.g., via WebSocket, SSE, or a push channel).
5. PWA transitions to **“Paid”** state:
   - Big green check mark, “Payment received.”
   - Shows settled amount and timestamp.

### 5.3 Failure / Expiration Flow

- If payment fails, Coinbase triggers `payment_link.payment.failed` webhook. [oai_citation:17‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  
- If link expires with no payment, `payment_link.payment.expired` is triggered. [oai_citation:18‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  
- Backend updates order status accordingly:
  - `FAILED` or `EXPIRED`.
- PWA updates UI to show failure/expiration:
  - Option for cashier to “Create New Link” (new order or same amount).

---

## 6. Functional Requirements

### 6.1 PWA (POS UI)

**FR-1: PWA Installability**
- The app MUST be installable as a PWA on iOS (Safari: “Add to Home Screen”).
- It MUST use:
  - Web manifest (name, icons, start URL).
  - Service worker (for caching shell and basic offline handling).

**FR-2: POS Home Screen**
- Shows:
  - Numeric keypad for entering an amount.
  - Optional line items section (simple v1: custom description).
  - Currency fixed to `USDC` (display message: “USDC on Base only”).
- Actions:
  - “Charge” button enabled when amount ≥ 0.01 and ≤ 100,000,000 (reflecting API constraints). [oai_citation:19‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  

**FR-3: Payment Screen (QR View)**
- On successful create:
  - Render QR code for payment link URL.
  - Display:
    - `amount` and currency.
    - `network` as “Base”.
    - `description` (if any).
  - Show countdown to `expiresAt` (if provided; default 1 year else). [oai_citation:20‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
- Provide:
  - “Cancel” button → marks session as canceled locally (does NOT call Coinbase).
  - Auto state changes upon backend updates (Paid/Failed/Expired).

**FR-4: Realtime Status Updates**
- The app MUST subscribe to order status changes via:
  - WebSocket or SSE channel keyed by `orderId`, or
  - Polling: `GET /api/pos/orders/:id/status` every 2 seconds up to 2 minutes (fallback).
- On `PAID`:
  - Show success state.
- On `FAILED`/`EXPIRED`:
  - Show clear error + option to retry.

**FR-5: Order History**
- Basic table of last N (e.g., 50) orders:
  - CreatedAt, Amount, Status, Short ID, maybe description.
- Tapping an order shows details, including Coinbase payment link URL.

**FR-6: Authentication / Session Control (v1 simple)**
- Initial v1 may use:
  - Single shared “device key” set in an environment variable, or
  - Basic password/PIN to access settings.
- POS screen should stay logged in during the day, with a “Lock” button.

---

### 6.2 Backend Service

**FR-7: Create POS Order API**

`POST /api/pos/orders`

- Request:
  - `amount` (string)
  - `description` (optional string)
  - `cartItems` (optional array of `{ name, price, quantity }`)
- Behavior:
  1. Validate amount within Payment Link allowed range. [oai_citation:21‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
  2. Create local `order` record with status `CREATED`.
  3. Generate JWT bearer token from CDP API key secret. [oai_citation:22‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
  4. Call Coinbase Business:
     - `POST https://business.coinbase.com/api/v1/payment-links`
     - Headers:
       - `Authorization: Bearer <token>`
       - `Content-Type: application/json`
       - `X-Idempotency-Key: <UUID v4>` [oai_citation:23‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
     - Body:
       ```json
       {
         "amount": "100.50",
         "currency": "USDC",
         "network": "base",
         "description": "Gutter Fairy POS Order #123",
         "expiresAt": "2026-03-20T10:30:00Z",
         "metadata": {
           "orderId": "<internal-order-id>",
           "storeId": "reno_main",
           "cashierId": "default"
         },
         "successRedirectUrl": "https://pos.example.com/receipt/success",
         "failRedirectUrl": "https://pos.example.com/receipt/failed"
       }
       ```
       (Shape based on Coinbase docs). [oai_citation:24‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
  5. Store returned `id` (paymentLinkId), `url`, `expiresAt`, etc. in DB.
  6. Return combined response to client:
     - `orderId`, `paymentLinkId`, `url`, `expiresAt`, `amount`, `status`.

- Error handling:
  - 4xx from Coinbase → map to user-friendly error (“Invalid amount”, “Rate limited, retry”).
  - 429 → suggest retry with same idempotency key if last call uncertain.

**FR-8: Order Status API**

`GET /api/pos/orders/:id`

- Returns:
  - order fields (id, amount, status, createdAt, updatedAt, paymentLink info).
- Used by:
  - History view
  - Polling fallback

**FR-9: Webhook Endpoint**

`POST /webhooks/cdp`  

- Requirements:
  1. Accept **raw request body** to verify signature. [oai_citation:25‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  
  2. Read `X-Hook0-Signature` header.
  3. Verify signature:
     - Use stored secret from webhook subscription (`metadata.secret`). [oai_citation:26‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  
     - Ensure timestamp (`t`) within allowed maximum age (e.g., 5 minutes).
  4. On valid signature:
     - Parse JSON event payload.
     - Recognize relevant `eventType`:
       - `payment_link.payment.success`
       - `payment_link.payment.failed`
       - `payment_link.payment.expired` [oai_citation:27‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  
     - Use `metadata.orderId` to find local order.
     - Update order status (`PAID`, `FAILED`, `EXPIRED`).
     - Emit realtime update (or mark for polling).
  5. On invalid signature:
     - Return 400 and log.

**FR-10: Webhook Subscription Management (out-of-band)**

- Separate script / admin command:
  - Uses CDP platform API to create subscription with:
    - `eventTypes` = `payment_link.payment.success`, `payment_link.payment.failed`, `payment_link.payment.expired`. [oai_citation:28‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  
    - `target.url` set to `/webhooks/cdp`.
  - Stores `subscriptionId` and `metadata.secret` in secure config.

**FR-11: JWT Management**

- Backend MUST:
  - Store CDP API key ID & secret securely (env vars).
  - Generate JWTs according to Coinbase Business authentication docs:
    - Signed with API key secret.
    - Encoded in base64 for Authorization header. [oai_citation:29‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/introduction/get-started)  
  - Use short TTLs (e.g., ≤ 5 minutes).

---

## 7. Data Model (Internal)

### 7.1 Order

| Field           | Type        | Description                                  |
|----------------|-------------|----------------------------------------------|
| `id`           | string (UUID) | Internal primary key                       |
| `createdAt`    | datetime    | Order creation timestamp                     |
| `updatedAt`    | datetime    | Last status update                           |
| `amount`       | string      | Payment amount as string (to avoid float)   |
| `currency`     | string      | Always `"USDC"` (v1)                         |
| `network`      | string      | Always `"base"` (v1)                         |
| `status`       | enum        | `CREATED`, `ACTIVE`, `PAID`, `FAILED`, `EXPIRED` |
| `description`  | string      | Human-readable description                   |
| `cartItems`    | JSON        | Optional detailed items                      |
| `paymentLinkId`| string      | Coinbase payment link `id`                   |
| `paymentUrl`   | string      | Coinbase payment link URL                    |
| `expiresAt`    | datetime    | Payment link expiration                      |
| `settlement`   | JSON        | Fee/net/total as returned in webhook        |
| `storeId`      | string      | For multi-store future                       |
| `cashierId`    | string      | For auditing                                 |

---

## 8. UX Details

### 8.1 Visual Style

- Large, clean, high-contrast UI optimized for:
  - iPhone 14 Pro, portrait or landscape.
- Minimal navigation:
  - Bottom tabs: **Charge** | **History** | **Settings**.
- QR view:
  - Full-screen QR with white border.
  - Amount + currency above.
  - “USDC on Base • Secured by Coinbase Business” microtext below.

### 8.2 Screen List

1. **Splash / Lock Screen**
   - Logo, “Start POS”.
   - Optional PIN entry.

2. **Charge Screen**
   - Numeric keypad.
   - Amount display.
   - Optional “Add note” field.
   - “Charge” button.

3. **QR Screen**
   - QR code.
   - Amount & description.
   - Countdown/expiration.
   - Status: “Waiting for payment…”
   - Footer: “If you close this screen, you can find the order in History.”

4. **Paid Screen**
   - Big check icon.
   - “Payment received: 25.00 USDC.”
   - “Done” → back to Charge screen.

5. **History Screen**
   - List of orders:
     - Badge for status.
     - Amount.
     - Timestamp (local).
   - Tap row → Order detail.

6. **Settings Screen**
   - Environment (sandbox vs production).
   - Read-only metadata:
     - Store name
     - Connected Coinbase Business account (manual config).
   - “Lock device”.

---

## 9. Non-Functional Requirements

### 9.1 Performance

- Create Payment Link flow:
  - End-to-end latency (button tap → QR displayed) should target < 1.5s under normal conditions (network dependent).
- Webhook → POS update:
  - Visible status change usually within a few seconds of blockchain confirmation (depends on Coinbase/payment flow; PRD will not guarantee exact SLA).

### 9.2 Security

- No API keys or JWT secrets stored on the iPhone.
- All communication via HTTPS.
- Webhook secret stored in secure server environment only.
- Verify Coinbase webhook signatures using official pattern (`X-Hook0-Signature` and `metadata.secret`). [oai_citation:30‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  

### 9.3 Reliability

- POS UI must handle:
  - Backend unreachable: Show clear offline/“cannot create link” message.
  - Webhook delays: Provide manual “Check status” button that calls GET order.

---

## 10. Analytics & Observability

### 10.1 Metrics

- Number of orders created.
- Conversion rate:
  - count(PAID) / count(ACTIVE).
- Average time from QR display to `PAID`.
- Failure reasons (failed vs expired).

### 10.2 Logging

- Log:
  - Create Payment Link attempts + status codes (do not log secrets).
  - Webhook events (type, orderId, old/new status).
  - Signature verification failures.

---

## 11. Phased Delivery

### Phase 0: Prototype (Local Backend)

- Backend on MacBook (Node/Express).
- Hard-coded config for CDP keys and webhook secret.
- POS UI as local Next.js + PWA.
- Manual Ngrok or tunneling for webhooks.

### Phase 1: Cloud-Hosted MVP

- Deploy backend to Vercel/Cloudflare/Supabase.
- Persistent DB (Postgres or Supabase).
- Production webhook subscription configured.
- POS PWA accessible at stable URL.

### Phase 2: Polish

- Better auth/locking.
- Improved itemized cart.
- Basic multi-user support (storeId/cashierId).

---

## 12. Risks & Open Questions

### 12.1 Risks

- **Network dependency:** POS requires internet to create links and receive webhooks; offline-only operation not feasible with current Payment Link design.
- **User education:** Customers must understand how to pay with USDC on Base; may require on-screen helper text or a “How to pay” sheet.
- **Regulatory/compliance**: Merchant is responsible for ensuring compliance using crypto payments in their jurisdiction; this POS assumes Coinbase Business covers its own side per their terms.

### 12.2 Open Questions

1. Do we want to support a fallback “show Coinbase app’s QR” for less-crypto-native customers?
2. Should tip handling be part of v1 (e.g., preset 10/15/20%)?
3. Do we need environment toggling (sandbox vs prod) accessible from the POS, or configured server-side only?

---

## 13. Appendix: Coinbase Docs References

- **Getting Started with Coinbase Business** (API keys, account setup). [oai_citation:31‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/introduction/get-started)  
- **Payment Link APIs – Overview** (concepts, flow, use cases). [oai_citation:32‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/overview)  
- **Create Payment Link REST API** (request/response schema, headers, auth). [oai_citation:33‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/api-reference/business-api/rest-api/payment-links/create-payment-link)  
- **Payment Link Webhooks** (event types, subscription management, signature verification example). [oai_citation:34‡Coinbase Developer Docs](https://docs.cdp.coinbase.com/coinbase-business/payment-link-apis/webhooks)  