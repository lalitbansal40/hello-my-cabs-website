# Aapke kaam — Search Console fix (12 Dec 2026)

**Kis par bana:** aapka 12 Dec ka Search Console export (data 7 Dec tak) aur aaj ki live jaanch. Poora plan: `PLAN_GSC_FIX_12DEC.md`.
**Seedhi baat:** site mein koi technical rukawat nahi hai. 45 pages index ke liye khule hain, sitemap sahi hai, apex → www redirect sahi hai. Asli dikkat ye hai ki **Google ne 21 Nov ke baad home page ke alawa ek bhi page dobara nahi khola**, aur abhi site par **kuch pages par purane fares dikh rahe hain**. Pehle fares theek honge, phir Google se pages padhwayenge.

---

## §0 Pehle ye 2 cheezein bata dein (5 minute)

1. **30 Nov – 4 Dec wala "Request indexing" kiya tha?** Data mein 21 Nov ke baad kisi page ka crawl nahi dikh raha. Request karne par aam taur par 1–2 din mein crawl ho jaata hai, isliye poochh rahe hain.
2. Search Console → upar search box (URL Inspection) mein ye 2 URL daalein. Har ek ke **"Page indexing"** hisse ka screenshot bhejein (usme "Last crawl", "User-declared canonical", "Google-selected canonical" dikhte hain):
   - `https://www.hellomycabs.com/jaipur-to-delhi-cab`
   - `https://www.hellomycabs.com/`

## §1 Abhi koi "Request indexing" mat karein — pehle fares theek honge

Backend mein 8 Dec ko fares badle the, lekin website abhi bhi 27 Nov wale fares dikha rahi hai. Kuch udaharan:

| Page | Site par abhi | Sahi (backend) |
|---|---|---|
| Jaipur to Delhi | ₹2,800 | **₹3,200** |
| Jaipur ↔ Khatu Shyam Ji | ₹1,099 | **₹2,200** |
| Kota to Delhi | ₹6,150 | **₹5,650** |
| Jaipur city page | "@ ₹1,099" | ₹1,099 wala fare ab hai hi nahi |

Iska matlab: customer Google par ₹1,099 dekhta hai aur booking par ₹2,200 aata hai. Isi haalat mein Google se index karwayenge to galat daam index honge.
**Fix:** website har raat apne aap dobara banegi (naye fares ke saath), aur har subah ek jaanch chalegi jo website ke daam backend se milayegi. Ye kaam `hmc-website-seo` kar raha hai. **Jab main bolun "deploy ho gaya, prices sahi hain", tab §3 shuru karein.**

## §2 Roz raat website dobara banane ke liye — ek baar, 10 minute

1. AWS Console → **Amplify** kholein (jis AWS account mein hellomycabs website ka Amplify app hai) → website ka app → **Hosting → Build settings** → neeche **Incoming webhooks** → **Create webhook** → naam `daily-rebuild`, branch `main` → **Save**. Jo lamba URL milega, use copy karein.
2. GitHub → repo **hello-my-cabs-website** → **Settings → Secrets and variables → Actions → New repository secret** → Name: `AMPLIFY_WEBHOOK_URL`, Value: wahi URL → **Add secret**.
3. Mujhe bata dein "secret daal diya". (Ye URL kisi chat ya WhatsApp mein na bhejein. Isse koi bhi website rebuild karwa sakta hai.)

Ab jab bhi aap fare list badlenge, agli subah tak website par naye daam aa jayenge. Turant chahiye to GitHub → Actions → "rebuild-daily" → **Run workflow**.

## §3 Deploy ke baad — Google se pages padhwana (roz 10 URL)

Search Console → URL Inspection → URL daalein → **Request indexing**. Ek din mein ~10 hi hote hain. "Quota exceeded" aaye to baaki agle din.

**Din 1 (jis din main OK bolun):**
- Pehle 2 button:
  - **Pages → "Crawled – currently not indexed" → "Validate fix" (Start new validation)**. Isse Google in 29 pages ko khud dobara padhega, isliye unke liye roz ka quota kam lagega.
  - **Sitemaps** → `https://www.hellomycabs.com/sitemap.xml` → dobara **Submit**.
- Phir ye 10 request:
  1. `http://hellomycabs.com/` (purana pata. Google ne ise 30 Oct ke baad nahi dekha, isliye 2/3 impressions abhi bhi isi par dikhte hain. Ek baar padhega to redirect samjhega)
  2. https://www.hellomycabs.com/cab-service-in-kota
  3. https://www.hellomycabs.com/jaipur-airport-taxi
  4. https://www.hellomycabs.com/cab-service-in-jaipur
  5. https://www.hellomycabs.com/cab-service-in-delhi
  6. https://www.hellomycabs.com/cab-service-in-khatu-shyam-ji
  7. https://www.hellomycabs.com/jaipur-to-khatu-shyam-ji-cab
  8. https://www.hellomycabs.com/kota-to-delhi-cab
  9. https://www.hellomycabs.com/delhi-to-kota-cab
  10. https://www.hellomycabs.com/jaipur-to-sikar-cab

