import { db, schema as s } from "./index";
import { and, eq } from "drizzle-orm";
import type { G } from "./content-v3";

// Content v4 (Dec 2026), from Search Console: the site was shown for "5 days in cairo", "3 days in cairo",
// "cairo itinerary", "luxor and aswan", "cairo and luxor itinerary", "egypt itinerary 5 days"... but got no clicks.
// New guides are only added if that address is free, so nothing a staff member wrote is ever replaced. Title changes
// on older guides are only made if the title is still the one we wrote, so a title edited in the admin is kept.
export const CONTENT_V4 = 4;
const ITIN = "Itineraries";

export const GUIDES_V4: G[] = [
{ slug: "cairo-itinerary", title: "Cairo Itinerary: How to Spend 3, 4 or 5 Days in Cairo", cluster: ITIN, isPillar: false, destinationSlug: "cairo",
  summary: "Day-by-day Cairo itineraries for 3, 4 and 5 days: the Giza pyramids, the Grand Egyptian Museum, Saqqara, Islamic and Coptic Cairo, and an optional day in Alexandria.",
  seoTitle: "Cairo Itinerary: How to Spend 3, 4 or 5 Days in Cairo", seoDescription: "Plan 3, 4 or 5 days in Cairo: Giza pyramids, the Grand Egyptian Museum, Saqqara, Old Cairo and Khan el-Khalili, with a simple day-by-day plan and local tips.",
  keywords: "Cairo itinerary, 5 days in Cairo, 3 days in Cairo, 4 days in Cairo, Cairo itinerary 5 days, what to do in Cairo",
  related: "cairo-travel-guide,egypt-pyramids-guide,egypt-3-day-itinerary,egypt-5-day-itinerary",
  faqs: [
    { q: "How many days do you need in Cairo?", a: "Three days covers the pyramids, the Grand Egyptian Museum and Old Cairo. Four or five days lets you add Saqqara and Dahshur, the Citadel and a day trip to Alexandria without rushing." },
    { q: "Is 5 days in Cairo too long?", a: "No. Cairo and Giza have more than enough for five days, and it gives you time to rest between big sightseeing days. Many travellers use the fifth day for Alexandria." },
    { q: "What should I not miss in Cairo?", a: "The Giza pyramids and Sphinx, the Grand Egyptian Museum, Saqqara's Step Pyramid, Islamic Cairo with Khan el-Khalili, and Coptic Cairo." },
    { q: "Where should I stay in Cairo?", a: "Near Giza for pyramid views and easy access to the Grand Egyptian Museum, or in Zamalek or Downtown to be close to Old Cairo, restaurants and the Nile." },
  ],
  body: `Cairo is big, busy and full of history. With a good plan, three to five days is enough to see the pyramids, the best museums and the old city without feeling rushed. Here is how we plan Cairo for our own guests.

## How many days in Cairo?
| Days | What you can see |
|---|---|
| 3 days | Giza pyramids, the Grand Egyptian Museum, Islamic and Coptic Cairo |
| 4 days | Add Saqqara, Dahshur and Memphis |
| 5 days | Add the Citadel and Al-Azhar Park, or a day trip to Alexandria |

## 3 days in Cairo
**Day 1: Giza pyramids and the Sphinx.** Start early, before the crowds and the heat. See the Great Pyramid, the panoramic viewpoint and the Sphinx. Read our [Egypt pyramids guide](/egypt-travel-guide/egypt-pyramids-guide) before you go.

**Day 2: The Grand Egyptian Museum.** Give it most of the day: Tutankhamun's treasures, the Grand Staircase and the royal statues. It sits close to the pyramids, so it pairs well with a Giza hotel.

**Day 3: Old Cairo.** Coptic Cairo and the Hanging Church in the morning, then Islamic Cairo: Al-Muizz Street, the mosques and Khan el-Khalili bazaar in the evening, when it is at its liveliest.

## 4 days in Cairo
Follow the 3-day plan, then add:

**Day 4: Saqqara, Dahshur and Memphis.** See the Step Pyramid of Djoser, the Bent and Red Pyramids at Dahshur, and the giant statue of Ramses II at Memphis. These sites are quieter than Giza and many travellers love them most.

## 5 days in Cairo
Follow the 4-day plan, then choose one:

**Day 5, option 1: The Citadel and Al-Azhar Park.** Visit the Mosque of Muhammad Ali at the Citadel for views over the city, then watch the sunset from Al-Azhar Park.

**Day 5, option 2: Alexandria.** A long day trip to the Mediterranean: the Library of Alexandria, the Citadel of Qaitbay and fresh seafood by the sea. Read more about [Alexandria](/destinations/alexandria).

## Where to stay for each plan
- **Giza:** best for days 1 and 2. You wake up near the pyramids and the Grand Egyptian Museum, and many hotels have pyramid views.
- **Zamalek or Downtown:** best for Old Cairo, the Citadel and evenings out. Restaurants, cafés and the Nile are close by.
- **Splitting your stay** works well for 4 or 5 days: two nights in Giza, then the rest in Zamalek or Downtown.

## Cairo with children, or in summer
With children, keep each day to one big site and add a pool break in the afternoon. The pyramids, a camel or horse ride at the panoramic viewpoint, and the museum's mummies are usually the favourites. In summer, start at 7 or 8 in the morning, rest indoors from midday, and save the bazaar and Al-Azhar Park for the evening when it is cooler. A private car with air conditioning makes a real difference in the hot months.

## Tips for Cairo
- **Start early.** Big sites are calmer and cooler in the morning.
- **Plan around traffic.** Group nearby sights on the same day, as in the plan above.
- **Use a guide for the big sites.** A good Egyptologist makes the pyramids and museums come alive, and saves you time with tickets and queues.
- **Dress respectfully** for mosques and churches. See [what to wear in Egypt](/egypt-travel-guide/egypt-dress-code-and-etiquette).

## After Cairo
Most travellers continue south to Luxor and Aswan. See our [5 days in Egypt itinerary](/egypt-travel-guide/egypt-5-day-itinerary) for Cairo and Luxor, or the [7 days in Egypt itinerary](/egypt-travel-guide/egypt-7-day-itinerary) for Cairo, Luxor and Aswan.

## Book Cairo with a local team
Browse our [Cairo day tours](/egypt-tours/day-tours-egypt) and [private tours](/egypt-tours/private-tours-egypt), add a [Cairo airport transfer](/egypt-tours/cairo-airport-transfers), or [plan your trip](/plan-my-trip) and we will build your Cairo days for you.` },

{ slug: "luxor-and-aswan-itinerary", title: "Luxor and Aswan Itinerary: How to See Both in 3 to 5 Days", cluster: ITIN, isPillar: false, destinationSlug: "luxor",
  summary: "How to combine Luxor and Aswan: by road, train or Nile cruise, with day-by-day plans for 3, 4 and 5 days, from a team based in Aswan.",
  seoTitle: "Luxor and Aswan Itinerary: See Both in 3 to 5 Days", seoDescription: "How to combine Luxor and Aswan in 3 to 5 days: by road, train or Nile cruise, with a day-by-day plan, the stops on the way and tips from a local Aswan team.",
  keywords: "Luxor and Aswan, Luxor and Aswan itinerary, Luxor to Aswan, Aswan to Luxor, Luxor and Aswan tour, Luxor Aswan trip",
  related: "luxor-travel-guide,aswan-travel-guide,nile-cruise-guide-luxor-aswan,egypt-7-day-itinerary",
  faqs: [
    { q: "How far is Luxor from Aswan?", a: "About 220 km. By road it takes around three to four hours, by train about three hours, and by Nile cruise three or four nights." },
    { q: "How many days do you need for Luxor and Aswan?", a: "Three days is the minimum: two in Luxor and one in Aswan. Four or five days lets you add Abu Simbel and a slower pace, or a Nile cruise." },
    { q: "Should I take a Nile cruise or go by road between Luxor and Aswan?", a: "A cruise is the most relaxing way and includes the temples on the way. The road is faster and more flexible, and you can still stop at Edfu and Kom Ombo." },
    { q: "Which is better, Luxor or Aswan?", a: "Luxor has more monuments; Aswan is calmer and more beautiful by the river. Most travellers see both." },
  ],
  body: `Luxor and Aswan are the heart of a trip to Upper Egypt. Luxor has the Valley of the Kings and the great temples of Karnak; Aswan has Philae, the Nubian villages and the road to Abu Simbel. We are based in Aswan and plan this route every week. Here is how to do it well.

## How to travel between Luxor and Aswan
| Way | Time | Good for |
|---|---|---|
| Nile cruise | 3 nights (Aswan to Luxor) or 4 nights (Luxor to Aswan) | The classic experience, meals and visits included |
| Private car | About 3 to 4 hours | Flexible; stop at Edfu and Kom Ombo on the way |
| Train | About 3 hours | A simple, low-cost option |

The road follows the Nile, and the two best stops are the Temple of Horus at **Edfu** and the riverside Temple of **Kom Ombo**. A private car lets you see both in one day. Read our [Nile cruise guide](/egypt-travel-guide/nile-cruise-guide-luxor-aswan) if you are deciding between a cruise and the road.

## 3 days: Luxor and Aswan
**Day 1: Luxor West Bank.** The Valley of the Kings, the Temple of Hatshepsut and the Colossi of Memnon. Start early; it gets hot.

**Day 2: Luxor East Bank, then the road to Aswan.** Karnak Temple in the morning, then drive south with stops at Edfu and Kom Ombo. Arrive in Aswan for the evening.

**Day 3: Aswan.** Philae Temple, the High Dam and the Unfinished Obelisk, then a felucca ride at sunset.

## 4 days: add Abu Simbel
Follow the 3-day plan, then:

**Day 4: Abu Simbel.** An early start for the great temples of Ramses II and Nefertari, about three hours by road each way. Rest in the afternoon.

## 5 days: slower, with a Nubian village
Follow the 4-day plan and add a relaxed day in Aswan: a Nubian village visit, the Aswan Botanical Garden, and time by the river. Or swap the road for a [Nile cruise from Aswan to Luxor](/egypt-tours/aswan-to-luxor-nile-cruise) and let the boat do the travelling.

## Luxor first or Aswan first?
Both work. Go by your flights: many travellers fly into Luxor and out of Aswan, or the other way round. If you take a cruise, Aswan to Luxor is usually one night shorter.

## Best time to go
October to April. Summer in Upper Egypt is very hot, so start early and rest at midday. See the [best time to visit Egypt](/egypt-travel-guide/best-time-to-visit-egypt).

## Plan it with us
See our [Luxor tours](/egypt-tours/luxor-tours) and [Aswan tours](/egypt-tours/aswan-tours), read the [Luxor travel guide](/egypt-travel-guide/luxor-travel-guide) and [Aswan travel guide](/egypt-travel-guide/aswan-travel-guide), or [plan your trip](/plan-my-trip) and we will put it together for you.` },
];

