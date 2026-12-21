// /ar/ — az árak oldala.
//
// Ez az egyetlen oldal, ami NEM statikus: az árakat és a futó akciót a
// vezérlőpultból kérjük le, hogy egy áremeléshez vagy egy nyári akcióhoz
// ne kelljen új verziót telepíteni, és soha ne szerepeljen más összeg a
// hirdetésben, mint a számlán.
//
// Ha a vezérlőpult épp nem elérhető, a beégetett alapárral megyünk tovább:
// egy üres ár oldal rosszabb, mint egy pár perce elavult ár.
//
// Esküvőszervező cégeknek nincs kiírt ár: ők ajánlatot kérnek.
import {
  ALAP, ALAPARAK, CSOMAG_STILUS, arakLekeres, csomagKartyak, ft, oldal,
} from "./_kozos.js";

/* ─────────────────────────────────────────────── darabok ──────── */

const STILUS = CSOMAG_STILUS + `
  .szolg-doboz { background: var(--feher); border: 1px solid var(--vonal);
    border-radius: 20px; padding: clamp(1.5rem, 4vw, 2.6rem);
    max-width: 780px; margin: 0 auto; }
  .szolg-fej { display: flex; flex-wrap: wrap; align-items: baseline;
    gap: .5rem 1rem; margin-bottom: .4rem; }
  .szolg-fej h2 { font-family: var(--serif); font-weight: 400;
    font-size: clamp(24px, 3.4vw, 32px); }
  .szolg-pontok { display: grid; gap: 1rem; margin: 1.6rem 0; }
  .szolg-pont strong { display: block; margin-bottom: .2rem; }
  .szolg-pont span { color: var(--tinta-lagy); font-size: .92rem; line-height: 1.65; }
  .szolg-gombok { display: flex; flex-wrap: wrap; gap: .7rem; }

  .mini-urlap { margin-top: 1.8rem; padding-top: 1.6rem;
    border-top: 1px solid var(--vonal); }
  .mini-urlap h3 { font-family: var(--serif); font-weight: 400; font-size: 1.25rem;
    margin-bottom: .3rem; }
  .mini-sor { display: grid; gap: .7rem; grid-template-columns: 1fr 1fr;
    margin-top: 1rem; }
  .mini-urlap label { display: block; font-size: .8rem; color: var(--tinta-lagy);
    margin-bottom: .3rem; }
  .mini-urlap input, .mini-urlap textarea { width: 100%; font: inherit;
    padding: .7rem .85rem; border: 1px solid var(--vonal); border-radius: 11px;
    background: var(--papir); color: var(--tinta); }
  .mini-urlap textarea { min-height: 84px; resize: vertical; }
  .mini-urlap .teljes { grid-column: 1 / -1; }
  .mini-urlap .robotcsapda { position: absolute; left: -9999px; }
  .mini-hiba { color: #b4443c; font-size: .85rem; margin-top: .7rem; min-height: 1.2em; }
  .mini-kesz { background: var(--papir-melyebb); border-radius: 14px;
    padding: 1.4rem; text-align: center; }
  @media (max-width: 560px) { .mini-sor { grid-template-columns: 1fr; } }
`;

/* ──────────────────────────────────────────────── az oldal ────── */