**Din 2:**
1. https://www.hellomycabs.com/sikar-to-jaipur-cab
2. https://www.hellomycabs.com/khatu-shyam-ji-to-jaipur-cab
3. https://www.hellomycabs.com/cab-service-in-sikar
4. https://www.hellomycabs.com/cab-service-in-agra
5. https://www.hellomycabs.com/cab-service-in-chandigarh
6. https://www.hellomycabs.com/about
7. https://www.hellomycabs.com/contact
8. https://www.hellomycabs.com/guides/how-to-reach-khatu-shyam
9. https://www.hellomycabs.com/guides/jaipur-delhi-by-road
10. https://www.hellomycabs.com/guides

**Din 3:**
1. https://www.hellomycabs.com/jaipur-to-delhi-cab
2. https://www.hellomycabs.com/delhi-to-jaipur-cab
3. https://www.hellomycabs.com/guides/delhi-agra-by-road
4. https://www.hellomycabs.com/guides/delhi-chandigarh-by-road
5. https://www.hellomycabs.com/guides/delhi-haridwar-by-road
6. https://www.hellomycabs.com/guides/jaipur-agra-by-road
7. https://www.hellomycabs.com/guides/jaipur-delhi-airport-by-road
8. https://www.hellomycabs.com/guides/jaipur-sikar-by-road
9. https://www.hellomycabs.com/guides/one-way-or-round-trip
10. https://www.hellomycabs.com/guides/group-travel-which-vehicle

**Din 4:**
1. https://www.hellomycabs.com/kota-to-jaipur-cab
2. https://www.hellomycabs.com/jaipur-to-kota-cab
3. https://www.hellomycabs.com/jaipur-to-delhi-airport-cab
4. https://www.hellomycabs.com/delhi-airport-to-jaipur-cab
5. https://www.hellomycabs.com/routes
6. https://www.hellomycabs.com/delhi-to-agra-cab
7. https://www.hellomycabs.com/delhi-to-chandigarh-cab
8. https://www.hellomycabs.com/jaipur-to-agra-cab
9. https://www.hellomycabs.com/delhi-to-haridwar-cab
10. https://www.hellomycabs.com/jaipur-to-delhi-round-trip-cab

**Din 5:**
1. https://www.hellomycabs.com/fares-explained
2. https://www.hellomycabs.com/dzire-taxi
3. https://www.hellomycabs.com/ertiga-taxi
4. https://www.hellomycabs.com/innova-crysta-taxi
5. https://www.hellomycabs.com/tempo-traveller-12-seater-rental

Har request se pehle "Test live URL" mein **"URL is available to Google"** aana chahiye. Kuch aur aaye to screenshot bhejein.
**Kisi bhi aur page ki request na karein.** Baaki pages (round trip, Innova wale, Jodhpur, Ajmer, Noida…) jaan-boojh kar abhi Google se bahar rakhe gaye hain.

## §4 Kaunse button NAHI dabane

| Search Console mein | Kya karein | Kyun |
|---|---|---|
| **Page with redirect** (`https://hellomycabs.com/`) — Failed | Kuch nahi. Dobara Validate **mat** dabayein | Ye page jaan-boojh kar www par bhejta hai. Ye galti nahi hai, isliye validation hamesha "Failed" dikhayega |
| **Discovered – currently not indexed** — Started | Kuch nahi | Purani validation chal rahi hai. §3 ki requests ka asar yahin dikhega |
| **Not found (404)** `https://api.hellomycabs.com/` | Kuch nahi | Ye app ka server hai, website nahi. 404 sahi hai |
| **Blocked by robots.txt** `http://www.hellomycabs.com/` | Kuch nahi | June ka purana crawl hai. Ab ye page www par redirect hota hai, apne aap theek ho jayega |
| "Crawled – not indexed" mein Jodhpur, Udaipur, Noida, luxury-car jaise pages | Kuch nahi | Ye jaan-boojh kar noindex hain. Google dobara padhega to "Excluded by noindex" mein chale jayenge. Yahi sahi hai |

**Caddy / DNS / server par koi kaam nahi.** Apex → www redirect sahi chal raha hai (ek hi hop).

## §5 Purana domain hellomycab.com — ab jaldi zaroori

