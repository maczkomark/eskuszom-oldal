// Közös részek a /tippek/ oldalakhoz.
//
// A cikkeket a vezérlőpult tárolja (oda küldi a Soro), és ez a réteg
// szerveroldalon HTML-lé alakítja őket. Azért így, és nem böngészőből
// betöltve: a keresők és főleg az MI-robotok nem futtatnak JavaScriptet,
// tehát amit szkript rajzol ki, azt nem látják.

export const ALAP = "https://adminsite.mmdigital.hu";

/* ═══════════════════════════════════════════════════════ árak ═══ */

/**
 * Az árak és a futó akció a vezérlőpultból (Esküvő → Árak és akciók).
 *
 * Ha a vezérlőpult épp nem elérhető, a beégetett alapárral megyünk tovább:
 * egy üres ár rosszabb, mint egy pár perce elavult ár. Esküvőszervezői ár
 * szándékosan nincs: a cégek egyedi ajánlatot kérnek.
 */
export const ALAPARAK = {
  par: { alap: 49990, fizetendo: 49990, akcio: null },
  // Egy csomag, háromféle fizetés (2026-12-21): egyben (teljes), havi, 3 havi.
  // A kezdo csak a régi, nyitva maradt lapok miatt marad itt.
  kezdo: 29990,
  teljes: 59990,
  havi: 8990,
  harom: 19990,
  valtas: 30000,
  emlek: 6990,
  surgos: { nap: 21, felar: 10000 },
  kedvezmeny: 5000,
};

/*
 * Kártyás fizetés (2026-12-07 óta): nincs többé nyilvános fizetési link.
 * A megrendelő a vezérlőpultot hívja (/api/eskuvo/fizetes), az indítja a
 * Stripe-fizetést a kiválasztott csomag MAI árával — így a kártyás ár mindig
 * ugyanaz, mint ami itt ki van írva, és a Stripe-ban nem kell árat átírni.
 *
 * Kedvezménykódot továbbra sem teszünk rá senkire, és nem írjuk ki a weben:
 * aki kapott, az egyben fizetés Stripe-oldalán maga írja be.
 */

