# Build status

All demo tours, prices, destination text and guides in the seed are **placeholders**. Replace them in `/admin` before launch.

## Built and tested
- Pricing engine (11 unit tests): per-person / per-group, child %, infants free, private upgrade, add-ons, percent/fixed coupons with minimums, deposit/full/pay-later.
- Booking API: server recalculates price, validates dates, capacity, coupon rules (expiry, max uses, first-booking-only), pay-later window.
- Lead API: honeypot, rate limit, consent-aware follow-up schedule.
- Admin login, dashboard, tour create (verified end to end: appears on site, listing and sitemap), leads and bookings pages.

## Booking wizard and tracking (built and tested in a browser)
- `/book/[slug]`: 4-step checkout (trip and calendar, extras and coupon, details and pickup, review and payment choice) with sticky order summary and a mobile action bar.
- Booking IDs look like `EK-XXXXXX`. The thank-you page (`/booking/confirmation/EK-…`) and tracker (`/track`) open by signed link, or by ID + email lookup (rate limited).
- Tracker shows a status timeline driven by admin status changes, payment progress, and an "Add to calendar" (.ics) download.
- Checkout details entered but not finished create one CRM "abandoned" lead (no automated messages); it turns into the booked lead if they finish.
- Not yet: automatic emails (needs Resend), online card payment (needs Stripe/Paymob), Arabic PDFs (fonts are Latin only).

## Staff panel (rebuilt for speed and simplicity)
- One **Orders** workspace: filter tabs (To do, Awaiting payment, Confirmed, Completed, All, Cancelled), search, and a single "next step" button per order. Tapping an order opens a modal with contact buttons, payment, invoice, itinerary and notes.
- **+ New order** for customers who book by WhatsApp or phone, including custom experiences.
- Sections: Orders, Inquiries (modal), Tours, Itineraries, Reports, Settings (tabs). Sidebar on desktop, bottom tabs on phones.
- Speed: the server region is set next to the database (`vercel.json`, Dublin), pages run their queries in parallel, and the order modal loads in one round trip and opens instantly from a cache.

## Ease of use and accessibility (audited with axe: 0 violations on 42 customer and admin screens, desktop and phone)
- **Customer:** floating WhatsApp help button (hidden where a page has its own booking bar), skip link and a clear keyboard focus ring on every page, booking steps announced to screen readers.
- **Admin:** windows trap keyboard focus and give it back when closed; order tabs keep what you typed and warn before closing with unsaved changes; live "waiting" counts on the menu (new orders, new inquiries); orders and inquiries refresh by themselves every 45 seconds when idle (never while typing or with a window open); copy buttons for the booking ID and customer link; skip link; readable credit on phones; fixed heading order and two unlabeled settings fields.

