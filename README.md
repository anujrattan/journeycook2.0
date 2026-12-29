# JourneyCook

A travel agency's website, customer dashboard and CRM in one app.

| Part | Address | Who uses it |
| --- | --- | --- |
| Website | `/` | Visitors. Every form becomes an enquiry in the CRM |
| Customer dashboard | `/login`, `/dashboard` | Travelers: itinerary, quote, payments, documents, messages |
| CRM | `/crm` | The team: enquiries, trips, messages, invoices, payments, reports |

React 19, Vite 8, TypeScript and Tailwind 4 on Cloudflare Pages. The server code is Cloudflare Pages Functions. Data, logins and files are in Supabase. Email goes through Resend and payments through Razorpay.

## Start here

```bash
npm install
npm run build
npm run local     # the whole app with made-up people, on http://127.0.0.1:8788
```

`npm run local` needs no keys and touches nothing real: the database, email and Razorpay are stand-ins in `tests/`, and everything resets when you stop it. The made-up logins are at the top of `tests/app.mjs` (owner) and `tests/serve.mjs` (team and travelers).

To see screen changes as you save, run `npm run dev` beside it and open port 5173. It sends `/api` calls to port 8788. Server changes need `npm run local` restarted.

To run against a real database instead, copy `.dev.vars.example` to `.dev.vars`, fill it in, and use `npx wrangler pages dev dist --port 8788`. **That is live customer data**, so only do it when you mean to.

## Check your work

```bash
npm test                                 # server rules: sign-in, access, payments, documents, email
npx tsc -b                               # the site
npx tsc -p tsconfig.functions.json       # the server code
npx eslint .
npm run build
```

`src/components/portal/GoogleReviews.tsx` has one older ESLint error (refs read during render). Anything else is new.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/components/portal` | Website pages |
| `src/components/traveler` | Customer dashboard |
| `src/components/crm` | CRM screens. `CrmDesk.tsx` holds the state, `CrmShell.tsx` the frame, `ui.tsx` the shared controls |
| `src/config/brand.ts` | The CRM's name, logo, colours, fonts and currency |
| `src/data` | Destinations, packages, cruises, policies, FAQ |
| `src/lib` | Browser helpers. `*Client.ts` files are the only ones that call the server |
| `shared` | Rules used by both the browser and the server |
| `functions/api` | One file per server route |
| `supabase/migrations` | Database changes, in order |
| `tests` | Tests and the local copy |

A lead is one row in `leads`. Its trip (itinerary, quote, documents, payments, messages) is in `additional_data.journey`, and the desk's own fields (assignee, follow-up, history) are in `additional_data.desk`. Always read them with `readJourney` and `readDesk`, and save trips with `changeJourney`, which checks access, retries when two people save at once, and writes the history line.

## Rules the server enforces

Keep these on the server. Hiding a button is not enough.

**Roles.** There are two: `admin`, and `desk`, shown as "Team member". The job title is free text and gives no rights.

**Who sees what.** A team member sees their own records and unassigned ones. Admins see everything. The assignee's login email (`ownerEmail`) decides, not the name. `maySee` and `refuseOthers` in `shared/journeyStore.ts` do the check, so any new route that takes a lead id must call one of them. Finance, Reports, Team and Settings are for admins only, and payment amounts are removed from the history a team member receives.

**View as.** An admin can see the CRM as any team member from the top bar. It sets the `crm_view` cookie, which the server ignores for anyone who is not an admin.

**Staff work.** Team → a person shows what they are working on, what needs attention and their recent work. Lines from before this was added have no name on them.

**Payments.** Money comes in only on a payment link made for one trip and one amount, so what is paid and what is left always match.

- Links are made at Razorpay. The webhook marks them paid; "Check" asks Razorpay directly.
- "Paid another way" records cash or a bank transfer against a link.
- Refunds are the only payment typed in without a link.
- A customer who reports a payment appears in Finance for an admin to confirm.

**Documents.** Each file on a trip is shared or kept back on its own. A kept-back file, and the reason noted for it, never reach the customer. Files uploaded together send one email. Types are in `DOCUMENT_KINDS` in `shared/journey.ts`. Those marked `booking` move a dated trip to Booked when shared. Files are in the private `journeycook-files` bucket and are only served through the API.

**Itinerary.** It can be edited until the customer approves it. To change it after that, reopen it, which asks for approval again.

**How the itinerary looks.** `src/lib/itineraryHtml.ts` builds the one page used for the CRM preview, the customer's full itinerary and the PDF: fixed A4 pages on paper, one long scroll on a phone. Destination colours and photos are in `src/data/tripLooks.ts`, and `src/lib/tripLook.ts` picks a photo for each day. The desk's choices (cover, ivory or midnight pages, customer logo, joint logo, hotels, lists) are the trip's `brochure` in `shared/journey.ts`. Uploaded logos and photos go to `trip-images/` in the storage bucket and are served by `/api/trip-image`, without a sign-in, so never put documents there.

**Enquiries.** Each has a number (`ENQ-…`), a type (Individual, Group, Group tour) and a source. The website fills in the source from the ad or referrer. Staff pick "How did they find us?" for leads they type in.

**Deleting.** Deleting hides a record, and an admin can restore it from Settings. Finished records are archived by the rules set there.

**Spam.** Public forms have a hidden field, a minimum fill time and limits per visitor (`shared/limits.ts`).

## Settings on Cloudflare

Cloudflare → the Pages project → Settings → Variables and Secrets. Add each as a Secret for Production, then redeploy.

| Name | For | Without it |
| --- | --- | --- |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Database, logins, files | Nothing works |
| `CRM_SESSION_SECRET` | Signs cookies and emailed links. Changing it signs everyone out | No sign-in |
| `CRM_EMAIL`, `CRM_PASSWORD` | The owner's CRM login | Owner cannot sign in |
| `RESEND_API_KEY`, `LEAD_FROM_EMAIL`, `LEAD_NOTIFY_EMAIL` | Email to customers and the desk | No email. The CRM says so and offers a link to copy |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Payment links | No links, so no payments can be recorded |
| `RAZORPAY_WEBHOOK_SECRET` | Proves a payment notice is from Razorpay | Links are marked paid only by "Check" |
| `GOOGLE_PLACES_API_KEY` | Google reviews on the website | No live reviews on the website |

`GOOGLE_PLACE_ID` and the `GBP_*` names in `.dev.vars.example` are optional extras for reviews.

The registered name, address, GSTIN, bank details, tax rates, invoice prefix, reply time and archive rules are entered in the CRM by an admin, under Settings and Finance. Never put them, or guesses at them, in the code.

### Razorpay

1. In the Razorpay dashboard, switch to **Test mode** and create an API key.
2. Add a webhook to `https://journeycook.com/api/payments/razorpay` with a secret you make up, and these events: `payment_link.paid`, `payment_link.cancelled`, `payment_link.expired`, `payment.captured`, `refund.processed`.
3. Add the three `RAZORPAY_` secrets on Cloudflare and redeploy. The CRM shows a "test mode" notice.
4. Make a link, pay it with Razorpay's test details, and see it turn to Paid.
5. Repeat with live keys and a live webhook. Test and live each have their own.