export async function arakLekeres() {
  try {
    const v = await fetch(`${ALAP}/api/eskuvo/arak`, {
      headers: { Accept: "application/json" },
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    if (!v.ok) return ALAPARAK;
    const j = await v.json();
    if (!j?.ok || !j.par) return ALAPARAK;
    // Ha a vezérlőpult még nem küldi a két csomagot, a beégetett ár megy
    return {
      ...j,
      kezdo: Number(j.kezdo) > 0 ? Number(j.kezdo) : ALAPARAK.kezdo,
      teljes: Number(j.teljes) > 0 ? Number(j.teljes) : ALAPARAK.teljes,
      valtas: Number(j.valtas) > 0 ? Number(j.valtas) : ALAPARAK.valtas,
      havi: Number(j.havi) > 0 ? Number(j.havi) : ALAPARAK.havi,
      harom: Number(j.harom) > 0 ? Number(j.harom) : ALAPARAK.harom,
    };
  } catch {
    return ALAPARAK;
  }
}

/** 49990 → „49 990" */
export function ft(n) {
  return Number(n ?? 0).toLocaleString("hu-HU");
}

/* ═══════════════════════════════════ egy csomag, háromféle fizetés ═══ */

/*
 * 2026-12-21 óta EGY csomag van (a Kezdő megszűnt), háromféle fizetéssel:
 * egyben, 3 havi előfizetés (utána az oldal az övék) és havi előfizetés
 * (amíg kell). A kártyákat EGY helyen rajzoljuk (csomagKartyak), a főoldal és
 * az /ar/ is ezt használja. A főoldalon a statikus HTML-ben a
 * <!--CSOMAGOK--> … <!--/CSOMAGOK--> közötti rész csak tartalék: a function
 * lecseréli a friss árakkal rajzolt kártyákra.
 *
 * A 3 havi NEM részletfizetés, és sehol nem is nevezzük így (2026-11-20 óta
 * a kamatmentes részletfizetés is fogyasztói hitel): előfizetés, ami a 3.
 * hónap után magától leáll.
 *
 * Akciót, kedvezménykódot, partnerárat itt SOHA nem írunk ki.
 */

const PIPA = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>`;

/** Mi van benne — mindhárom fizetésnél ugyanez. */
export const TARTALOM_TETELEK = [
  ["Esküvői weboldal saját címen", "hat elrendezés közül választhattok, visszaszámlálóval"],
  ["Vendéglista, korlátlan létszámmal", "egy helyen, kereshetően"],
  ["Visszajelzés és menüválasztás", "a vendég maga tölti ki, az ételérzékenységgel együtt"],
  ["Személyes QR-kód minden vendégnek", "mindenki a saját oldalát nyitja meg, és látja, hova ül"],
  ["Ültetésrend és teremterv", "asztalok a teremrajzon, a vendégek helye egy húzással"],
  ["Program és forgatókönyv", "a nap menetrendje, amit a vendégek és a szolgáltatók is látnak"],
  ["Nyomdakész meghívók, kártyák és táblák", "személyes QR-os meghívó, ültetőkártya, asztalszám, tabló"],
  ["Szolgáltatói hozzáférés", "a fotós és a vendéglátós azt látja, ami rá tartozik"],
  ["Költségvetés és teendőlista", "ugyanott, ahol minden más; a teendők a dátumotokhoz igazodnak"],
  ["E-mailes meghívó és emlékeztető", "a ti nevetekben megy ki a vendégeknek"],
  ["Közös fotógaléria", "a vendégek töltik fel a képeiket"],
  ["Jelszavas oldal, angol és német nyelv", "ha nem akarjátok, hogy bárki megnyissa; a külföldi vendégeknek a saját nyelvükön"],
  ["MI-szervező és heti összefoglaló", "kérdezhettek tőle, és hetente levélben kapjátok, mi jön"],
  ["A nagy napra", "érkeztetés, konyhai lista, kvíz, ajándéklista, kivetítő"],
];
/** A régi nevek (2026-12-07) — ha egy régi lap még hivatkozna rájuk. */
export const KEZDO_TETELEK = TARTALOM_TETELEK.slice(0, 3);
export const TELJES_TETELEK = TARTALOM_TETELEK;

/** Egy tétel: a részletes változatban (az /ar/ oldalon) a magyarázattal. */
function tetel([mi, hogyan], reszletes) {
  return reszletes
    ? `<li>${PIPA}<span><strong>${ki(mi)}</strong><span class="ar-tetel-mit">${ki(hogyan)}</span></span></li>`
    : `<li>${PIPA}<span>${ki(mi)}</span></li>`;
}

/**
 * A három fizetés kártyája, alatta egyszer, hogy mi van benne. Az egyben
 * fizetés a kiemelt: az a legkedvezőbb, és a hirdetés is ezt az árat mondja.
 *
 * @param a       az árak (arakLekeres)
 * @param o.reszletes  a tételek magyarázattal (az /ar/ oldalon)
 */
export function csomagKartyak(a, { reszletes = false } = {}) {
  const teljes = Number(a?.teljes) > 0 ? Number(a.teljes) : ALAPARAK.teljes;
  const havi = Number(a?.havi) > 0 ? Number(a.havi) : ALAPARAK.havi;
  const harom = Number(a?.harom) > 0 ? Number(a.harom) : ALAPARAK.harom;
  const emlek = Number(a?.emlek) > 0 ? Number(a.emlek) : ALAPARAK.emlek;
  const lista = TARTALOM_TETELEK.map((x) => tetel(x, reszletes)).join("\n          ");

  return `<div class="csomagok uszo">
      <article class="csomag csomag-kiemelt" aria-labelledby="fizetes-egyben">
        <p class="csomag-jel">Így a legkedvezőbb</p>
        <h3 class="csomag-nev" id="fizetes-egyben">Egyben</h3>
        <div class="csomag-ar"><span data-ar="teljes">${ft(teljes)}</span> <small>Ft</small></div>
        <p class="csomag-egyszer">egyszeri díj</p>
        <p class="csomag-kinek">Egyszer fizetitek, és az oldal az esküvő után még 90 napig a tiétek.</p>
        <a href="/megrendeles/?csomag=teljes" class="gomb gomb-fo csomag-gomb">Egyben kérem</a>
      </article>

      <article class="csomag" aria-labelledby="fizetes-harom">
        <p class="csomag-jel csomag-jel-ures" aria-hidden="true">&nbsp;</p>
        <h3 class="csomag-nev" id="fizetes-harom">3 havi előfizetés</h3>
        <div class="csomag-ar"><span data-ar="harom">${ft(harom)}</span> <small>Ft/hó</small></div>
        <p class="csomag-egyszer">három hónapig</p>
        <p class="csomag-kinek">Három hónapig fizettek, utána semmit, és az oldal az esküvő után még 90 napig megmarad.</p>
        <a href="/megrendeles/?csomag=harom" class="gomb gomb-halk csomag-gomb">Ezt kérem</a>
      </article>

      <article class="csomag" aria-labelledby="fizetes-havi">
        <p class="csomag-jel csomag-jel-ures" aria-hidden="true">&nbsp;</p>
        <h3 class="csomag-nev" id="fizetes-havi">Havi előfizetés</h3>
        <div class="csomag-ar"><span data-ar="havi">${ft(havi)}</span> <small>Ft/hó</small></div>
        <p class="csomag-egyszer">amíg kell</p>
        <p class="csomag-kinek">Bármikor lemondhatjátok; a kifizetett hónap végéig minden működik.</p>
        <a href="/megrendeles/?csomag=havi" class="gomb gomb-halk csomag-gomb">Ezt kérem</a>
      </article>
    </div>

    <div class="csomag-tartalom uszo">
      <h3 class="csomag-tartalom-cim">Mindhárom ugyanaz az oldal, ugyanezzel</h3>
      <ul class="ar-lista csomag-lista${reszletes ? " reszletes" : ""}">
          ${lista}
      </ul>
    </div>
    <p class="csomag-kozos uszo">
      Saját cím (pl. <em>zsofiesmarci.eskuszom.hu</em>), korlátlan vendégszám, és
      beállítjuk veletek az oldalt. Egyben fizetve (és a 3 havi után) az oldal az
      esküvő után még 90 napig a tiétek, utána <span class="egyben">évi <span data-ar="emlek">${ft(emlek)}</span> Ft-ért</span>
      megtarthatjátok; havi előfizetésnél addig él, amíg előfizettek.
    </p>`;
}

export const CSOMAG_STILUS = `
  .csomagok { display: grid; gap: 1.1rem; grid-template-columns: repeat(3, minmax(0, 1fr));
    max-width: 1040px; margin: 0 auto; align-items: stretch; }
  .csomag { background: var(--feher); border: 1px solid var(--vonal); border-radius: 22px;
    padding: clamp(1.4rem, 3vw, 2rem); display: flex; flex-direction: column;
    position: relative; }
  .csomag-kiemelt { border-color: var(--mauve); box-shadow: var(--arnyek-nagy); overflow: hidden; }
  .csomag-kiemelt::before { content: ""; position: absolute; top: 0; left: 0; right: 0;
    height: 4px; background: linear-gradient(90deg, var(--mauve-vilagos), var(--mauve), var(--arany)); }
  .csomag-jel { font-size: .8rem; color: var(--mauve); margin: 0 0 .5rem; }
  .csomag-nev { font-family: var(--serif); font-weight: 400; font-size: clamp(1.45rem, 2.4vw, 1.8rem);
    line-height: 1.15; margin: 0; }
  .csomag-ar { font-family: var(--serif); font-size: clamp(2.3rem, 4.6vw, 3rem); line-height: 1;
    margin: 1rem 0 .2rem; color: var(--tinta); white-space: nowrap; }
  .csomag-ar small { font-family: var(--sans); font-size: .95rem; color: var(--tinta-halvany); }
  .csomag-egyszer { font-size: .82rem; color: var(--tinta-halvany); margin: 0 0 1rem; }
  .csomag-kinek { color: var(--tinta-lagy); font-size: .92rem; line-height: 1.55; margin: 0 0 1.4rem; }
  .csomag-gomb { margin-top: auto; justify-content: center; }
  .csomag-tartalom { max-width: 1040px; margin: 1.6rem auto 0; background: var(--feher);
    border: 1px solid var(--vonal); border-radius: 22px; padding: clamp(1.4rem, 3vw, 2rem); }
  .csomag-tartalom-cim { font-family: var(--serif); font-weight: 400; font-size: 1.35rem; margin: 0 0 1rem; }
  .csomag-tartalom .csomag-lista { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem 1.4rem; margin: 0; }
  .csomag-kozos { max-width: 680px; margin: 1rem auto 0; text-align: center;
    color: var(--tinta-halvany); font-size: .86rem; line-height: 1.7; }
  .egyben { white-space: nowrap; }
  @media (max-width: 900px) {
    .csomagok { grid-template-columns: 1fr; max-width: 520px; }
    .csomag-jel-ures { display: none; }
    .csomag-tartalom .csomag-lista { grid-template-columns: 1fr; }
  }
`;

/* A statikus lapokon (főoldal, kérdések) a beírt ár csak alapérték. A
   jelölt helyeket (data-ar="teljes" stb.) és ezeket a mondatokat cseréljük az
   aktuálisra — ha a szöveg átfogalmazódik, itt is igazítani kell, különben a
   régi szám marad kint. */
// Ezres tagolás: szóköz, nem törő szóköz vagy keskeny nem törő szóköz — a
// hu-HU formázás ezeket adja. A négyjegyű számot (6990) nem tagolja, ezért
// az első csoport bármilyen hosszú lehet.
const SZAM = String.raw`\d+(?:[ \u00a0\u202f]\d{3})*`;
const MINTAK = {
  csomagok: /<!--CSOMAGOK-->[\s\S]*?<!--\/CSOMAGOK-->/,
  dataAr: new RegExp(String.raw`(data-ar="(kezdo|teljes|valtas|emlek|havi|harom)">)${SZAM}`, "g"),
  emlekEv: new RegExp(String.raw`${SZAM} Ft/év`, "g"),
  emlekEvi: new RegExp(String.raw`évi ${SZAM} Ft-ért`, "g"),
  tol: new RegExp(String.raw`${SZAM} Ft-tól`, "g"),
  jsonTeljes: /("name": "Egyben fizetve",\s*"price": ")\d+/g,
  jsonHavi: /("name": "Havi előfizetés \(havonta\)",\s*"price": ")\d+/g,
  jsonHarom: /("name": "3 havi előfizetés \(havonta, háromszor\)",\s*"price": ")\d+/g,
  jsonAlso: /("lowPrice": ")\d+/g,
  jsonFelso: /("highPrice": ")\d+/g,
};

/** A statikus HTML-be az aktuális árak. */
export function arakBeillesztese(html, a) {
  const ar = {
    kezdo: Number(a?.kezdo) > 0 ? Number(a.kezdo) : ALAPARAK.kezdo,
    teljes: Number(a?.teljes) > 0 ? Number(a.teljes) : ALAPARAK.teljes,
    valtas: Number(a?.valtas) > 0 ? Number(a.valtas) : ALAPARAK.valtas,
    emlek: Number(a?.emlek) > 0 ? Number(a.emlek) : ALAPARAK.emlek,
    havi: Number(a?.havi) > 0 ? Number(a.havi) : ALAPARAK.havi,
    harom: Number(a?.harom) > 0 ? Number(a.harom) : ALAPARAK.harom,
  };
  return html
    .replace(MINTAK.csomagok, () => `<!--CSOMAGOK-->\n    ${csomagKartyak(ar)}\n    <!--/CSOMAGOK-->`)
    .replace(MINTAK.dataAr, (_, eleje, mi) => `${eleje}${ft(ar[mi])}`)
    .replace(MINTAK.emlekEv, `${ft(ar.emlek)} Ft/év`)
    .replace(MINTAK.emlekEvi, `évi ${ft(ar.emlek)} Ft-ért`)
    // „… Ft-tól” csak a havi előfizetésnél áll a szövegben (pl. „havi 8 990 Ft-tól”)
    .replace(MINTAK.tol, `${ft(ar.havi)} Ft-tól`)
    .replace(MINTAK.jsonTeljes, `$1${ar.teljes}`)
    .replace(MINTAK.jsonHavi, `$1${ar.havi}`)
    .replace(MINTAK.jsonHarom, `$1${ar.harom}`)
    .replace(MINTAK.jsonAlso, `$1${ar.havi}`)
    .replace(MINTAK.jsonFelso, `$1${ar.teljes}`);
}

/**
 * Statikus lap kiszolgálása az aktuális árakkal.
 *
 * A feltételes fejléceket levesszük, különben a tárhely 304-et adna a
 * statikus fájl ETag-je alapján, és a böngésző a régi árat mutatná.
 * Bármi hiba esetén a statikus lap megy ki változatlanul.
 */
export async function statikusArakkal(context) {
  const { request } = context;
  if (request.method !== "GET") return context.next();

  const fejlec = new Headers(request.headers);
  fejlec.delete("If-None-Match");
  fejlec.delete("If-Modified-Since");
  const valasz = await context.next(new Request(request, { headers: fejlec }));

  const tipus = valasz.headers.get("Content-Type") ?? "";
  if (valasz.status !== 200 || !tipus.includes("text/html")) return valasz;

  try {
    const [html, a] = await Promise.all([valasz.clone().text(), arakLekeres()]);
    const kimeno = new Headers(valasz.headers);
    kimeno.set("Cache-Control", "public, max-age=300");
    kimeno.delete("ETag");
    kimeno.delete("Content-Length");
    return new Response(arakBeillesztese(html, a), { status: 200, headers: kimeno });
  } catch {
    return valasz;
  }
}

/** Szöveg HTML-be — a cikkek címe kívülről jön, nem bízunk benne. */
export function ki(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** 2026-09-10 → 2026. szeptember 10. */
const HONAP = ["január", "február", "március", "április", "május", "június",
               "július", "augusztus", "szeptember", "október", "november", "december"];
export function datum(iso) {
  const d = String(iso ?? "").slice(0, 10).split("-");
  if (d.length !== 3) return "";
  return `${d[0]}. ${HONAP[Number(d[1]) - 1] ?? ""} ${Number(d[2])}.`;
}

/** A cikkek betűtípusa és elrendezése — a hirdető oldal stílusára épül. */
const STILUS = `
  /* A szakasznak már van felső margója, ide nem kell még egy adag */
  .cikk-fej { padding: 0 0 40px; text-align: center; }
  .cikk-fej .folcim { margin-bottom: 14px; }
  .cikk-fej h1 { font-family: var(--serif); font-weight: 400;
                 font-size: clamp(30px, 5vw, 50px); line-height: 1.15;
                 max-width: 20ch; margin: 0 auto 16px; }
  .cikk-fej .vezeto { max-width: 58ch; margin: 0 auto; }
  .cikk-datum { color: var(--tinta-halvany); font-size: .82rem; margin-top: 18px; }

  .cikk-torzs { max-width: 68ch; margin: 0 auto; padding-bottom: 90px; }
  .cikk-torzs > * + * { margin-top: 1.15rem; }
  .cikk-torzs h2 { font-family: var(--serif); font-weight: 400;
                   font-size: clamp(23px, 3.2vw, 31px); margin-top: 2.6rem; }
  .cikk-torzs h3 { font-family: var(--serif); font-weight: 400;
                   font-size: clamp(19px, 2.6vw, 24px); margin-top: 2rem; }
  .cikk-torzs h4 { font-weight: 600; font-size: 1rem; margin-top: 1.7rem; }
  .cikk-torzs p, .cikk-torzs li { line-height: 1.75; color: var(--tinta-lagy); }
  .cikk-torzs ul, .cikk-torzs ol { padding-left: 1.3rem; }
  .cikk-torzs li + li { margin-top: .45rem; }
  .cikk-torzs a { color: var(--mauve); text-decoration: underline;
                  text-underline-offset: 3px; }
  .cikk-torzs img { border-radius: 14px; display: block; }
  .cikk-torzs blockquote { border-left: 2px solid var(--mauve-vilagos);
                           padding-left: 1.1rem; font-style: italic; }
  .cikk-torzs table { width: 100%; border-collapse: collapse; font-size: .92rem; }
  .cikk-torzs th, .cikk-torzs td { border: 1px solid var(--vonal);
                                   padding: .55rem .7rem; text-align: left; }
  .cikk-torzs pre { background: var(--papir-melyebb); padding: 1rem; border-radius: 12px;
                    overflow-x: auto; font-size: .85rem; }

  .cikk-lab { border-top: 1px solid var(--vonal); margin-top: 3rem; padding-top: 2rem;
              text-align: center; }

  .tippek-racs { display: grid; gap: 1.1rem; padding-bottom: 90px;
                 grid-template-columns: repeat(auto-fit, minmax(260px, 340px));
                 justify-content: center; }
  .tipp { display: block; background: var(--feher); border: 1px solid var(--vonal);
          border-radius: 16px; overflow: hidden; color: inherit; text-decoration: none;
          transition: transform .28s ease, box-shadow .28s ease; }
  .tipp:hover { transform: translateY(-3px); box-shadow: 0 14px 34px rgba(0,0,0,.07); }
  .tipp img { width: 100%; height: 168px; object-fit: cover; display: block; }
  .tipp .belso { padding: 1.3rem; }
  .tipp h2 { font-family: var(--serif); font-weight: 400; font-size: 1.22rem;
             line-height: 1.3; margin-bottom: .5rem; }
  .tipp p { color: var(--tinta-lagy); font-size: .88rem; line-height: 1.6; }
  .tipp .mikor { color: var(--tinta-halvany); font-size: .76rem; margin-top: .8rem; }
`;

/** A megosztási kép — minden lapon ez, hacsak egy cikknek nincs sajátja. */
export const OG_KEP = "https://eskuszom.hu/og-kep.png";

/**
 * Megosztási címkék (Facebook, Messenger, Viber, X).
 *
 * Minden lapon ugyanabból a függvényből jönnek, hogy egy képcsere ne
 * maradjon le egyik oldalról sem. A méretet csak a saját képünkhöz írjuk
 * ki: egy cikk képének nem tudjuk a méretét, és a rossz méret rosszabb,
 * mint a hiányzó.
 */
function megosztas({ tipus = "website", cim, leiras, kep, url }) {
  const sajat = !kep || kep === OG_KEP;
  const k = kep || OG_KEP;
  return `<meta property="og:type" content="${ki(tipus)}">
<meta property="og:site_name" content="Esküszöm">
<meta property="og:locale" content="hu_HU">
<meta property="og:url" content="${ki(url)}">
<meta property="og:title" content="${ki(cim)}">
${leiras ? `<meta property="og:description" content="${ki(leiras)}">\n` : ""}<meta property="og:image" content="${ki(k)}">
${sajat ? `<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Esküszöm — esküvői weboldal pároknak: vendéglista, QR-kódos meghívó, ültetésrend">
` : ""}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${ki(cim)}">
${leiras ? `<meta name="twitter:description" content="${ki(leiras)}">\n` : ""}<meta name="twitter:image" content="${ki(k)}">`;
}

/**
 * A teljes oldal köré ugyanaz a keret, mint a hirdető oldalon: azonos
 * fejléc, betűk és lábléc, hogy ne érződjön külön világnak.
 *
 * Az `og` a megosztási címkéket írja felül (pl. egy cikk saját címe és
 * képe); ha nincs megadva, a lap címe és leírása megy ki.
 */
export function oldal({ cim, leiras, fejlecek, tartalom, url, robots, og }) {
  return `<!doctype html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${ki(cim)}</title>
<meta name="description" content="${ki(leiras)}">
<meta name="theme-color" content="#8c6b74">
<link rel="canonical" href="${ki(url)}">
<!-- A megrendelés és a hibaoldalak felülírják: két robots-címke egy lapon
     zavaros, ezért itt csak egy van, és az oldal mondja meg, mi legyen. -->
<meta name="robots" content="${ki(robots || "index, follow, max-snippet:-1, max-image-preview:large")}">
${megosztas({ cim, leiras, url, ...(og ?? {}) })}
<link rel="stylesheet" href="/betuk/betuk.css">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/stilus.css?v=20261013">
<script defer src="/pixel.js?v=20261013"></script>
<style>${STILUS}</style>
${fejlecek ?? ""}
</head>
<body>

<header class="fejlec" id="fejlec">
  <div class="hatar fejlec-sor">
    <a href="/" class="logo">Esk<em>ü</em>szöm</a>
    <nav class="menu" id="menu">
      <a href="/mit-tud/">Mit tud</a>
      <a href="/a-vendegeknek/">A vendégeknek</a>
      <a href="/hogyan-megy/">Hogyan megy</a>
      <a href="/tippek/">Tippek</a>
      <a href="/ar/">Ár</a>
      <a href="/kerdesek/">Kérdések</a>
    </nav>
    <a href="/#kapcsolat" class="gomb gomb-fo">Kérek egy bemutatót</a>
    <button class="menu-gomb" id="menu-gomb" aria-label="Menü" aria-expanded="false">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
        <path d="M3 6h18M3 12h18M3 18h18"/>
      </svg>
    </button>
  </div>
</header>

<main>
${tartalom}
</main>

<footer class="lablec">
  <div class="hatar">
    <div class="lablec-sor">
      <a href="/" class="logo">Esk<em>ü</em>szöm</a>
      <nav class="lablec-menu">
        <a href="/mit-tud/">Mit tud</a>
        <a href="/a-vendegeknek/">A vendégeknek</a>
        <a href="/hogyan-megy/">Hogyan megy</a>
          <a href="/tippek/">Tippek</a>
        <a href="/ar/">Ár</a>
        <a href="/kerdesek/">Kérdések</a>
        <a href="/minta/">Minta oldal</a>
        <a href="/eskuvoszervezoknek/">Esküvőszervezőknek</a>
        <a href="/#kapcsolat">Kapcsolat</a>
      </nav>
    </div>
      <div class="lablec-kapcsolat">
        <a href="tel:+36204087765">+36 20 408 7765</a>
        <a href="mailto:info@mmdigital.hu">info@mmdigital.hu</a>
        <a href="/impresszum/">Impresszum</a>
        <a href="/aszf/">ÁSZF</a>
        <a href="/adatkezeles/">Adatkezelés</a>
      </div>
    <div class="lablec-also">
      <span>&copy; ${new Date().getFullYear()} Esküszöm — minden jog fenntartva</span>
      <span>
        Üzemelteti az
        <a href="https://mmdigital.hu" target="_blank" rel="noopener">MM Digital</a>
      </span>
    </div>
  </div>
</footer>

<script src="/script.js?v=20261013"></script>
<script src="/suti.js?v=20261013"></script>
</body>
</html>`;
}

/** Hibaoldal ugyanabban a köntösben. */
export function hibaOldal(uzenet, kod) {
  return new Response(
    oldal({
      cim: "Ez a cikk nincs meg — Esküszöm",
      leiras: uzenet,
      robots: "noindex, follow",
      url: "https://eskuszom.hu/tippek/",
      tartalom: `<section class="vilagos"><div class="hatar">
        <div class="cikk-fej">
          <h1>Ez a cikk nincs meg.</h1>
          <p class="vezeto">${ki(uzenet)}</p>
          <p style="margin-top:28px"><a href="/tippek/" class="gomb gomb-fo">Összes tipp</a></p>
        </div>
      </div></section>`,
    }),
    { status: kod, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

/* ═══════════════════════════════════════════════════ Soro cikkek ═══ */

/**
 * A Soro (trysoro.com) által írt cikkek — 2026-11-08 óta a saját mentésünkből.
 *
 * Eddig minden látogatáskor a Soro beágyazó végpontjáról kértük le őket, és a
 * képek is náluk voltak. Az előfizetés megszűnt, ezért a 37 cikk és a képeik
 * átkerültek hozzánk (functions/_tippek-archivum.js, kepek/tippek/). A címek
 * ugyanazok maradtak. A két függvény neve és alakja nem változott, hogy a
 * /tippek/ és a sitemap kódjához ne kelljen nyúlni.
 */
import { ARCHIVUM } from "./_tippek-archivum.js";

/** A mentett Soro-cikkek listája. */
export async function soroLista() {
  return ARCHIVUM;
}

/** Egy cikk törzse — a mentésben már benne van. */
export async function soroTartalom(cikk) {
  return String(cikk?.content ?? "");
}

/* ─────────────────────────────────────────────────── tisztítás ─── */

const ENGEDETT = new Set(["p", "br", "hr", "h2", "h3", "h4", "ul", "ol", "li",
  "strong", "b", "em", "i", "blockquote", "code", "pre", "a", "img",
  "figure", "figcaption", "table", "thead", "tbody", "tr", "th", "td"]);
const TULAJDONSAG = { a: ["href", "title"], img: ["src", "alt", "title"] };
const KIDOBANDO = ["script", "style", "iframe", "object", "embed", "form",
                   "noscript", "template", "svg", "math"];

/**
 * Idegen HTML megtisztítása, mielőtt kikerül az eskuszom.hu-ra.
 *
 * Nem azért, mert a Sorótól rosszat várunk, hanem mert a saját domainünkön
 * futó szkriptnek soha nem szabad kívülről érkeznie. Amit nem ismerünk fel,
 * azt eldobjuk: a rossz eset egy elveszett formázás, nem egy futó kód.
 */
export function tisztit(nyers) {
  let s = String(nyers ?? "");
  for (const t of KIDOBANDO) {
    // String.raw kell: sima sablonszövegben a \b visszatörlés-karakterré,
    // a \s sima s betűvé válna, és a minta némán rosszul működne.
    s = s.replace(new RegExp(String.raw`<${t}\b[\s\S]*?</${t}\s*>`, "gi"), "");
    s = s.replace(new RegExp(String.raw`<${t}\b[^>]*/?>`, "gi"), "");
  }
  s = s.replace(/<!--[\s\S]*?-->/g, "");

  let eredmeny = "", hol = 0, m;
  const cimke = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;

  while ((m = cimke.exec(s)) !== null) {
    eredmeny += s.slice(hol, m.index).replace(/</g, "&lt;");
    hol = m.index + m[0].length;

    let nev = m[2].toLowerCase();
    if (nev === "h1") nev = "h2";          // a főcímet az oldal adja
    if (!ENGEDETT.has(nev)) continue;
    if (m[1] === "/") { eredmeny += `</${nev}>`; continue; }

    let tul = "";
    const jellemzo = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
    let j;
    while ((j = jellemzo.exec(m[3])) !== null) {
      const kulcs = j[1].toLowerCase();
      if (!(TULAJDONSAG[nev] ?? []).includes(kulcs)) continue;
      const ertek = j[3] ?? j[4] ?? j[5] ?? "";
      if ((kulcs === "href" || kulcs === "src")
          && !/^(https?:|mailto:|\/|#)/i.test(ertek.trim())) continue;
      tul += ` ${kulcs}="${ki(ertek)}"`;
    }
    if (nev === "a" && tul.includes('href="http')) tul += ' target="_blank" rel="noopener nofollow"';
    if (nev === "img") { if (!tul.includes("src=")) continue; tul += ' loading="lazy"'; }

    eredmeny += `<${nev}${tul}>`;
  }
  return (eredmeny + s.slice(hol).replace(/</g, "&lt;")).trim();
}