## Pricing and finance (owner/manager only)
- **Cost-based tour pricing** (Tours, edit a tour): a toggle between a manual price and Cost + profit %. In the second mode, staff enter the cost of running the trip and a profit percentage; the price shown to customers is always calculated on the server (cost × (1 + margin/100)), never trusted from the browser, and shown live as a preview while typing. Content editors and sales staff still see and use the plain price field, and can never see, edit, or accidentally blank out the cost or margin — the server strips those fields from their saves.
- **Custom, one-off itineraries** (Orders > + New order): the same Manual / Cost + profit % choice is available when staff create a custom order for a specific customer that never becomes a public tour. Available to anyone who can create orders (Super Admin, Manager, Sales, Tour operator), since this is a private quoting tool for that one booking, not a change to a published price.
- **Cost snapshot per booking**: each booking stores the tour's cost at the moment it was booked, so editing a tour's cost or margin later never changes the profit already recorded for past bookings.
- **Finance page** (`/admin/finance`, Super Admin/Manager only): a month picker, revenue/cost/profit/margin for the month on a cash basis (a payment counts in the month it was recorded as paid; each payment carries its proportional share of that booking's cost), a per-tour breakdown, and a flag for bookings with no cost recorded. A matching branded PDF can be downloaded for any month.

## Cost + profit % pricing on the itinerary itself
Every itinerary (not just tours or custom orders) can carry its own cost and profit margin, since the same trip can genuinely cost differently for different guests. In the editor's "Closing page" section, a Price settings panel lets staff enter the true cost and a margin; the price shown to the guest is calculated on the server, the same tamper-proof way as tours and custom orders. Saving it:
- writes the calculated price into the itinerary PDF's price line automatically ("$520 for this trip"),
- and, when the itinerary is linked to a customer's order, updates that order's total and cost snapshot to match, so the invoice and the Finance page stay in sync.
Leaving both fields blank keeps the old free-text price line, unchanged.

## Audit finding: Finance showed $0 cost for percentage-priced corporate requests
Started the deeper audit by testing corporate requests, dual pricing, currency conversion, payments, and notifications together instead of separately — exactly the kind of combined test the earlier audit couldn't cover in one pass. Found a real bug: a percentage-priced corporate request (cost only, price = cost + fee%) showed correctly on its own page, but on Finance it showed **$0 cost and 100% profit margin** — because Finance's cost-sharing math assumed every corporate request's total price came from summing each service's own "price" field, which is never set in percentage mode.

Fixed by having Finance work out the total price the same way the request's own page already does — cost × (1 + service percent) in percentage mode. Verified with a real EGP request: cost correctly went from a wrong $0 to the right $388, and profit from a wrong $446 down to the right $58.20.

Confirmed the rest of the chain is sound: payment-complete and cancellation notifications both fire correctly and exactly once for a request using percentage pricing in a foreign currency, and Finance's revenue figure was already correct throughout — only the cost side was wrong.

## Audit finding: a cancelled referral kept its reward paid out
Continued the audit by testing the full referral loop combined end to end — review, referral code, a referred booking, its reward, then cancelling that referred booking. Found a policy gap: cancelling the referred booking removed nothing — the referrer kept a reward for a trip that never happened, and the Referrals dashboard kept counting the cancelled booking's revenue and discount.

Fixed by reversing the reward automatically the moment a referred booking is cancelled (kept as a REVERSED row for history, not deleted, and never re-applied even if the booking is later un-cancelled), and by excluding cancelled bookings' revenue/discount and reversed rewards from the Referrals report and the customer's own reward balance. Rewards already paid out before this fix are untouched — this only changes what happens going forward. Verified with a real scenario: a fresh referred-and-paid booking earned its referrer a $9.90 reward, and cancelling it correctly zeroed that reward and dropped the booking from the code's stats, while a pre-existing older reward (from before this fix) correctly stayed at its original $9.90 and ACTIVE.

## Fixed: itinerary pricing was hardcoded to USD when not linked to an order
When an itinerary is linked to a real order (the normal "+ New order" → price it flow), it already correctly followed that order's own currency. But a "Generate a quick PDF", "For the website (a tour)", or "Create a template" itinerary — none of which are linked to an order — was silently locked to USD with no way to change it, in both the editor and the actual generated PDF.

Fixed: unlinked itineraries now get a currency selector on the Price tab (same options as everywhere else — USD, EUR, GBP, EGP, AED, SAR), and it's remembered. When an itinerary is linked to an order, the selector correctly disappears in favor of a note that it's following that order's currency — the single source of truth stays with the order, so the two can never disagree.

Tested for real, not just in the editor: created a quick PDF, set it to EGP with a 500 cost and 20% margin, saved it, reloaded the page fresh and confirmed EGP was still selected, then downloaded the actual generated PDF and confirmed it read "EGP 600 per person" — not USD. Separately confirmed a normal order-linked itinerary still works exactly as before, with no selector and no behavior change.

## Fixed: System status now catches a missing sender name on emails
The cause of the "email shows as info" complaint isn't code — it's the EMAIL_FROM value in Vercel. Emails send exactly as whatever that variable is set to; set to a bare address (info@egyptknight.com) with no name attached, that's exactly what recipients see. The fix is a one-line change in Vercel: set EMAIL_FROM to `Egypt Knight Tours <info@egyptknight.com>` instead of just the bare address.

Since System status previously only checked that EMAIL_FROM was non-empty, this exact misconfiguration passed as "OK" with no warning. Fixed that: it now checks EMAIL_FROM is properly formatted with a sender name, shows the fix inline (including the exact value to paste in) when it isn't, and shows the real value it will send as when it is. Verified both states directly: a bare address now correctly shows "To do" with the fix instructions, and the properly formatted version shows "OK — Sends as: Egypt Knight Tours <info@egyptknight.com>".

## Fixed: track links always said "That link isn't valid"
Found the real cause: the tracking page requires a signed token in the link (?t=...) to open a booking directly — without one, it always shows "That link isn't valid," by design, so a stolen link alone can't be used to look up a booking. Three places were building track links without that token at all, so they were broken 100% of the time: the "Customer view" button, the "Copy customer link" button, and the welcome message's tracking link. The customer's own confirmation email was already correct and unaffected.

Fixed all three, and made "Customer view" reuse the same already-correct signed link instead of building its own. Verified for real: created a booking, pulled the link from all three places, confirmed each one now includes the token, and actually opened one — the real booking loads correctly instead of the error page.

## Fixed: links could still show a .vercel.app address instead of egyptknight.com
Found the real cause: every link the site generates (tracker links, invoices, the welcome message, guide sheets) was built to match whatever address the request came in on — deliberately, so things worked correctly during the period before egyptknight.com was live and only the Vercel address existed. That rule explicitly still trusted any *.vercel.app address, on purpose, for that transition period.

Now that egyptknight.com is confirmed live, that's the wrong behavior: if the admin is ever opened through an old Vercel URL (an old bookmark, a Vercel dashboard preview link), every link generated in that session would still carry the Vercel address into a customer's email or WhatsApp message.

Fixed at the source, in the one function every link in the whole site goes through: it now only ever uses egyptknight.com (or localhost, for local testing) — a Vercel address is no longer treated as trustworthy, exactly like a forged address would be. Checked the rest of the project too — the sitemap, robots.txt, and page metadata were already correctly wired to the real domain; this was the one place that wasn't.

Verified for real: sent a request with a spoofed egyptknighttours-abc123.vercel.app address, both creating a booking and opening it in admin, and confirmed the generated links used the real domain, not the Vercel one, either way.

## Welcome message action on the order window
A new "Welcome" section on every order (next to WhatsApp/Call/Email) — Copy or send a ready-made WhatsApp welcome message, prefilled and personal:
- Greets the lead traveler by first name, signed with your name from Settings → Company info → Signature name (e.g. "I'm Nada from Egypt Knight Tours").
- Lists the booking: lead traveler, traveler count, booking ref, tour name.
- A link to track the booking and find documents.
- Up to 2 relevant travel guides for that tour's destination, and up to 2 other tours in the same destination as a soft upsell — both pulled live from real published content, not hardcoded.
- Closes by asking for arrival details, same as the original.

Tested against a real booking on a real tour (Giza Pyramids): correctly recommended the actual "Egypt Pyramids Guide" and the actual "Grand Egyptian Museum and Pyramids" tour, both live links. Tested a custom/one-off booking too, to confirm it still works when there's no exact destination match. Both the Copy and Send-via-WhatsApp buttons checked and confirmed to carry the identical message.

## Bug fix: non-USD payments were counted at face value in Finance and Reports
A real, serious bug: a 30,000 EGP payment was being added into Finance and Reports as if it were $30,000 — no currency conversion happened anywhere. Verified the exact scenario end to end before fixing: a 30,000 EGP corporate request showed as $30,000 revenue.

Fixed at the root: every dollar figure in Finance and Reports is now converted to USD, using exchange rates you can see and edit in Settings → Company info → Exchange rates (seeded with today's approximate rates for EUR, GBP, EGP, AED, SAR). Confirmed against real data: that same 30,000 EGP payment now correctly shows as $582 (30,000 × today's ~0.0194 EGP rate), a $500 USD booking stays exactly $500 as it should, and the two combine correctly to $1,082 — checked on both Finance and Reports, and on both bookings and corporate requests.

One honest limitation: this uses today's rate for every past payment, not the rate on the day each one was actually received. Rates move day to day, so older converted figures will drift slightly as the rate changes — good enough for a clear overall picture, but worth knowing if you're reconciling to the cent.

## Corporate requests: custom service names, two pricing models
Two changes to how corporate request services and pricing work:

**Custom services**: the service type field is now a single combobox — pick one of the usual options (Transfer, Tour guide, etc.) or just type your own directly, no need to select "Other" first. Tested with a genuinely custom name ("Camel ride at sunset") end to end.

**Two pricing models, chosen per request**: alongside the original "price each service" flow, a request can now use "fixed percentage on the total" instead — enter each service's cost only, and one service-fee percentage sets the price automatically. Confirmed with real numbers: two services costing $100 and $50 (total $150), a 20% service fee, correctly worked out to $180 total and $30 profit. The invoice reflects this too: in percentage mode it lists what's included without a price per line, then shows Subtotal → Service (X%) → Total — confirmed in the actual downloaded PDF: "Subtotal $150 · Service (20%) $30 · Total $180" — with cost and profit correctly never appearing on the client-facing document either way.

## Admin notification system, properly integrated and properly logged
Reused the existing email infrastructure rather than building a second one: every notification now flows through one function that sends the email AND logs the attempt (success or failure, with the real error message) to a new table, visible on System status under "Recent notifications." Confirmed the failure path works for real, not just in theory — with a deliberately invalid email key, a notification genuinely failed and the exact provider error ("Email provider returned 403") showed up correctly logged and visible on screen.

Four new triggers, each tested against real data:
- **New order created directly in the admin** (not just the public website) now also alerts staff — previously silent.
- **A booking or corporate request reaching fully paid** — confirmed a partial payment does NOT trigger it, and the payment that completes it does, exactly once.
- **A booking or corporate request being cancelled** — the email explicitly flags it if money was already paid, since that's a possible refund to sort out. Confirmed a repeat cancel doesn't re-fire the notification.
- The existing post-trip review invite email also now goes through the same logger, instead of being invisible if it failed.

On the brief's other two asks — "refund" and "new customer registration" — neither is a real concept in this system today (there's no refund tracking, and customers aren't separate accounts), so nothing was invented for them. Cancellation-with-prior-payment is the closest honest equivalent already built.

A full line-by-line audit of every feature wasn't realistic in one pass, so this focused on the one concrete, well-defined ask (notifications) plus a few high-value spot checks rather than a superficial pass over everything. One genuine check worth recording: verified empirically, not just in the schema, that deleting a corporate request correctly removes its services and payments together — no orphaned rows left behind.

## Corporate requests: payments, finance, contact actions, search
Four additions to the Corporate Requests flow:
- **Finance integration**: corporate revenue, cost and profit now flow into the main Finance KPIs (combined with bookings) and into their own "Corporate requests" breakdown table — on the Finance page and in the downloadable PDF report. Verified end to end: a real $150 request with $100 cost showed up correctly as $150/$100/$50 in both places.
- **Payment recording**: each request now has its own Payment section - record an amount, see paid vs. balance, a running history, "Paid in full" once settled - exactly mirroring how customer orders already work. Cost stays hidden from non-finance roles; the price/paid/balance figures stay visible, since anyone handling the request needs to see them.
- **Contact actions**: WhatsApp, Call and Email now appear on each request, targeting the requesting company's own contact details.
- **Search and filter**: the request list is now a live-filtering view (search by company/ref/customer, filter by status) matching the Orders list.

Found and fixed a real bug before any of this could even build: the new search/filter component is client-side, but it imported from the same file as the server-only database code, which would have broken the production build entirely. Fixed by splitting the plain labels (usable by both client and server code) into their own file, separate from the database functions - and confirmed with a full `npm run build`, not just the faster type-check, since that's what actually caught it.

## Fixed: mobile bottom nav was crushed and overlapping
With 9 sections now (Orders through Settings), the phone bottom nav was cramming all 9 into equal-width columns, so labels like "Itineraries" and "Reports" visually overlapped. Fixed with a "More" pattern: the phone nav now shows the 4 most-used sections (Orders, Inquiries, Tours, Itineraries) plus a More button; tapping it opens a small grid with the rest (Reports, Finance, Referrals, Corporate, Staff, Settings), dismissible by tapping an item, tapping the backdrop, or navigating. More lights up gold whenever the current page is one of the items behind it. Adapts automatically to how many sections a role can actually see, so it won't need revisiting the next time a section is added.

## Corporate / other-company requests — a separate request type
A new, entirely separate flow at Admin > Corporate, for services arranged for other companies and travel agencies rather than direct customers. Its own two database tables, never touching bookings, so the existing Order flow works exactly as it did before (verified with a real public booking end to end).

Each request holds the requesting company's details, the end customer if known, and multiple services (Transfer, Entrance tickets, Permits, Felucca, Motor/boat, Tour guide, Hotel, Nile cruise, Airport services, Transportation, Other) — each with its own date, location, supplier, cost and selling price. Cost and profit are hidden from non-finance roles, the same as Tours and Orders. Totals (cost, price charged, profit) are calculated automatically across all services on the request, and a branded, professional invoice can be generated and downloaded directly from the request — itemized by service, with the total, never showing cost or profit.

Two real bugs found and fixed while testing against the spec's own example data:
- The request list showed "0 services · $0" for every request, even ones with real money on them. The cause: a correlated subquery compared each request's id against the wrong table's id column (both tables have one named "id"), so it silently matched nothing. Fixed by qualifying the table name explicitly.
- Removing a service silently did nothing. The cause: the delete button's form was nested inside the edit form, which is invalid HTML — browsers drop the inner form, so the button was submitting the outer (edit) form instead. Fixed by moving it out as a sibling.

## Booking sources: Website, WhatsApp, Email, Phone, Viator
Every booking now has a real Source. Real online bookings are always tagged Website automatically. "+ New order" now asks how the booking came in (WhatsApp, Email, Phone, or Viator) — shown as a small badge on every order in the Orders list, with a filter to show just one source, and shown clearly in the order's own Trip details.

Viator has its own workflow, since the guest already paid through Viator:
- Picking Viator in New Order replaces the usual "price it later" flow with one field: the total the guest paid. That order is created already marked Paid, with a payment record noting it was settled through Viator.
- The Payment tab shows a clear note instead of the usual deposit-tracking form: paid in full through Viator, use Notes for anything extra to collect.
- Linking an itinerary to a Viator order no longer requires entering a cost and margin, and never overwrites its already-correct total, even if staff fill those fields in anyway.
- A newly created Viator order (already priced) opens straight to itself instead of being sent to the "now price it" itinerary picker, which only unpriced orders (every other channel) still go to.

Automatic Viator import (pulling bookings in from Viator's own systems) needs Viator Supplier/Partner API credentials, which the business has to obtain directly from Viator — that part is not yet connected.

## Modern SaaS design refresh, across the whole admin
Redesigned at the shared design-system level, so it cascades through every page automatically rather than touching each one by hand:
- **Cards** now have soft depth (subtle shadow instead of a flat border only), buttons have a tactile press effect and shadow, inputs have a smoother focus transition.
- **Sidebar navigation**: the active item is now a soft gold-tinted background with a left accent bar, instead of a solid filled pill — a calmer, more "SaaS dashboard" feel that still uses the brand's gold.
- **New shared primitives** (`.stat-card`, `.stat-value`, `.table-modern`) for KPI numbers and data tables, applied to Finance and Referrals: bigger, bolder numbers; sticky table headers; row hover; consistent spacing — used consistently instead of each page inventing its own version.
- Found and fixed two real bugs along the way: a `bg-cream` class used in the itinerary editor's hotel box referenced a color that was never actually defined (silently rendered no background at all) — now uses the real sand-100 tone; and two of the new stat/table styles were built with text too light to pass contrast, caught by the same accessibility scan and fixed at the shared source.

Re-ran the full accessibility scan across every single admin page, every settings tab, every order-window tab, and every itinerary-editor tab, on both desktop and phone — 0 violations. No mobile overflow anywhere, all 47 automated tests still pass, and the phone-keyboard test is still 11/11.

## Order window: the top button row, organized
Was seven same-weight buttons wrapping across up to four rows before you even reached the tabs. Now three clear tiers: WhatsApp, Call and Email stay full-sized (the actions used most); Customer view and the two copy-link buttons are smaller and lighter, since they're reference actions, not the main task; and once a trip is Completed, Copy review link and Send review link sit together in a small labelled green "Review" group, set apart since it's a distinct step. Confirmed the review group is correctly absent on every order that isn't Completed yet, and every button still works exactly as before.

## Full admin QA sweep
A systematic pass over every admin page, every settings tab, and every tab inside the order window and itinerary editor: 0 accessibility violations, 0 broken pages, 0 mobile layout overflow. Found and fixed two genuine bugs along the way — the Reviews settings field and every "one per line" wording field (payment terms, documents list) had no real label, just text sitting next to the box. Also added a Referral program check to System status, the one recently-added feature it hadn't caught up to yet.

Re-ran the full critical path with everything recently built layered together — new order, price it via an itinerary, pay it, mark it Completed, generate the review link, submit the review, get a referral code — end to end with no regressions and the correct guest name at every step.

## Fixed: booking with the same email but a different name
A real bug, not just confusing behavior: booking again with an email already on file silently renamed the shared customer record, so every past order, invoice, email, itinerary and the guide sheet for that email then showed the newest name — even on trips booked long before. Two people can genuinely share a household email; one person can also spell their name differently between bookings. Fixed by giving every booking its own name, set once at booking time and never changed by a later one. The shared customer record (used to link repeat bookings and referral rewards) keeps its original name and is no longer touched by a booking's name at all. Verified end to end: booked twice on the same email with two different names, and confirmed the Orders list, each order's own window, and the actual invoice PDF each showed the right name for that specific booking.

## Multiple staff alert emails
New booking and new inquiry alerts can now go to more than one inbox. Settings > Company info has a new "Staff alert emails" field — comma-separated, optional, falls back to the single Email field if left blank. The customer-facing address (mailto links, invoices, legal pages) is untouched; this only affects who gets notified internally.

## Staff accounts (owner-only)
Admin > Staff lets an owner (Super Admin) create, edit and remove staff logins, with a role for each (Owner, Manager, Sales, Content editor, Tour operator) - this was previously only possible by setting the single ADMIN_EMAIL/ADMIN_PASSWORD environment variable. Two accounts can share the same password; each is still a separate login with its own email and role. Guards in place: you can't remove or demote your own account, and the last remaining owner account can't be demoted or removed either, so the team can never lock themselves out.

## Live site check, after the domain went live
Tested the real production site at egyptknight.com: homepage, tours list, a tour page with real photo and pricing, a destination page, FAQ, privacy policy and contact all load correctly, www redirects to the apex in one hop, and private pages (/track, /admin/login) are correctly kept out of automated/search access by robots.txt.

Found and fixed one real bug: the footer on every page, and the Contact page, showed a hardcoded "Address, licence and registration details: to be added by Egypt Knight" line — it was never actually wired to Settings, even though the homepage's own contact section already correctly showed the real address. Both now pull the real address, phone and licence number from Settings > Company info, live, with no delay after saving.

## One itinerary per order, until the trip is Completed
An order can have only one itinerary linked to it while the trip is still upcoming. The "New itinerary" picker greys out any order that already has one, saying why; a direct attempt is also rejected on the server, the same message either way. Once the order's status is Completed, that restriction lifts — a second itinerary can be attached (for example, a proposal for their next trip), through either the picker or the "Attach to a booking" panel.

## Whole-system audit
A systematic pass over the whole platform for inconsistencies, not just the newest feature:
- **Fixed:** an unpriced order (before an itinerary sets its price) showed "$0 of $0" on the Orders list, which read as broken. It now shows "Not priced yet" with a **Price it** button that goes straight to the itinerary picker with that order pre-selected — instead of the old "Create invoice" button, which made no sense for a $0 order.
- **Fixed:** Settings had two tabs that could be confused — "Reviews" (Tripadvisor testimonials on the homepage) and "Referrals & reviews" (the post-trip program). The second is renamed "Referral program".
- **Added:** referral codes can now be deactivated (and reactivated) from Admin > Referrals — closing the gap where an abused code had no way to be turned off. A deactivated code is rejected at checkout immediately.
- **Verified, no bug found:** a referral code cannot be used by its own owner (it only works for a customer with no prior bookings, and the owner always has one — their own completed trip); cancelling doesn't retroactively touch money already paid or credited; discounted totals flow correctly into both the Finance and Referrals reports; custom "+ New order" bookings display their own custom title correctly everywhere in the reporting, not the generic placeholder tour name.
- **Known, accepted limitation:** an order can have more than one itinerary linked to it (this predates the pricing work); if two are both priced, whichever is saved last sets the order's total. In practice staff work from one itinerary per order, but this is worth knowing.

## Referral message fixes
The "Share on WhatsApp" message on the unlocked-code panel was missing everything after the discount line — no brand name, no link. It now always names Egypt Knight Tours and links to the tours page, e.g. "I just had an amazing trip with Egypt Knight Tours! Use my referral code AMIRA2D2F for 10% off their first booking. Browse their tours and book yours: https://egyptknight.com/tours". Also fixed: the button was pre-addressed to the business's own WhatsApp number instead of letting the customer pick who to send it to; a fixed-amount discount or reward showed no currency symbol ("20 off" instead of "$20 off"); the earned-reward amount was calculated but never actually shown to the customer. The word "code" on the customer-facing page now reads "referral code" throughout. The staff "Send review link" WhatsApp message now also names the business instead of saying "us".

## Sending the review link without email set up
Once a trip is marked Completed, its order window shows "Copy review link" and "Send review link" (opens WhatsApp with the message and link ready) — so the review page can be tested, or genuinely used, before email is connected. The invite email still sends automatically once RESEND_API_KEY and EMAIL_FROM are set; these buttons work either way, as a manual alternative or backup.

## Post-trip reviews and a referral program
Marking a booking Completed automatically emails the customer a private link to a review page. They pick where they left a review (Google, Tripadvisor, Facebook, Instagram — only the ones you have a link for in Settings), confirm, and get a personal discount code to share, with a one-tap WhatsApp share and copy button.

That code is a normal coupon under the hood, so it works everywhere coupon codes already do. When a friend books with it and their payment comes in, the original customer is automatically credited a reward — safe against being paid twice on the same booking. Both the friend's discount and the reward are percentages or fixed amounts, set in Settings > Referrals & reviews, along with the program's on/off switch and the Google review link.

Admin > Referrals (Super Admin/Manager only) shows reviews completed vs waiting, codes generated, bookings and revenue per code, discounts given, rewards paid out, and returning referrers.

## Prices are per person, and the itinerary editor is now tabs, not one long scroll
Cost and margin (tours, itineraries) are always per person. When an itinerary is linked to an order, the price per person is multiplied automatically by that order's travelers (adults + children, infants free) to get the total — add or remove a traveler on the order and the price follows, nothing to recalculate by hand. The itinerary PDF's price line states both, e.g. "$90 per person — $360 total for 4 travelers".

The itinerary editor is now four tabs — Content, Days, Price, Booking & sharing — instead of one long page. Price settings has its own tab, entirely separate from the trip content. Every section within a tab is its own collapsible panel, so nothing forces a long scroll to find one field.

## One rule for pricing: cost + profit margin, everywhere, no manual price
Redesigned so price always comes from a cost and a profit margin, never typed in directly, and lives in exactly one place per situation:
- **Tours** (the public catalog price, before any customer exists): cost + profit % is now the only way to price a tour. Content editors can see the current price but cannot set or change it — only Super Admin/Manager can, and a brand-new tour a content editor creates is forced to stay a Draft, at $0, until a manager prices it.
- **"+ New order"**: no longer asks for any price at all — no manual total, no cost + margin, no deposit %. It only captures the customer and trip, then goes straight to the itinerary picker with that order pre-selected, because that is the next and only place to price it.
- **The itinerary**: the single source of guest-specific pricing. Cost + profit % is required the moment an itinerary is linked to a real order — saving is blocked with a clear message until both are filled in. There is no manual price line anywhere anymore.
- **Editing an order's details** no longer includes a total field either — only an itinerary's cost + margin can change what an order is worth.
- **Every order now shows its own cost, profit and margin** directly in the Payment tab (Super Admin/Manager only), instead of that being invisible outside the monthly Finance report.
- **An itinerary can only ever become a website tour if it was started that way.** Each itinerary now remembers why it was created (for a customer, for the website, or a quick PDF); the "publish as a tour" option only appears for ones made with "For the website (a tour)", so a customer's private itinerary can never accidentally go public.

## Safety check before repricing a sensitive order
Saving cost + profit % on an itinerary that is linked to an order which is cancelled, already marked completed, or already has a payment recorded now asks "are you sure?" first, naming the reason and the new total, instead of silently overwriting it. Confirming applies the change and leaves a note in that order's activity timeline recording the old total, the new total, who changed it and when. Declining leaves the order exactly as it was. An order with no payments and a normal status still saves instantly, with no prompt.

## Itinerary creation, redesigned for clarity
Itineraries > + New itinerary opens one picker page with four clear, self-contained cards instead of a single buried form:
- **For a customer**: pick one of your orders; name, dates and traveler count are filled in automatically.
- **For the website (a tour)**: build the plan, then a highlighted panel below lets you publish it as a tour.
- **Create a template**: name required up front, since that is how you will find it again; can start from another template.
- **Generate a quick PDF**: a one-off, not linked to anything.
Each one can start blank or from an existing template. After creating, the editor shows a one-line "Next step" tip matching what was chosen, so nobody has to guess what to do after clicking Create. Importing from an existing PDF is still available, tucked under "Or import from a PDF you already have" on the list page.

## Migration tools (moving from another website)
- **Redirects** (Settings > Redirects): old address to new page, paste many at once, test box, built-in rules for WordPress tour-site addresses. Old addresses that match no page now flow through a catch-all that applies them; otherwise a normal 404.
- **Tour import** (Tours > Import CSV): creates draft tours from a spreadsheet, copies photos from a named https website (private networks blocked), creates missing destinations. **+ New destination** in Destinations.
- **`npm run check-migration`** lists every old address that would 404 on the new site. Plan: `docs/06-migration-from-wordpress.md`.

## Website content and SEO
- Photos are uploaded from a phone or computer (no links): tours, destinations, itinerary cover/day/activity photos and the homepage photo. Stored in the database, resized, served from `/api/media/[id]` with year-long caching and responsive sizes.
- **Destinations** admin: change each destination photo and text. Tours without a photo use their destination's photo.
- **Itinerary → tour**: "Add this itinerary as a tour on the website" creates or updates a bookable tour from an itinerary.
- Booking now requires a nationality (dropdown), saved on the customer and the lead traveler and shown in the admin.
- SEO: keyword-focused titles and descriptions, 7 landing pages under `/egypt-tours/…`, 9 travel guides, rewritten destination pages with FAQ and destination schema, homepage schema (agency, website search, FAQ), keyword footer and sitemap entries. Filtered tour URLs are noindex.
- Homepage video section (YouTube, starts at 0:14; link and start time editable in Settings → Website).

## Travel guides and topic clusters
- 20 guides in 3 clusters, each with one complete "pillar" guide: **Plan your trip** (Egypt Travel Guide 2026), **Where to go** (Best Places to Visit in Egypt) and **Itineraries** (7 Days in Egypt). Every guide links to its pillar, to related guides, to destination pages and to tour landing pages.
- Articles have a contents list, key takeaways box, tables, FAQ (with FAQ schema) and Article schema. Written in a simple format in `src/db/content-v3.ts`; tests check every internal link.
- The cost guide's prices are estimates: review them before relying on them.

## Travelers, passports and operations (order modal)
- **Travelers tab:** one card per person (adult, child, infant) with name, age (required for children), date of birth, nationality, passport number and expiry, notes, and passport/visa upload from a local file (JPG, PNG, WebP or PDF, up to 4 MB). Warns when a passport expires within 6 months of the trip.
- **Files are encrypted** (AES-256-GCM) before storage in the database, downloadable only by logged-in staff, and every view, upload and delete is written to the audit log. Set `FILE_ENCRYPTION_KEY` in Vercel for a dedicated key; otherwise it derives from `AUTH_SECRET` (changing that would make existing files unreadable). Delete files after the trip.
- **Operations tab:** assigned tour guide (managed in Settings → Tour guides), preferred language (warns if the guide doesn't list it), driver, vehicle, arrival and departure flights, pickup time, hotel, room type, occasion, visa status, emergency contact, dietary and accessibility needs, plus a WhatsApp button that sends the tour details to the guide.
- The Overview tab shows what is still to collect; the orders list shows guide and passport progress.

## Import itineraries from PDF
- `/admin/itineraries` has **Import from PDF**: select one or many text PDFs (up to 4 MB each). Each becomes an editable itinerary or template with the title, intro, days, timeline items, included/excluded lists, price and payment terms, plus a fresh headline and hook for every day.
- It is rule-based (looks for lines like "Day 1: Cairo", "The price includes"). Layouts that differ a lot may need review in the editor. Scanned PDFs (images only) aren't supported.

## Documents: invoices, itineraries, PDFs (built and tested in a browser)
- Branded PDFs (same fonts, colours and logo as the site) generated on the server. Invoice: "almost confirmed" hero, total due and deadline, clickable pay button, price breakdown, How to Pay, terms, cancellation. Itinerary: cover, overview, one magazine page per day, included/excluded, closing call to action.
- Bank details and payment methods are edited in `/admin/settings` and stored in the database only. New PDFs use the latest details; old PDFs keep the details they were issued with.
- Booking page (`/admin/bookings/[id]`): Documents section with preview, download, email, resend, WhatsApp link, mark as sent, history; record partial or full payments (status moves to Partially paid, then Paid / confirmed); invoice generation moves the booking to "Invoiced, awaiting payment" unless another status is chosen.
- Itinerary builder (`/admin/itineraries`): days and timeline blocks, reorder, duplicate, headlines and hooks, templates (two seeded), save as template, attach to a booking.
- Customers see documents you marked or emailed as sent on their booking tracker, via signed links.
- Email sending needs `RESEND_API_KEY` and `EMAIL_FROM`. Without them nothing is sent and the admin says so.

## Needs external services (not connected yet)
| Feature | Needs |
|---|---|
| Card payments and deposits | Stripe or Paymob keys. Payments are stored as `MANUAL` / `PENDING` and staff send a link. |
| Emails and follow-up sending | Resend key and verified domain. `follow_ups` rows are scheduled but nothing sends yet. |
| WhatsApp automation | Meta WhatsApp Cloud API. Click-to-chat with context already works. |
| Images | Cloud storage (Cloudinary/S3). Cards use gradient placeholders. |
| Traffic and SEO performance | Google Analytics and Search Console. |
| Real reviews | None shown until real customers submit. Submission and moderation UI is next. |

## Not built yet (next)
1. Review submission and moderation, customer account portal.
2. Destination/guide/blog/coupon/upsell admin editors (data model exists).
3. Follow-up sender (Vercel Cron + Resend templates), abandoned-booking capture at checkout.
4. Arabic locale routing, budget calculator, Nile cruise and transfers landing pages.
5. Browser end-to-end tests and a Lighthouse pass.
6. Real company details in footer and schema (licence number, address, phone).

## Known limits
- Availability is date-only (no per-date capacity yet).
- Rate limiting is in-memory (single instance); move to Redis for multi-instance deploys.
- The `@` import alias needed an explicit webpack alias in `next.config.mjs` in this environment.

## Itinerary builder: explicit days/nights
The itinerary PDF's "X days · Y nights" chip used to be worked out purely from the number of day blocks in the builder (days = block count, nights = days − 1). That breaks for a real, common case: a highlights-only itinerary with fewer detailed day blocks than the trip's actual length (e.g. a summarized "8 days / 7 nights" trip written up as one overview block plus a few highlight days), or a Nile-cruise leg where the meaningful count is nights, not blocks.

Added explicit "Days" and "Nights" number fields to the itinerary builder's Content tab (left blank by default, which keeps the old day-block-count behavior — no change for existing itineraries). When set, they override the auto-derived count everywhere the PDF shows it (cover chip and the "days / nights / destinations" stat tiles). Importing an itinerary from a source PDF also now picks up an explicit "8 days / 7 nights" (in any order, with dashes, commas or slashes) from the file name, subtitle or title and pre-fills these fields automatically.

Verified in a real generated PDF: a 1-block "quick PDF" itinerary with Days=8/Nights=7 set produced "8 days · 7 nights" throughout the PDF; a 3-day-block itinerary left blank still correctly showed "3 days · 2 nights" (no regression); and importing a file named "Cairo + Cruise 4 nights - 8 days-7 nights.pdf" correctly picked up 8/7 (not the "4 nights" describing just the cruise leg).

## Customer feedback round: itinerary import on orders, email-or-phone, tour days/nights, tour PDFs
- **Import itinerary from PDF on an order.** The order window's Itinerary section and the "New itinerary → For a customer" card (where a new unpriced order lands) now offer: Blank, Import from PDF, or any template. An imported PDF is linked to the order and gets the customer's name, travelers and dates from it, the same as the other two starts.
- **Email OR WhatsApp when adding a customer.** One is enough. The missing one can be added later from the order's Customer card (Edit), which also refuses an email already used by another customer. The same person is recognized by email, or by WhatsApp number when there's no email (digits only, spacing doesn't matter) — for staff orders and website bookings alike. Emails that need an address (invoice, itinerary, booking confirmation, review invite) are skipped with a clear message when a customer has none. Live databases are migrated once on start: the customers table is rebuilt with email optional, keeping every row and id (tested on a copy of the old schema with existing customers and bookings).
- **Tours: Days and Nights inputs.** Nights defaults to days − 1 when left blank. Shown as "8 days / 7 nights" on tour cards, the tour page and the PDF; 1-day tours still show hours.
- **Every tour downloadable as a PDF.** Same branded itinerary PDF as customer itineraries, using the tour's website photo on the cover (or the destination's), its length, highlights, day-by-day plan, included / not included, starting price and a "Book this tour" button. Customers get a "Download itinerary (PDF)" button right under the tour title; staff get PDF / Preview / Download on the tours list and tour editor (drafts too).
- **Inconsistencies found and fixed while doing this:** the order window let staff create a second itinerary on an active order, bypassing the one-itinerary-per-order rule used everywhere else (now enforced and explained); itineraries started from the order window were marked as "quick PDF" instead of "customer"; an order-linked itinerary's end date came from the number of day blocks, ignoring the explicit Days field; publishing an itinerary as a website tour ignored its explicit Days/Nights; the itinerary PDF said "1 days · 0 nights" for day trips (now "Day trip", with correct singular/plural everywhere); a phone-only returning customer could reuse a first-booking-only coupon (the check now uses the same customer-matching rule).

## Fixes found while writing the staff guide (walking every daily task on real screens)
- **Undo a payment.** A mistyped payment can now be removed from the order window (Remove, with confirmation). It's kept as VOID for the record, the balance and status are recalculated, the order history says who removed what, and a referral reward is reversed if no money is left. Before this there was no way to correct a wrong payment.
- **Profit % wording.** The itinerary/tour field now reads "Profit margin (% added on top of cost)", and the order window shows both "25% on top of cost · 20% of the price", so the two numbers no longer look like a mismatch.
- **Custom orders on customer-facing pages.** The customer tracker showed "Custom experience", a link to a tour page that doesn't exist and a made-up destination; the invoice showed "Destination: Cairo" for any custom order. Both now show the order's own title and no fake destination.
- **"Paid in full" on an unpriced $0 order** (order window, guide sheet, corporate requests) now says "Not priced yet" / "No services priced yet".
- **No-email customers:** the invoice form no longer offers "Email it to (blank)"; the Email button is hidden and WhatsApp is suggested.
- Staff "fully paid" notification summed voided payments too; now counts only real payments. Tour form showed a raw "pricingModel" label.

## Customer card: every detail editable
Order window → Overview → Customer → Edit now edits name, email, WhatsApp, other phone, nationality and country (email or WhatsApp still required; an email used by another customer is refused). The name is this order's guest name only, so other orders on the same email keep theirs; the lead traveler is renamed with it when they were the same person, and the change is written to the order's history. Contact details, nationality and country belong to the customer and update on all their orders; the lead traveler's nationality follows when it was just a copy of the customer's (a nationality typed from a passport is never overwritten).

- **Name edits now show on the customer's tracking page.** The tracker greeted the customer using the shared customer record's name, so renaming an order in the admin changed everything except what the customer sees. It now uses the order's own guest name like every other page, and renaming also updates "Prepared for" on the order's itinerary so the next PDF carries the new name. Invoices and itineraries already sent keep the name they were issued with (make a new version to change them).

- **A failed save no longer wipes what you typed.** When a form was refused (a missing or invalid field), the page reloaded from the database and everything typed was lost. A new `FormKeeper` remembers the values on submit and puts them back (photo included) when the page returns with the error. Applied to the tour, destination, itinerary, corporate, settings and staff forms. Error messages now name the field in plain words ("Short description: …"). Also: a blank or 0 Hours no longer blocks saving a tour (defaults to 24 for multi-day, 8 for day tours).

- **Itinerary currency is changeable on linked orders too.** Price settings now always show a Currency picker (USD, EUR, GBP, EGP, AED, SAR, QAR, KWD, CAD, AUD, CHF, ZAR). On a linked order, saving also sets the order's currency (logged in its history). Prices are not converted: enter the cost in the chosen currency. Refused if payments are already recorded in another currency. Picking a different order resets the picker to that order's currency.

- **Customer view / tracker now uses the order's currency.** The Payment box (subtotal, discount, total, paid, still to pay, deposit line) was hardcoded to dollars; it now follows the order's currency (€ order shows €). Audited every other place that shows order money (admin order window, guide page, emails, PDFs, corporate): all already use the order's currency. Invoices/itineraries generated before a currency change keep their old currency until regenerated.

## Staff panel redesign
- **New frame.** Dark ink sidebar on desktop (menu grouped into Daily work / What you sell / Business / Admin) and a dark header and bottom bar on phones, with gold for the current section and waiting counts. Account menu (view site, log out) behind the avatar on phones.
- **Orders.** The four counters and the row of filter pills were two copies of the same thing; they are now one stage strip that both counts and filters (plus "This week"). Each order leads with its travel date as a ticket stub whose edge colour is the stage. Search and filters take one row.
- **Tours / Itineraries.** Photo thumbnail and status on each tour, one primary action (Edit) with quiet links for the rest, Delete asks first. Itineraries show their day count and linked order.
- **Shared.** Admin-only styles live under `.adm` in `globals.css` (`.seg` section switcher, `.chip` filter, `.stub`), so the public site is untouched. Stat cards are 2-up on phones, Finance profit is the emphasised card. New split login screen.

## Order window and flow
- **At a glance.** The order window opens with one dark summary: travel date, customer, trip, travelers, paid of total with a bar, and WhatsApp / Call / Email.
- **Five-step flow.** Price → Invoice → Payment → Itinerary → Trip done, ticked off from the order's real data, with one "Next step" button that explains why and jumps straight to the right place (create the itinerary, create or send the invoice, record a payment, send the itinerary, collect traveler details, mark the trip completed).
- **Less clutter.** Welcome message, customer link, booking ID and review link live under "Messages and links". Tabs stay pinned while scrolling and follow the flow order (Overview, Payment & documents, Travelers, Operations, Notes).
- **New order form.** Grouped into Customer, Trip and Price, more currencies, and the Create button stays visible at the bottom.

## Itinerary flow
- **Four steps that are also the tabs.** Trip details → Days → Price → Send, each ticked when done. A summary on top shows the linked order (tap to go back to it), days, price per person and the order total.
- **Action bar always in reach.** Saved / Unsaved changes, Preview, Save and "Next: …" sit at the bottom of the screen. Leaving with unsaved changes asks first.
- **Days.** Each day is a compact row (number, headline, location, item count, hotel); one is open at a time by default. Big "+ Add day N" at the end.
- **Price.** Live order total, per-person price and your profit in one dark card.
- **Send.** Preview PDF, Create PDF, Create and email, with the list of PDFs already created and whether each was sent. Warns when a linked order has no price yet.
- **Starting from an order.** "Price it" now opens a single "For this customer" start screen with the order preselected; the other kinds sit below.

## Viator prices, private/shared, pickup per order, guide sheet without money
Four changes asked for by the owner. The rules live in one file, `src/lib/order-rules.ts` (no database code, unit tested in `order-rules.test.ts` and `guide-sheet.test.ts`), and every screen and document reads them from there.
- **No price on a Viator customer's itinerary.** An order paid through a marketplace (`PREPAID_SOURCES`, today only Viator) was collected there, so its itinerary PDF, the preview, the public link, the email text, the tracking page and the "paid" invoice never show an amount or ask for money. One rule decides it (`showPriceToCustomer`) and one function builds the PDF data for the preview and the stored document alike (`itineraryPdfData` in `documents.ts`): with the price hidden, the price line, payment terms and pay button are not in the data at all. Each itinerary has a **Show price to customer** switch in its Send step (`itineraries.show_price`, empty = follow the order: off for Viator, on otherwise). Staff still see every amount (itinerary Price step, order window, Finance). PDFs created earlier are snapshots and keep what they said; make a new PDF to get the price-free one.
- **Private or shared can be changed on an order** (Overview, Trip card, Style, Change). `orderSetStyle` checks the tour offers that style and says what will happen before it is saved. A website booking priced from the tour moves by the tour's private upgrade (worked out with `calculateQuote`, applied as a difference so nothing else is repriced), the deposit keeps its share and the status follows the payments recorded. An order priced by its itinerary, or paid through Viator, changes the label only. The change is written to the order's history and the audit log. New invoices, the guide sheet, the tracking page and the orders export (new last column, Style) follow; invoices already made do not.
- **Pickup and meeting point per order** (Operations tab). Pickup place, time, notes, meeting point and pickup details are edited on the order. Meeting point and pickup details start as the tour's own text (they used to come straight from the tour with no way to change them for one order) and have a "Reset to tour default". Stored in `bookings.meeting_point` and `bookings.pickup_info` (empty = the tour's text, so a later tour edit still reaches the order). The guide sheet, the guide's WhatsApp message, new invoices, the tracking page and the calendar file all read `resolvePickup`. Pickup time must be a time (08:00) or a window (08:00-08:30); an older free-text time is kept until someone changes it. Changes are written to the order's history.
- **Guide sheet shows no money.** The Payment card (total, paid, balance) and the "Payment" line of the guide's message are gone, and the sheet's data no longer carries any amount. If a guide really must collect something, staff type it under Operations, "Guide collects on the day" (`bookings.guide_collect_amount`, `guide_collect_note`); only then does the sheet show it.
- **Database.** Five optional columns, added to an existing database by the usual self-update on start (`COLUMNS` in `src/db/bootstrap.ts`). Nothing is rewritten or removed.

## Calendar: orders, corporate requests, payment deadlines and the team's own events (October 2026)
A new staff page, **Calendar** (`/admin/calendar`; menu: Daily work, after Orders; on a phone: More). It opens on the current month: Month on a desk, Agenda on a phone. Nothing on the public website changed.
- **One source.** `calendarFeed(range, viewer)` in `src/lib/calendar.ts` turns the real records into events for a range of days. The page, the JSON it loads per month (`/api/admin/calendar?month=YYYY-MM`) and the subscription feed all call it. Nothing is copied: orders, corporate requests and deadlines are read from their own tables. The rules with no database in them (dates, month grid, bars per week, an order's days, filters, the .ics text) are `src/lib/calendar-core.ts`, with unit tests in `calendar-core.test.ts`.
- **What is shown.** Every order on its travel date, running to its last day when the length is known (its itinerary's days, else the tour's own days), with the pickup time, customer, experience, travelers, guide and the status pill of the Orders list. Corporate requests per service day. Payment deadlines from the latest invoice of an order that still has a balance: owner and manager only, never for Viator orders. A passport flag on the travel day when a passport runs out within 6 months of travel. Cancelled items are hidden unless "Show cancelled" is ticked.
- **Dates.** Every date is a plain day (`YYYY-MM-DD` text, as orders store it), compared as text or moved with UTC arithmetic: an order on 14 Nov is on 14 Nov wherever the server or the browser is. Only "today" depends on place: it is read from the device. The week starts on Monday (`WEEK_START`).
- **Team events** (`calendar_events`, new table): title, date or range, optional time, kind (Meeting, Reminder, Task, Holiday / closed, Other), notes, optional link to an order or a customer, optional assignee, done for tasks and reminders. Changed, moved or deleted by its creator, the owner or a manager; a task can also be ticked by the person it is assigned to. Checked with zod, written to the audit log, and a form sent twice makes one event. Holiday / closed shades its days; it does not stop bookings. Dragging to another day works on a desk for team events only; an order's date is changed in the order window.
- **Views and filters.** Month (bars run across days and weeks, "+N more" opens the day), Week, Day, Agenda. Previous, Next, Today, jump to a month and year. View, day and filters (kind, status, guide, assignee, search, cancelled) are in the address. Arrow keys, Home/End, Page Up/Down and Enter work on the grid.
- **Taps.** An order opens the same order window as the Orders list; a corporate request opens its page; a team event opens its editor. "New" on a day: the usual New order window with the travel date filled in (`NewOrder` is now exported from `OrdersBoard.tsx` and takes `date`), or a new event.
- **Subscribe** (per staff member): a private `.ics` link `/api/calendar/<secret>.ics` for Google, Apple or Outlook calendar. The secret is 32 random bytes, shown once, stored as a SHA-256 hash (`calendar_feeds`); it can be replaced or switched off. It has what that person may see, from last month to twelve months ahead; it never carries an amount of money or passport data. Wrong, replaced and switched-off links answer 404; guesses are limited per address (in the database) and each link per instance.
- **Database (applies itself on the next start, as always).** Two new tables with their indexes, plus `corporate_requests_date_idx` and `corporate_services_date_idx` (`npm run db:sql`, so `migration-sql.ts`), and one index on the invoice deadline kept inside the invoice's JSON (`src/db/calendar-indexes.ts`, run from `bootstrap.ts`; if it cannot be built it is logged and the start carries on). No existing table, column or row is changed. Checked by starting this build on a database made by the previous commit (`/home/claude/qa/ekcal-1-upgrade.mjs`).
- **Not here (they exist only in the multi-company product):** order types other than tours, group tours. **Not built:** a time-grid with hours, recurring events.
- Checked in a real browser with `/home/claude/qa/ekcal-2-calendar.mjs` (1440 and 390) and the end-to-end flow `ekcal-5-flow.mjs` (website booking, order, invoice, payments, itinerary, guide sheet).

## Partner (corporate) invoices: a price on every line, invoice notes, payments and balance (October 2026)
- **Every service shows its price, in both pricing modes.** With "Fixed percentage on the total", each service's price is its cost plus the percentage (`servicePrices` in `src/lib/corporate-constants.ts`, unit tested in `corporate-pricing.test.ts`). Lines are rounded to the cent and any leftover cent goes on the largest line, so they always add up to the request total. The old percentage invoice printed "Subtotal" (the total cost) and the fee: it now shows only selling prices, so the partner never sees our cost.
- **Invoice notes.** A new "Notes on the invoice" box on the request (`corporate_requests.invoice_notes`, added on the next start). The request's internal notes are no longer printed; "Additional requirements" still are.
- **Payments and balance.** The invoice lists the payments received, then Total, Paid so far and Balance due. Fully paid shows "Paid in full" and drops the "How to pay" block; the staff-only payment note is never printed.
- **Fixed:** Sales and Tour operator staff could not add or save a service (the hidden cost field was still required), and a save by them would have reset the cost. Cost is now optional for them and their saves keep the stored cost. Money fields accept decimals (150.50, 12.5%).

## Corporate requests: full audit, payment removal and a history (October 2026)
One set of money rules now drives everything. `requestTotals`, `servicePrices`, `paymentProblem`, `balanceOf` and `isSettled` live in `src/lib/corporate-constants.ts` (no database code, unit tested in `corporate-pricing.test.ts`). The request page, the list, the invoice and Finance (`moneyFor` in `corporate.ts`) all read them, so no screen can work out a different total.
- **Remove a payment.** Each payment on a request has Remove (with a confirmation). It is kept as VOID, never deleted, and listed under "Removed payments". The balance, invoice and Finance follow at once.
- **History.** New `corporate_events` table. Every request records who did what and when: created, details, status, pricing, currency, services added/changed/removed (with the total before and after), payments recorded and removed, invoice notes. Staff only, never on the invoice.
- **Fixed: cancelled services were still charged.** A service set to Cancelled still counted in the cost, the price, the invoice and Finance (the calendar already hid it). It is now kept for the record but charged nothing everywhere.
- **Fixed: payments could exceed what was owed**, be recorded on a cancelled request, or on a request with nothing priced. The server refuses all three with a plain message; the form defaults to the balance due.
- **Fixed: changing the currency after payments** silently relabelled them. The currency is locked once a payment is recorded.
- **Fixed: switching from percentage to per-service pricing** set every service price to 0 (total dropped to nothing). Each service now keeps the price it had. Any pricing change that would take the total below what was already paid is refused.
- **Overpaid requests** (total went down after payment, e.g. a service cancelled) now say "Overpaid by X" on the page and list, and the invoice shows a credit in the partner's favour instead of a misleading "Paid in full".
- **Fixed: deleting.** Any role could delete a request, including one with payments, wiping its money from Finance. Delete is now owner/manager only and only for requests with no payments; others cancel.
- **Fixed: the list showed every request in dollars** ("$30000 of $30000" for EGP). It uses each request's currency and shows what is due.
- **Fixed: cost shown to non-finance staff.** The "cost + % service" hint under the total showed the cost to everyone. It now does only for owner/manager.
- **Fixed: a service could be changed or removed through another request's page** (the request was not checked). Both now require the service to belong to that request.
- Service types are stored as one code ("Transfer", "transfer", "TRANSFER" are all TRANSFER); payment and invoice dates use Cairo time; a request deleted in another tab gives a clear message instead of a false "Saved"; the invoice marks a cancelled request.
- Database: one new table and its index, added on the next start (`npm run db:sql` files edited by hand to match, since packages could not be installed here). Checked on a fresh database and on a copy of the previous release's schema.

## New-order alert in the staff panel (October 2026)
Staff who handle orders (Owner, Manager, Sales, Tour operator) get a large, hard-to-miss alert for new orders, on top of the email Mr. Mahmoud already receives. Built for easy reading: big text, strong contrast, words and an icon (never colour alone), large buttons.
- **On opening the panel** with unseen new orders, a large window lists each one: customer, trip, travel date, people, where it came from, how long ago, and a big "Open order" button. "Got it" clears them; "Later" folds the window into a large dark-and-gold banner at the top of every page until they are seen.
- **While the panel is open**, it checks every 30 seconds. A new order brings the window back (or only the banner if someone is typing or has an order open), plays a short chime (can be switched off, remembered per browser), puts "(2) New orders" in the browser tab's title, and can show a desktop notification when the tab is in the background (asked for once, per browser).
- **What counts as new:** still in the "New order" stage, received in the last 7 days, not yet seen by *you*. Opening the order (from Orders, the calendar or the alert) or pressing "Got it" marks it seen, for you only. Orders you typed in yourself never alert you. Once anyone moves the order on (invoice, cancel...), it stops alerting.
- Code: rules and queries in `src/lib/order-alerts.ts`, the alert in `src/components/NewOrderAlert.tsx` (rendered by `app/admin/layout.tsx`), polling at `/api/admin/new-orders`, seen-marking in `app/admin/alert-actions.ts` (called by `OrderModal`). New table `order_alerts_seen`, added on the next start; rows older than 30 days are pruned by the nightly job. Checked against a real SQLite database built from the migration (website orders, old, cancelled, already invoiced, self-created, per-person seen, more than 20 waiting).

## New order status: Itinerary sent, waiting for decision (October 2026)
For customers who have their itinerary (with its price) but have not said yes yet. Status `ITINERARY_SENT`, shown as "Waiting for decision"; the older manual "Quote sent" means the same and is grouped with it.
- **Automatic.** Emailing a priced itinerary, or marking it sent (WhatsApp), moves an order from New / Inquiry / Confirmed to this status, but only when it is an offer: the price is shown, there is no invoice and nothing paid, and it was not prepaid through Viator. Re-sending changes nothing. Staff can also pick it by hand. Rule: `statusAfterItinerarySent` in `order-rules.ts` (unit tested).
- **Own list.** Orders get a "Waiting for decision" tab between "To do" and "Awaiting payment" (and the same filter on the calendar). They no longer count in "To do" or the menu badge: nothing to do until the customer replies. Each row says when the itinerary was sent and flags "time to follow up" after 3 days.
- **In the order window,** the next step reads "Waiting for <name>'s decision" with the date it was sent, a ready-made **Follow up on WhatsApp** message, and "They said yes: create invoice". Creating the invoice moves the order to Awaiting payment as before; if they say no, set it to Cancelled.
- **Customer's tracking page** says: "We've sent you your itinerary. Have a look, tell us what you'd like to change, or reply when you're ready to go ahead."
- **Fixed along the way:** removing a payment from an order marked Deposit paid did not update its status; and when an order's payments are all removed, it now goes back to the step it really reached (Invoiced, Waiting for decision or New) through one rule, `statusFromProgress`, used by both payment removal and the private/shared switch.
- Existing orders keep their status; ones already sent an itinerary can be moved by hand from the status menu.

## Optional payment link on an invoice (October 2026)
Asked for by the tour operator: for a customer who wants to pay online, staff paste a payment link (from the bank or a payment provider) into the invoice form. Most invoices leave it empty and are unchanged.
- **Where:** order window, Payment & documents, Create invoice: a "Payment link (optional)" field under Amount and Pay by (not hidden under More options). Checked as you type and again on the server (`cleanPaymentLink` in `order-rules.ts`, unit tested): https only, so a typo can't send a customer somewhere unexpected; "https://" is added if left out.
- **On the invoice PDF:** it becomes the big "Complete your payment" button at the top, and a dark "Pay online" card heads the How to pay page, before the bank details. The link from Settings (payment methods) is still used when no link is given for that invoice. Not shown once the invoice is fully paid.
- **Email and WhatsApp:** the invoice email's button becomes "Pay online now", and "Send on WhatsApp" adds "Pay online by card: <link>". Preview shows the link too.
- Stored inside the invoice snapshot (`documents.data.payLink`): no database change. Invoices made before keep what they said.

## Partner services: price per person (October 2026)
Asked for by the tour operator: a Nile cruise at USD 1,340 per person for 28 people should charge 28 × 1,340, not 1,340.
- Each service on a partner request now says **The price is: Per person** (cost and price typed for one person, multiplied by its number of people) or **For the whole service** (one amount: a car, a boat, a guide). New services start as Per person; every service made before stays "For the whole service", so no existing total changes.
- Per person needs a number of people (refused without one; a red note flags any old one missing it). The service list shows "28 people × $1,340" under the line total, and the invoice shows the same under each per-person price. Works with both pricing models: with "fixed percentage", the cost per person × people, plus the percentage.
- One rule for all of it: `quantityOf`, `serviceLines` and `requestTotals` in `corporate-constants.ts` (unit tested), read by the request page, the list, the invoice and Finance. Switching a request from percentage to per-service pricing keeps each per-person service's price for one person. Changes are written to the request's history.
- Database: one column, `corporate_services.price_unit` (default `TOTAL`), added on the next start. Checked on a copy of the previous schema with an existing service.

## Tours on fixed dates (October 2026)
Asked for by the tour operator: a tour that runs on one set date (or a few) should be bookable on those dates only.
- **Staff:** Tours, edit a tour, **Fixed dates (optional)**: add dates with the date picker, remove any with ×, "Remove past dates" clears old ones. No dates = bookable any future day, exactly as before (every existing tour).
- **Website:** on the tour page and in the booking steps, a tour with fixed dates shows its upcoming dates as large buttons instead of the calendar. With a single date it is chosen automatically ("This tour runs on one date"). The button reads "Book this date". If every date has passed, the page says there are no upcoming dates, links to WhatsApp, and booking is switched off.
- **Server:** the booking API refuses any other date for such a tour, whatever the page sends ("This tour runs on set dates only"). Staff "+ New order" is not limited, so the office can still arrange a private date.
- Rules in `src/lib/tour-dates.ts` (unit tested). Database: `tours.fixed_dates` (JSON list, default `[]`), added on the next start.

## Reports: "Booked" counts only orders the customer said yes to (October 2026)
Reported by the owner: "Booked this month" included orders still waiting for the customer's decision. It counted every order that was not cancelled: inquiries, orders still being priced and orders waiting for a decision too.
- **Booked** now means the customer said yes: the order was confirmed, invoiced or paid (any stage after), or the customer booked it on the website. One rule, `isBooked` in `order-rules.ts` (unit tested). Booked this month, Bookings this month, Booked all time, Average booking, Top tours, Revenue by destination and Inquiry → booking all use it.
- **Counted in the month they said yes:** the first time the order reached a booked status (from its history), not the day it was first created. An order created in September and invoiced in October counts in October. Website and Viator orders count from the day they were made.
- **Waiting for decision** is its own figure next to them (how many, and their value), never added to what was booked.
- Finance is unchanged: it was already based on payments actually received.

## Meta Pixel, with cookie consent (October 2026)
Pixel ID `1667158854968793` (`src/lib/meta-pixel.ts`; can be replaced with `NEXT_PUBLIC_META_PIXEL_ID` in Vercel).
- **Consent first.** The privacy policy promised no advertising cookies without consent, and Meta Pixel needs it for EU/UK visitors. A small banner asks on the first visit: Accept or No thanks. Nothing from Meta loads until Accept. The choice is kept in that browser; "Cookie settings" in the footer reopens it, and declining later revokes it. Privacy policy updated (Cookies, Who we share data with; "Updated October 2026").
- **What is sent:** PageView on every public page (also when the site changes page without reloading), plus ViewContent (tour page), AddToCart (Check availability), InitiateCheckout (booking step 2), Purchase (booking made, with the amount in USD), Contact (WhatsApp click) and Lead (contact form, trip builder). Mapping in `metaEventFor`, unit tested.
- **Never on private pages:** staff panel, guide sheets, booking confirmation, tracking, reviews, API. Those links carry a private token that must not be sent to Meta.
- Security headers allow `connect.facebook.net` (script) and `www.facebook.com` (events) only.
- Check in Meta Events Manager (Test events) after deploy: open the site, press Accept, then browse a tour.

## "What we need from you" on the customer's booking page (October 2026)
Asked for by the tour operator: a place to tell the customer what is still needed (passport copies, the remaining balance and its date, anything else), marked important if it is, sent by email in case they miss it, and shown when they open their booking.
- **Order window, Overview:** "What we need from the customer". Quick buttons: **+ Passport copies**, **+ Remaining balance** (date filled in as the set days before travel, 21 by default, from Settings), **+ Note or other**. Each can be **Important**, with an optional date; a preview shows exactly what the customer will read. Tick **Received ✓** when it arrives (or Remove). **Email it to the customer** sends the open list with a button to their booking page; **Send on WhatsApp** opens a ready message. Every change is written to the order's history.
- **Customer's booking page:** a "What we need from you" box right under the booking ID, important items first in red with the word "Important". The balance item shows the live amount still to pay and disappears by itself once it is paid.
- **Fixed on that page:** the payment line said "You chose a 0% deposit ($0)" on orders made by the team; it now says only what is true (paid in full, the deposit to pay, or that we'll send how to pay). Documents show the newest invoice and itinerary; earlier versions are folded under "Earlier versions" instead of listed as if all current.
- Rules and wording in `src/lib/customer-requests.ts` (unit tested). Database: new table `booking_requests`, created on the next start.

## Customer uploads: ask → upload → check → confirm, all in one loop (October 2026)
What we ask for is now uploaded by the customer and lands in the right place once staff confirm it. Rules in `src/lib/customer-uploads.ts` (unit tested); storage and review in `src/lib/uploads.ts`.
- **Customer's booking page:** each request has its own upload. **Passport copies:** one slot per traveler, by name, each showing Received ✓ / We're checking it / Not accepted: <reason> (with Upload again). **Remaining balance:** upload the payment receipt (and optionally the amount paid). **Note:** staff can tick "Customer uploads a file" for anything else (a signed form, a visa). Photo or PDF up to 4 MB; big phone photos are made smaller first. Only the booking's private link can upload; uploads are limited per address and per booking.
- **Stored safely:** files are checked by their real type (not the name), photos are re-saved without hidden location data, and everything is encrypted (AES-256-GCM) like passport scans. A new upload for the same traveler or receipt replaces one still waiting.
- **Staff are told:** an email to the staff alert addresses ("To check: … uploaded passport for …", logged on System status), and the order shows "📎 N uploads from the customer to check" in the Orders list.
- **Order window, What we need from the customer → To check:** View each file (staff only, every view in the audit log), then **Confirm** or **Send back…** with a reason the customer reads.
  - Confirmed **passport** → saved straight into that traveler's **Passport** section (Travelers tab). The encrypted file is moved, not stored twice.
  - Confirmed **receipt** → staff confirm the amount (filled in with what the customer said, never more than is still due) and the **payment is recorded**, so the balance, status, invoice and Finance follow. The receipt is kept as the record.
  - Confirmed **file** → its note is complete.
  - **Sent back** → the file is deleted at once; the customer sees the reason and can upload again.
- **Requests close by themselves:** passports when every traveler has one in the Passport section; the balance when it is fully paid. Every step is in the order's history.
- Database: new table `customer_uploads`, and `booking_requests.needs_upload`, added on the next start. Customer files of past trips are deleted by the nightly job with the same retention setting as passport scans.

## Trustpilot review box (October 2026)
- The Trustpilot "Review us" box (TrustBox Review Collector, business ID `60af949a8b492300019f412b`) shows in the homepage Reviews section, under the Tripadvisor figure. `src/components/TrustpilotBox.tsx` loads Trustpilot's script once and draws the box again when the site changes page; without the script it shows a plain "Review us on Trustpilot" link.
- Settings → Website: **Trustpilot page link** and **Trustpilot business ID** (filled in; change them there, no code needed).
- Post-trip review page: **Review us on Trustpilot** is one of the review buttons, and Trustpilot is a platform customers can tick to unlock their referral code.
- Security headers allow `widget.trustpilot.com` (script, frame). Privacy policy mentions the box.

## AI assistant with Claude (October 2026, branch `ai-agent`)
Customer AI trip planner and staff assistant that can act (with Confirm). Off by default; Haiku 5.5; daily spending limit. Full description, safety rules and how to try it on a preview copy: `docs/07-ai-assistant.md`.
## Partner requests: extra payments and invoice payment details (Oct 2026)
- A payment bigger than what is due is now recorded as received. The extra shows as the partner's credit on the request,
  the board and the invoice ("Credit in your favour"). Payments after full payment also count. The old 1,000,000 cap is
  now 100,000,000 (EGP totals can be large). The "paid in full" email only goes the first time it becomes paid.
- Finance: money beyond a request's total covers no extra cost, so cost and profit stay right.
- Invoice → "Payment details on the invoice": tick which bank accounts / methods show, per request. By default only the
  methods in the request's currency (or with no currency) are ticked. Before, an EGP invoice with no EGP method fell
  back to showing every account (for example the EUR bank).
- "Generate invoice" only shows once the request has services, so an empty invoice can't be sent by mistake.

## Booking page shows only the agreed documents; delete wrong versions (Nov 2026)
- The customer's booking page lists only the newest sent itinerary and the newest sent invoice (newest version made,
  not the last one resent). The "Earlier versions" list is gone.
- Order → Invoice / Itinerary: each sent PDF says whether it is "On the customer's booking page" or an older version.
  New "Delete" button (with a confirm) for a wrong or replaced version. It is kept as VOID for the record: hidden from
  every list, counts and the calendar, its old link stops working, and its number is never reused. The order history
  says who deleted it. If the order was "Invoiced" / "Itinerary sent" and nothing like that is left, the status is
  worked out again.

## Itineraries: different price for children (Nov 2026)
- Price step: "Cost per adult", optional "Cost per child" (blank = same as an adult), one margin. Shows price per adult
  and per child. Infants free.
- For a linked order, Adults and Children can be set right in the Price step; saving updates the order (and its
  traveler list) with the price. Total = adults × adult price + children × child price (itineraryPrice in pricing.ts).
- The order keeps the lines (bookings.price_lines) and the invoice prints them: "Trip: 2 adults × €600",
  "Trip: 2 children × €550". If the order is later repriced or travelers change another way, the invoice falls back
  to one line, so it is never wrong (tripLines).
- The itinerary PDF price line says the same ("2 adults × €600 + 2 children × €550 = €2,300 total").

## WeTravel reviews badge (Dec 2026)
- Home page, Reviews box: WeTravel stars + review count under the Trustpilot box (components/WeTravelReviews.tsx).
- Settings → site: "WeTravel name in the link" (egypt-knight-tours) and "WeTravel user number" (400027). Empty name hides it.
- Security rules (next.config.mjs) allow cdn.wetravel.com (script), www.wetravel.com (the badge frame) and t.wetravel.com
  (WeTravel's view counter).

## SEO round from Search Console (Dec 2026)
- Search Console (3 months): 244 clicks, 6.86K impressions; clicks almost all brand ("egypt knight tours"). Non-brand
  queries with impressions but 0 clicks: Aswan tours / city tour, Aswan to Luxor cruise (incl. 2 nights), Luxor & Aswan,
  5 / 3 days in Cairo, Cairo itinerary, Cairo and Luxor itinerary, private Valley of the Kings tour.
- New landing pages: /egypt-tours/aswan-tours, /egypt-tours/luxor-tours, /egypt-tours/aswan-to-luxor-nile-cruise
  (auto-listed in the footer, home and other landing pages; linked from the Aswan and Luxor destination pages).
- Content v4 (src/db/content-v4.ts): new guides cairo-itinerary and luxor-and-aswan-itinerary (only added if the address
  is free), sharper titles for the 3- and 5-day itineraries (only if the title wasn't edited), related-reading links.
- Technical checks already fine: canonical on every public page, www → egyptknight.com, sitemap, robots, JSON-LD.
  The main gap is authority (links from other sites, Google Business Profile, reviews), not pages.
- Round 2: tours are Product + TouristTrip in structured data (image, brand, price; stars only from real reviews), so
  Google can show the price in results. Guides' Article data has an image and date. Home TravelAgency has the address
  (Settings address, else Aswan), opening hours (when the default 9am-9pm), Trustpilot and Google Maps in sameAs.
  Tour pages and guides link up to their tour category pages (Aswan tours, Luxor tours, cruise...). New setting
  "Google Maps link to our business"; the post-trip review page asks for a Google review first.