Razorpay cannot reach `localhost`. Use `npm run local`, where opening `/__paid` marks the newest link as paid; then press "Check".

While Razorpay is on, customers are not shown the UPI or bank details.

## Putting it live

Cloudflare builds and publishes `main` on every push, in under a minute. There is no staging site, so:

1. Run the checks above.
2. Run any new file in `supabase/migrations` on the JourneyCook database **first**. They only add to the database, so the current site keeps working.
3. Push to `main`.
4. Open the site and the CRM and look.

| Migration | On the live database |
| --- | --- |
| `20261228120000_finance_activity_archive.sql` | Done |
| `20261228150000_payment_links.sql` | **Not yet. Run it before this code goes live** |

The first tables (`leads` and the traveler tables) were made before migrations were kept here, so these files alone do not build an empty database.

JourneyCook has its own Supabase project. It used to share one with other products. That older project is still in use by them: never change it from here.

## Conventions

- **This repository is public.** No keys, passwords, bank details or customer data. `.dev.vars` and `*.local` are ignored by git.
- The CRM is a white-label product. Take the name and colours from `src/config/brand.ts`, never write them in a component.
- Works on a phone first. Give grids `grid-cols-1` before any `sm:` or `lg:` columns, or long text pushes them off the screen.
- Screens say what happened in plain words, and an error says what to do next.
- Buttons have words. Icon-only buttons need a label.
- Component files export only components, or fast refresh stops working.
- Policy wording is in `src/components/portal/PolicyPage.tsx` and `src/data/policies.ts`. Change `POLICY_UPDATED` when you edit it.
- `vite-pages.ts` writes one HTML file per public page, for search and WhatsApp previews, and the sitemap. Public pages are listed in `src/lib/pageMeta.ts`; add new ones there.
- Add a test for every new server rule, above all for who may see what.

## What is left

**Before the new version goes live**

- Run the payment links migration.
- Add the Razorpay keys and try one test payment.
- Admin fills in the business and finance details in the CRM.
- Send one real email of each kind and check it arrives.

**The owner decides**

- Cancellation charges in the cancellation policy, and a lawyer's read of the policies.
- An accountant's check of GST, SAC and TCS on invoices.
- Google and Meta tag IDs, when ads start.

**Later**

- AI itinerary planner: chats with a customer, mixes our own packages with newly found attractions, and writes a draft into the existing itinerary for staff to check and price. Planned, not started. Agree the plan with the owner first.
- Email follow-up sequences.