// Sharper titles for older guides, matched to what people search. Only applied while the title is still ours.
const TITLE_UPDATES: { slug: string; from: string; seoTitle: string; related?: string }[] = [
  { slug: "egypt-5-day-itinerary", from: "5 Days in Egypt: Cairo & Luxor Itinerary", seoTitle: "5 Days in Egypt Itinerary: Cairo and Luxor in 5 Days" },
  { slug: "egypt-3-day-itinerary", from: "Egypt 3-Day Itinerary: Cairo, Giza Pyramids & Old Cairo", seoTitle: "3 Days in Cairo: Egypt 3-Day Itinerary with the Pyramids" },
];
// The new guides join the reading lists of the guides around them (added, never replacing what is there).
const RELATED_ADD: Record<string, string> = {
  "egypt-3-day-itinerary": "cairo-itinerary", "cairo-travel-guide": "cairo-itinerary", "egypt-5-day-itinerary": "cairo-itinerary",
  "luxor-travel-guide": "luxor-and-aswan-itinerary", "aswan-travel-guide": "luxor-and-aswan-itinerary", "nile-cruise-guide-luxor-aswan": "luxor-and-aswan-itinerary", "egypt-7-day-itinerary": "luxor-and-aswan-itinerary",
};

export async function applyContentV4() {
  const [flag] = await db.select().from(s.settings).where(eq(s.settings.key, "content.version")); if (flag && Number(flag.value) >= CONTENT_V4) return;
  for (const g of GUIDES_V4) {
    const ex = await db.select({ id: s.guides.id }).from(s.guides).where(eq(s.guides.slug, g.slug));
    if (ex.length) continue; // that address is already used: keep whatever is there
    const { faqs, ...rest } = g;
    await db.insert(s.guides).values({ ...rest, faqs: JSON.stringify(faqs), status: "PUBLISHED", updatedAt: new Date() });
  }
  for (const u of TITLE_UPDATES) await db.update(s.guides).set({ seoTitle: u.seoTitle }).where(and(eq(s.guides.slug, u.slug), eq(s.guides.seoTitle, u.from)));
  for (const [slug, add] of Object.entries(RELATED_ADD)) {
    const [row] = await db.select({ related: s.guides.related }).from(s.guides).where(eq(s.guides.slug, slug)); if (!row) continue;
    const list = (row.related ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    if (!list.includes(add)) await db.update(s.guides).set({ related: [add, ...list].slice(0, 6).join(",") }).where(eq(s.guides.slug, slug));
  }
  if (flag) await db.update(s.settings).set({ value: String(CONTENT_V4) }).where(eq(s.settings.key, "content.version")); else await db.insert(s.settings).values({ key: "content.version", value: String(CONTENT_V4) });
}