export async function onRequest(context) {
  try {
    const a = await arakLekeres();
    const cim = `Az Esküszöm ára – egyben ${ft(a.teljes)} Ft, vagy havi ${ft(a.havi)} Ft-tól`;
    const leiras = `Egy csomag, minden funkcióval: egyben ${ft(a.teljes)} Ft, 3 havi előfizetéssel `
      + `havi ${ft(a.harom)} Ft (utána nem fizettek többet), vagy havi ${ft(a.havi)} Ft, amíg kell. `
      + "Nincs vendéglétszám-korlát. Esküvőszervező cégeknek egyedi ajánlat.";

    const tartalom = `
<section class="melyebb" id="ar">
  <div class="hatar">
    <div class="szakasz-fej kozepre uszo">
      <div class="folcim">Ár</div>
      <h1>Egy csomag, minden benne.<br>Fizessétek, ahogy jobb.</h1>
      <p class="vezeto" style="margin-inline:auto">
        Ugyanazt az oldalt kapjátok, akárhogy fizettek: egyben, 3 havi
        előfizetéssel (utána nem fizettek többet), vagy havonta, amíg kell. A hétnapos próbában
        mindent kipróbálhattok, mielőtt döntötök.
      </p>
    </div>

    ${csomagKartyak(a, { reszletes: true })}

    <div class="ar-extra" style="max-width:640px;margin-inline:auto;text-align:center">
      <strong style="color:var(--tinta-lagy)">Amit külön lehet kérni:</strong>
      saját domain (pl. <em>zsofiesmarci.hu</em>) a domain árán
      ${(a.surgos?.felar ?? 0) > 0 ? ` · ${a.surgos.nap} napon belüli esküvőnél
        sürgősségi felár: ${ft(a.surgos.felar)} Ft` : ""}
    </div>

    <!-- ── fizetés ─────────────────────────────────────────────────────
         Két út: kártya (Stripe) és átutalás. Mindkettő a /megrendeles/
         oldalon indul: a kártyás fizetés előtt is ott kell elfogadni az
         ÁSZF-et és kérni az azonnali kezdést — ezt nem bízzuk a Stripe-ra. -->
    <div class="fizetes uszo">
      <h3>Hogyan lehet fizetni?</h3>
      <div class="fizetes-modok">
        <div class="fizetes-mod aktiv">
          <div class="fizetes-ikon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
              <rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>
            </svg>
          </div>
          <div>
            <strong>Bankkártyával</strong>
            <p>
              Egy perc, a Stripe biztonságos fizetési oldalán — Apple Pay és
              Google Pay is működik. A kártyaadatok hozzánk nem jutnak el.
              Utána 24 órán belül jelentkezünk e-mailben, és együtt beállítjuk
              az oldalatokat.
            </p>
            <p class="fizetes-lepesek">
              <span>1. Fizetés</span>
              <span>2. Jelentkezünk</span>
              <span>3. Él az oldalatok</span>
            </p>
          </div>
        </div>

        <div class="fizetes-mod">
          <div class="fizetes-ikon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
              <path d="M3 21h18M4 21V10l8-6 8 6v11M9 21v-6h6v6"/>
            </svg>
          </div>
          <div>
            <strong>Banki átutalással</strong>
            <p>
              Az egyben fizetésnél: kitöltötök egy rövid megrendelőt, és rögtön megkapjátok a
              számlaszámot meg a közleményt. Előleg nincs, kötbér nincs. Ha
              megérkezett az összeg, két napon belül él az oldalatok.
            </p>
          </div>
        </div>
      </div>
      <p class="fizetes-apro">
        Számlát minden esetben adunk, e-mailben. Magánszemélyként és cégként is fizethettek.
      </p>
      <div class="fizetes-gomb">
        <a href="/megrendeles/" class="gomb gomb-fo">Megrendelem</a>
        <span class="fizetes-halk">
          Egyben ${ft(a.teljes)} Ft · vagy havi ${ft(a.havi)} Ft-os előfizetéssel · két nap alatt kész
        </span>
      </div>
    </div>
  </div>
</section>

<!-- ══════════════════ esküvőszervezőknek, szolgáltatóknak ══════════ -->
<section id="szolgaltatoknak">
  <div class="hatar">
    <div class="szolg-doboz uszo">
      <div class="folcim">Szolgáltatóknak</div>
      <div class="szolg-fej">
        <h2>Esküvőszervező cégeknek</h2>
      </div>
      <p style="color:var(--tinta-lagy);line-height:1.7">
        Nektek egyedi ajánlatot adunk: attól függ, hány esküvőt visztek egy
        évben, és a saját arculatotokkal szeretnétek-e használni. Írjátok meg,
        és egy munkanapon belül küldjük.
      </p>

      <div class="szolg-pontok">
        <div class="szolg-pont">
          <strong>Kibérelhetitek</strong>
          <span>
            A rendszert nem adjuk ki senkinek — kibérelhetik. Az esküvőszervező
            cég a saját nevével és színeivel használja, a párok azt látják,
            hogy az ő felületük. A kiszolgálás, a szerver és az adatok viszont
            végig nálunk maradnak, és a hozzáférés bármikor visszavonható.
          </span>
        </div>
        <div class="szolg-pont">
          <strong>Egy felületen az összes esküvőtök</strong>
          <span>
            Nem kell minden párnak külön belépés és külön nyilvántartás. Látjátok,
            melyik esküvőnél hol tart a visszajelzés, az ültetés és a menü.
          </span>
        </div>
        <div class="szolg-pont">
          <strong>Egyedi ajánlat</strong>
          <span>
            Egy esküvőre vagy egy egész évre — a feltételeket hozzátok
            igazítjuk, nem egy árlistához.
          </span>
        </div>
      </div>

      <div class="szolg-gombok">
        <a href="#ajanlat" class="gomb gomb-fo">Kérjük az ajánlatot</a>
        <a href="/eskuvoszervezoknek/" class="gomb gomb-halk">
          Részletek és white label
        </a>
      </div>

      <!-- ── rövid ajánlatkérő ────────────────────────────────────────
           A teljes űrlap az /eskuvoszervezoknek/ oldalon van; ide csak a
           lényeg kerül, hogy ne kelljen elnavigálni az árak mellől. -->
      <div class="mini-urlap" id="ajanlat">
        <h3>Kérjetek ajánlatot</h3>
        <p style="color:var(--tinta-lagy);font-size:.9rem">
          Elég a cég neve és egy elérhetőség. Egy munkanapon belül válaszolunk.
        </p>

        <form id="szolg-urlap" novalidate>
          <div class="mini-sor">
            <div class="teljes">
              <label for="sz-ceg">A cég neve *</label>
              <input id="sz-ceg" name="ceg" required placeholder="Példa Esküvők Kft.">
            </div>
            <div>
              <label for="sz-email">E-mail</label>
              <input id="sz-email" name="email" type="email" placeholder="info@pelda.hu">
            </div>
            <div>
              <label for="sz-telefon">Telefon</label>
              <input id="sz-telefon" name="telefon" type="tel" placeholder="+36 30 123 4567">
            </div>
            <div class="teljes">
              <label for="sz-uzenet">Bármi, amit tudnunk kell</label>
              <textarea id="sz-uzenet" name="uzenet"
                        placeholder="Hány esküvőtök van egy évben? Saját arculattal szeretnétek?"></textarea>
            </div>
          </div>

          <input class="robotcsapda" type="text" name="honeypot" id="sz-mez" tabindex="-1"
                 autocomplete="off" aria-hidden="true">

          <button type="submit" class="gomb gomb-fo" id="sz-kuldes" style="margin-top:1.1rem">
            Kérem az ajánlatot
          </button>
          <div class="mini-hiba" id="sz-hiba"></div>
        </form>

        <div class="mini-kesz" id="sz-kesz" hidden>
          <strong style="font-family:var(--serif);font-size:1.2rem">Megkaptuk, köszönjük!</strong>
          <p style="color:var(--tinta-lagy);margin-top:.4rem">
            Egy munkanapon belül válaszolunk arra az elérhetőségre, amit megadtatok.
          </p>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="melyebb">
  <div class="hatar">
    <div class="szakasz-fej kozepre">
      <h2>Nézzétek meg élőben.</h2>
      <p class="vezeto" style="margin-inline:auto">
        Van egy teljes minta esküvőnk, ahol minden működik, ahogy a valóságban is.
        Kattintsatok végig rajta — utána sokkal könnyebb dönteni.
      </p>
      <p style="margin-top:28px">
        <a href="/minta/" class="gomb gomb-fo">Minta esküvői oldal</a>
        <a href="/#kapcsolat" class="gomb gomb-halk">Kérek egy bemutatót</a>
      </p>
    </div>
    <nav class="tovabb-menu">
      <a href="/mit-tud/">Mit tud a rendszer</a>
      <a href="/a-vendegeknek/">A vendégek oldala</a>
      <a href="/hogyan-megy/">Hogyan megy</a>
      <a href="/eskuvoszervezoknek/">Esküvőszervezőknek</a>
      <a href="/kerdesek/">Gyakori kérdések</a>
      <a href="/tippek/">Tippek</a>
    </nav>
  </div>
</section>

<script>
(function () {
  var urlap = document.getElementById("szolg-urlap");
  if (!urlap) return;
  var hiba = document.getElementById("sz-hiba");
  var gomb = document.getElementById("sz-kuldes");

  urlap.addEventListener("submit", async function (e) {
    e.preventDefault();
    hiba.textContent = "";

    var ceg = document.getElementById("sz-ceg").value.trim();
    var email = document.getElementById("sz-email").value.trim();
    var telefon = document.getElementById("sz-telefon").value.trim();

    if (!ceg) { hiba.textContent = "Írjátok be a cég nevét."; return; }
    if (!email && !telefon) {
      hiba.textContent = "Adjatok meg egy e-mailt vagy egy telefonszámot, hogy tudjunk válaszolni.";
      return;
    }

    gomb.disabled = true;
    gomb.textContent = "Küldjük…";
    try {
      var v = await fetch("${ALAP}/api/eskuvo/szervezo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ceg: ceg, email: email, telefon: telefon,
          uzenet: document.getElementById("sz-uzenet").value.trim(),
          honeypot: document.getElementById("sz-mez").value,
          forras: "ar-oldal",
        }),
      });
      var j = await v.json().catch(function () { return {}; });
      if (!v.ok || !j.ok) throw new Error(j.hiba || "Most nem sikerült elküldeni.");
      urlap.hidden = true;
      document.getElementById("sz-kesz").hidden = false;
    } catch (err) {
      hiba.textContent = err.message
        + " Írjatok inkább ide: info@mmdigital.hu";
      gomb.disabled = false;
      gomb.textContent = "Kérem az ajánlatot";
    }
  });
})();
</script>
`;

    return new Response(
      oldal({
        cim, leiras,
        fejlecek: `<style>${STILUS}</style>`,
        tartalom,
        url: "https://eskuszom.hu/ar/",
      }),
      {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          // Öt perc: ennyi késéssel látszik egy árváltozás, cserébe a lap
          // a gyorsítótárból jön, nem minden kérésnél a vezérlőpultból
          "Cache-Control": "public, max-age=300",
        },
      },
    );
  } catch (e) {
    // Ide elvi esetben jutunk el (az árlekérésnek saját tartaléka van).
    // Akkor sem hagyjuk üresen a lapot: az ár a legfontosabb oldal.
    return new Response(
      oldal({
        cim: "Az Esküszöm ára",
        leiras: "Egyben, vagy havonta előfizetve.",
        url: "https://eskuszom.hu/ar/",
        tartalom: `<section class="melyebb"><div class="hatar">
          <div class="szakasz-fej kozepre">
            <h1>Az Esküszöm ára</h1>
            <p class="vezeto" style="margin-inline:auto">
              Egyben ${ft(ALAPARAK.teljes)} Ft, vagy előfizetéssel havi ${ft(ALAPARAK.havi)} Ft-tól. Esküvőszervező
              cégeknek egyedi ajánlatot adunk.
            </p>
            <p style="margin-top:28px">
              <a href="/megrendeles/" class="gomb gomb-fo">Megrendelem</a>
              <a href="/#kapcsolat" class="gomb gomb-halk">Kérek egy bemutatót</a>
            </p>
          </div>
        </div></section>`,
      }),
      { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
    );
  }
}