27 Nov ko purani site chal rahi thi. **Aaj (12 Dec) hellomycab.com aur www.hellomycab.com dono par "WordPress Error" (500) aa raha hai.** Google uske 124 pages dheere-dheere hata dega. Saath mein 2017 se bane uske links ki taaqat bhi chali jayegi, jab tak redirect na lage.
- **Hostinger** (hPanel) mein login ho sake to wahin se pura redirect lag sakta hai. GoDaddy ka intezaar nahi karna padega. Login milte hi mujhe batayein; kaam taiyaar hai (`scripts/seo/old-domain/`).
- GoDaddy "domain ownership recovery" bhi chalu rakhein (pehle wale §0 jaisa).

## §6 Google Business Profile — galat daam hata dein (deploy ke din)

`GBP_POSTS_DEC2026.md` ke posts aur products mein 27 Nov ke daam hain. Ye badal dein (backend ke aaj ke fares):

| Kahan | Purana | Naya |
|---|---|---|
| Post + Product: Jaipur to Delhi | ₹2,800 se · Dzire 3,100 · Ertiga 3,800 · Crysta 5,600 | **₹3,200 se · Dzire ₹3,600 · Ertiga ₹4,600 · Innova Crysta ₹5,600** |
| Post + Product: Jaipur → Khatu Shyam ji | ₹1,099 se · Dzire 1,249 · Ertiga 1,699 · Crysta 2,499 | **₹2,200 se · Dzire ₹2,400 · Ertiga ₹3,400 · Innova Crysta ₹4,400** |
| Product: Khatu Shyam ji → Jaipur | ₹1,099 se | **₹2,200 se** |
| Post + Product: Kota to Delhi | ₹6,150 se · Dzire 6,850 · Ertiga 8,850 · Crysta 10,850 | **₹5,650 se · Dzire ₹6,350 · Ertiga ₹10,350 · Innova Crysta ₹12,350** |
| Post: Kota to Jaipur | Ertiga 4,250 · Crysta 5,250 | **Ertiga ₹5,250 · Innova Crysta ₹6,250** (Hatchback ₹2,950, Dzire ₹3,250 wahi) |

Baaki posts/products ke daam abhi sahi hain.
**Ek baar dekh lein:** Kota → Delhi mein Dzire ₹6,350 aur Ertiga ₹10,350 hai (₹4,000 ka fark). Aur Kota → Jaipur mein Ertiga ₹5,250 hai, jabki Jaipur → Kota mein ₹4,250. Agar ye galti se hai to fare list mein theek karein. Agar sahi hai to kuch nahi karna.

GBP posts mein Kota page aur Jaipur Airport page ke link zaroor rakhein (`/cab-service-in-kota`, `/jaipur-airport-taxi`). Google ko inke baare mein bahar se pata chalna chahiye.

## §7 Ek chhota faisla (jab time ho)

**Ghoomo Rajasthan** par bhi 118 "A to B cab" pages hain, unhi routes aur unhi fares ke saath. Hamari salah: taxi ke searches Hello My Cab ke hon. Ghoomo ke 16 bade routes (Jaipur–Delhi, Kota–Jaipur…) ke pages par ek link "Book this one-way on Hello My Cab" lag jaye. Text alag hai, isliye abhi Ghoomo ke pages band karne ki zaroorat nahi.
Jawab: **"haan, link lagao"** / **"nahi"**.

## §8 Har somvaar ka export (pehle jaisa)

**21 Dec, 28 Dec, 4 Jan** ko Search Console se:
- Pages: summary + har "not indexed" reason ka drill-down + **"View data about indexed pages"** ka export
- Performance: 7 din aur 28 din

Folder: `docs/seo/evidence/gsc-<taareekh>/`. Main `WEEKLY.md` bharunga.

## §9 Kya umeed rakhein (seedha sach)

- Fares theek hone aur requests ke baad pehla badlav "Last crawled" ki taareekh mein dikhega (21 Dec ke export tak). Index hone mein aur 1–3 hafte lag sakte hain. Nayi site par Google dheere bharosa karta hai. **Koi guarantee nahi.**
- Abhi naye pages nahi bana rahe. Kota, Jaipur Airport, Jaipur, Delhi, Khatu, sabke pages pehle se bane hain. Google ne unhe abhi tak khola hi nahi. Naye pages bana kar unse mukabla karwana nuksaan karega.
- Agla bada step (Wave 2: Jaipur–Jodhpur, Jaipur–Udaipur, Jaipur–Bikaner jaise routes) tab khulega jab 45 mein se kam se kam 36 pages index ho jayenge. Uska faisla **4 Jan** ke export par.
