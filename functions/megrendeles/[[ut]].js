// /megrendeles/ és /megrendeles/<token>/ — megrendelés, kártya vagy utalás.
//
// Két út van, és a kártya az elsődleges:
//
//   0. Fizetési mód (2026-12-21 óta egy csomag van): egyben, 3 havi vagy havi
//      előfizetés. Az előfizetés csak kártyás; átutalással csak egyben lehet.
//   1. Kártya (Stripe). Itt csak a két kötelező jelölőnégyzet van — ÁSZF
//      és az azonnali kezdés kérése —, utána a vezérlőpult indítja a Stripe
//      fizetést a csomag mai árával (/api/eskuvo/fizetes).
//      A jelölést NEM a Stripe-ra bízzuk: a fogyasztónak a mi oldalunkon
//      kell kifejezetten kérnie az azonnali kezdést, különben az elállási
//      joga nem szűnik meg (45/2014. Korm. r. 29. § (1) a)).
//   2. Átutalás. A pár megrendel, kap egy közleményt, elutalja, jelzi, mi
//      igazoljuk. A legfontosabb, hogy egy pillanatra se érezze úgy, hogy
//      elküldött egy űrlapot a semmibe — ezért van saját állapotlapja.
import {
  ALAP, ALAPARAK, arakLekeres, ki, oldal, hibaOldal,
} from "../_kozos.js";

/** Az ÁSZF hatálybalépése — a kártyás elfogadás mellé ezt jegyezzük fel. */
const ASZF_VALTOZAT = "2026-12-21";

/** 49990 → „49 990 Ft" */
function ft(n) {
  return Number(n ?? 0).toLocaleString("hu-HU") + " Ft";
}

const STILUS = `
  .rendel { max-width: 660px; margin: 0 auto; padding-bottom: 90px; }
  .rendel-fej { text-align: center; padding-bottom: 34px; }
  .rendel-fej h1 { font-family: var(--serif); font-weight: 400;
                   font-size: clamp(30px, 5vw, 46px); line-height: 1.15;
                   margin-bottom: 14px; }
  .rendel-fej .vezeto { max-width: 52ch; margin: 0 auto; }

  .doboz { background: var(--feher); border: 1px solid var(--vonal);
           border-radius: 18px; padding: clamp(1.4rem, 4vw, 2.2rem); }
  .doboz + .doboz { margin-top: 1.1rem; }

  .csoport { margin-bottom: 1.6rem; }
  .csoport:last-child { margin-bottom: 0; }
  .csoport h2 { font-family: var(--serif); font-weight: 400; font-size: 1.35rem;
                margin-bottom: .35rem; }
  .csoport .halk { color: var(--tinta-halvany); font-size: .85rem;
                   margin-bottom: 1.1rem; }

  .mezok { display: grid; gap: .9rem; }
  .mezok.ketto { grid-template-columns: 1fr 1fr; }
  @media (max-width: 560px) { .mezok.ketto { grid-template-columns: 1fr; } }

  .mezo label { display: block; font-size: .82rem; color: var(--tinta-lagy);
                margin-bottom: .35rem; }
  .mezo input {
    width: 100%; font: inherit; font-size: .95rem;
    padding: .8rem .95rem; border-radius: 11px;
    border: 1px solid var(--vonal); background: var(--papir);
    color: var(--tinta); transition: border-color .2s ease, background .2s ease;
  }
  .mezo input:focus { outline: none; border-color: var(--mauve-vilagos);
                      background: var(--feher); }
  .mezo .sugo { font-size: .76rem; color: var(--tinta-halvany); margin-top: .3rem; }
  .mezcsak-robot { position: absolute; left: -9999px; }

  .ar-sor { display: flex; align-items: baseline; justify-content: space-between;
            gap: 1rem; padding: 1.1rem 0; border-top: 1px solid var(--vonal);
            margin-top: 1.4rem; }
  .ar-sor .osszeg { font-family: var(--serif); font-size: 1.9rem; color: var(--mauve); }

  .jogi-elfogadas { border-top: 1px solid var(--vonal); margin-top: 1.4rem;
                    padding-top: 1.2rem; display: grid; gap: .8rem; }
  .jelolo { display: grid; grid-template-columns: 22px 1fr; gap: .7rem;
            align-items: start; font-size: .88rem; line-height: 1.6;
            color: var(--tinta-lagy); cursor: pointer; }
  .jelolo input { width: 18px; height: 18px; margin-top: .2rem; accent-color: var(--mauve); }
  .jelolo a { color: var(--mauve); }

  .kuldes { width: 100%; justify-content: center; margin-top: .4rem; }
  .urlap-hiba { margin-top: .9rem; font-size: .88rem; color: #a4453d;
                background: #fdf1f0; border: 1px solid #f2d5d2;
                border-radius: 10px; padding: .7rem .9rem; }
  .urlap-hiba:empty { display: none; }

  .kod-sor { display: flex; gap: .6rem; align-items: flex-start; }
  .kod-sor .mezo { flex: 1; }
  .kod-valasz { font-size: .8rem; margin-top: .4rem; min-height: 1.1rem; }
  .kod-valasz.jo { color: #4a7c59; }
  .kod-valasz.rossz { color: #a4453d; }
  .ajanlo-mezo { margin-top: .9rem; }
  .ajanlo-mezo label { display: block; font-size: .88rem; margin-bottom: .3rem; }
  .ajanlo-mezo input { width: 100%; max-width: 20rem; }

  .surgos-jelzes { margin-top: .8rem; padding: .85rem 1rem; border-radius: 12px;
                   background: #fdf6ec; border: 1px solid #f0dcc0;
                   font-size: .86rem; line-height: 1.6; color: #7a5a2e; }
  .surgos-jelzes:empty { display: none; }
  .surgos-jelzes strong { color: #5f4522; }

  /* ── állapotlap ── */
  .utalas { display: grid; gap: .7rem; margin: 1.2rem 0 0; }
  .utalas-sor { display: flex; align-items: center; gap: .8rem;
                padding: .85rem 1rem; background: var(--papir);
                border: 1px solid var(--vonal); border-radius: 12px; }
  .utalas-sor .cimke { font-size: .78rem; color: var(--tinta-halvany);
                       width: 120px; flex: 0 0 auto; }
  .utalas-sor .ertek { font-size: 1rem; flex: 1; min-width: 0; word-break: break-all; }
  .utalas-sor.kiemelt { border-color: var(--mauve-vilagos); background: #fdf9fa; }
  .utalas-sor.kiemelt .ertek { font-family: var(--serif); font-size: 1.5rem;
                               color: var(--mauve); letter-spacing: .04em; }
  .masol { font: inherit; font-size: .76rem; cursor: pointer;
           border: 1px solid var(--vonal); background: var(--feher);
           color: var(--tinta-lagy); border-radius: 999px;
           padding: .35rem .8rem; flex: 0 0 auto; }
  .masol:hover { border-color: var(--mauve-vilagos); color: var(--mauve); }

  .lepesek { display: grid; gap: 0; margin: 1.6rem 0 0; }
  .lepes { display: flex; gap: .9rem; padding-bottom: 1.4rem; position: relative; }
  .lepes:last-child { padding-bottom: 0; }
  .lepes::before { content: ""; position: absolute; left: 13px; top: 30px; bottom: 0;
                   width: 1px; background: var(--vonal); }
  .lepes:last-child::before { display: none; }
  .lepes .jel { width: 27px; height: 27px; border-radius: 50%; flex: 0 0 auto;
                display: grid; place-items: center; font-size: .8rem;
                background: var(--papir-melyebb); color: var(--tinta-halvany);
                border: 1px solid var(--vonal); position: relative; z-index: 2; }
  .lepes.kesz .jel { background: var(--mauve); color: var(--feher);
                     border-color: var(--mauve); }
  .lepes.most .jel { background: var(--feher); color: var(--mauve);
                     border-color: var(--mauve); }
  .lepes .szoveg strong { display: block; font-weight: 500; font-size: .96rem;
                          margin-bottom: .15rem; }
  .lepes .szoveg p { font-size: .86rem; color: var(--tinta-lagy); line-height: 1.6; }
  .lepes .mikor { font-size: .76rem; color: var(--tinta-halvany); margin-top: .25rem; }

  .allapot-jel { display: inline-flex; align-items: center; gap: .5rem;
                 font-size: .82rem; padding: .4rem .9rem; border-radius: 999px;
                 background: var(--papir-melyebb); color: var(--tinta-lagy); }
  .allapot-jel.kesz { background: #eaf3ec; color: #3f7a4f; }

  /* ── kártya: az elsődleges út ── */
  .kartya-doboz { border-color: var(--mauve-vilagos);
                  box-shadow: 0 0 0 3px rgba(140, 107, 116, .07); }
  .kartya-doboz .ar-sor { margin-top: 0; border-top: 0; padding-top: 0;
                          flex-wrap: wrap; row-gap: .3rem; }
  .kartya-doboz .osszeg { white-space: nowrap; }
  .kartya-doboz .osszeg s { font-size: 1.25rem; color: var(--tinta-halvany);
                            margin-right: .5rem; text-decoration-thickness: 1px; }
  .kod-sugo { font-size: .84rem; color: var(--tinta-lagy); margin-top: .2rem;
              line-height: 1.6; }
  .kartya-megjegyzes { font-size: .84rem; color: var(--tinta-lagy); margin-top: .7rem;
                       line-height: 1.6; }
  .kartya-megjegyzes:empty { display: none; }
  .kartya-gomb { width: 100%; justify-content: center; margin-top: 1.2rem;
                 font-size: 1.02rem; padding-block: 1.05rem; }
  .kartya-gomb.var { opacity: .75; pointer-events: none; }
  .fizetes-jelek { display: flex; flex-wrap: wrap; justify-content: center;
                   gap: .35rem 1.1rem; margin-top: .9rem; font-size: .8rem;
                   color: var(--tinta-halvany); }
  .fizetes-jelek span { white-space: nowrap; }
  .kartya-utana { font-size: .84rem; color: var(--tinta-lagy); text-align: center;
                  margin-top: .9rem; line-height: 1.6; }

  /* ── csomagválasztó (2026-12-07) ── */
  .valaszto { margin: 0 0 1.1rem; display: grid; gap: .7rem; min-width: 0; }
  /* a lebegtetett legend nem ül rá a keret vonalára, hanem a dobozon belül marad */
  .valaszto-cim { float: left; width: 100%; font-family: var(--serif); font-size: 1.35rem;
                  padding: 0; margin: 0 0 .2rem; }
  .valasztas { display: grid; grid-template-columns: 22px 1fr; gap: .8rem; align-items: start;
               padding: 1rem 1.1rem; border: 1px solid var(--vonal); border-radius: 14px;
               background: var(--papir); cursor: pointer; transition: border-color .2s ease, background .2s ease; }
  .valasztas:hover { border-color: var(--mauve-vilagos); }
  .valasztas:has(input:checked) { border-color: var(--mauve); background: var(--feher);
                                  box-shadow: 0 0 0 3px rgba(140, 107, 116, .08); }
  .valasztas input { width: 18px; height: 18px; margin-top: .2rem; accent-color: var(--mauve); }
  .valasztas input:focus-visible { outline: 2px solid var(--mauve); outline-offset: 2px; }
  .valasztas-test { display: block; min-width: 0; }
  .valasztas-jel { display: block; font-size: .76rem; color: var(--mauve); margin-bottom: .15rem; }
  .valasztas-fej { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; }
  .valasztas-fej strong { font-weight: 500; font-size: 1.05rem; }
  .valasztas-ar { font-family: var(--serif); font-size: 1.35rem; color: var(--tinta); white-space: nowrap; }
  .valasztas-mi { display: block; font-size: .84rem; color: var(--tinta-lagy); line-height: 1.55; margin-top: .25rem; }
  .valaszto-lab { font-size: .84rem; color: var(--tinta-lagy); line-height: 1.6; margin: .2rem 0 0; }
  .valaszto-lab a { color: var(--mauve); }
  .megszakitva { font-size: .88rem; line-height: 1.6; color: #7a5a2e; background: #fdf6ec;
                 border: 1px solid #f0dcc0; border-radius: 10px; padding: .7rem .9rem; margin: 0 0 1.1rem; }
  .kartya-gomb:disabled { cursor: wait; }

  /* ── átutalás: a második út, összecsukva ── */
  .atutalas { padding: 0; }
  .atutalas > summary { list-style: none; cursor: pointer;
                        padding: clamp(1.1rem, 3vw, 1.5rem) clamp(1.4rem, 4vw, 2.2rem);
                        display: flex; align-items: center; gap: 1rem; }
  .atutalas > summary::-webkit-details-marker { display: none; }
  .atutalas > summary strong { display: block; font-weight: 500; }
  .atutalas > summary .sugo { display: block; }
  .atutalas > summary::after { content: "+"; margin-left: auto; font-size: 1.4rem;
                               color: var(--mauve); line-height: 1; }
  .atutalas[open] > summary::after { content: "–"; }
  .atutalas form { padding: 0 clamp(1.4rem, 4vw, 2.2rem) clamp(1.4rem, 4vw, 2.2rem); }
`;

/* ═══════════════════════════════════════════════ a megrendelő ═══ */

/**
 * A megrendelő űrlap — a pároknak. Az esküvőszervező cégek nem itt
 * rendelnek, hanem ajánlatot kérnek (/eskuvoszervezoknek/#ajanlat).
 */
function urlapOldal(arak, kerdes) {
  // Egy csomag, háromféle fizetés (2026-12-21). A címből jöhet az előválasztás
  // (?csomag=havi), különben az egyben fizetés van kijelölve. (A régi ?csomag=kezdo is ide jut.)
  const ARAK = {
    teljes: Number(arak.teljes) > 0 ? Number(arak.teljes) : ALAPARAK.teljes,
    havi: Number(arak.havi) > 0 ? Number(arak.havi) : ALAPARAK.havi,
    harom: Number(arak.harom) > 0 ? Number(arak.harom) : ALAPARAK.harom,
  };
  const kert = kerdes.get("csomag");
  const valasztott = kert === "havi" || kert === "harom" ? kert : "teljes";
  const megszakitva = kerdes.get("megszakitva") === "1";
  const surgos = arak.surgos ?? ALAPARAK.surgos;
  const NEV = { teljes: "Egyben fizetve", havi: "Havi előfizetés", harom: "3 havi előfizetés" };
  const SUGO = {
    teljes: "Egyszeri díj · nincs létszámkorlát",
    havi: "Havonta · bármikor lemondható · nincs létszámkorlát",
    harom: "Havonta, háromszor · utána nem fizettek többet",
  };
  const OSSZEG = { teljes: ft(ARAK.teljes), havi: ft(ARAK.havi) + "/hó", harom: ft(ARAK.harom) + "/hó" };

  return oldal({
    cim: "Megrendelés – Esküszöm esküvői weboldal",
    leiras: `Rendeljétek meg az esküvői weboldalatokat: egyben ${ft(ARAK.teljes)}, `
      + `vagy előfizetéssel havi ${ft(ARAK.havi)}-tól. Bankkártyával, egyben átutalással is.`,
    url: "https://eskuszom.hu/megrendeles/",
    robots: "noindex, follow",
    fejlecek: `<style>${STILUS}</style>`,
    tartalom: `
<section class="vilagos">
  <div class="hatar">
    <div class="rendel">
      <div class="rendel-fej">
        <div class="folcim">Megrendelés</div>
        <h1>Kezdjük el.</h1>
        <p class="vezeto">
          Kártyával egy perc. Utána 24 órán belül jelentkezünk e-mailben, és
          együtt beállítjuk az oldalatokat.
        </p>
      </div>

      <!-- ── a csomag: a kártyás és az átutalásos út is ezt használja ── -->
      <fieldset class="doboz valaszto" id="valaszto">
        <legend class="valaszto-cim">Hogyan fizetnétek?</legend>
        <label class="valasztas">
          <input type="radio" name="csomag-valasztas" value="teljes"${valasztott === "teljes" ? " checked" : ""}>
          <span class="valasztas-test">
            <span class="valasztas-jel">Így a legkedvezőbb</span>
            <span class="valasztas-fej"><strong>Egyben</strong><span class="valasztas-ar">${ft(ARAK.teljes)}</span></span>
            <span class="valasztas-mi">Egyszer fizetitek, és az oldal az esküvő után még 90 napig a tiétek.</span>
          </span>
        </label>
        <label class="valasztas">
          <input type="radio" name="csomag-valasztas" value="harom"${valasztott === "harom" ? " checked" : ""}>
          <span class="valasztas-test">
            <span class="valasztas-fej"><strong>3 havi előfizetés</strong><span class="valasztas-ar">${ft(ARAK.harom)}/hó</span></span>
            <span class="valasztas-mi">Három hónapig vonjuk le, utána nem fizettek többet, és az oldal az esküvő után még 90 napig megmarad.</span>
          </span>
        </label>
        <label class="valasztas">
          <input type="radio" name="csomag-valasztas" value="havi"${valasztott === "havi" ? " checked" : ""}>
          <span class="valasztas-test">
            <span class="valasztas-fej"><strong>Havi előfizetés</strong><span class="valasztas-ar">${ft(ARAK.havi)}/hó</span></span>
            <span class="valasztas-mi">Amíg kell. Bármikor lemondhatjátok, a kifizetett hónap végéig minden működik.</span>
          </span>
        </label>
        <p class="valaszto-lab">
          Mindhárom ugyanaz az oldal, minden funkcióval — csak a fizetés más.
          <a href="/ar/" target="_blank" rel="noopener">Mi van benne?</a>
        </p>
      </fieldset>

      <!-- ── kártya ──────────────────────────────────────────────────
           A két jelölőnégyzet NÁLUNK van, nem a Stripe-on: az azonnali
           kezdést a fogyasztónak kifejezetten kérnie kell, és ezt nekünk
           kell tudnunk bizonyítani. A fizetést a vezérlőpult indítja
           (/api/eskuvo/fizetes): feljegyzi az elfogadást egy véletlen
           azonosítóval, és ugyanezzel az azonosítóval nyitja a Stripe
           fizetőoldalát (client_reference_id) — az összeg a vezérlőpult
           árából jön, nem innen. -->
      <div class="doboz kartya-doboz" id="kartya">
        ${megszakitva ? `<p class="megszakitva" id="megszakitva">
          A fizetés nem fejeződött be, a kártyáról nem vontunk le semmit.
          Ha szeretnétek, kezdjétek újra lent.
        </p>` : ""}
        <div class="ar-sor">
          <div>
            <strong id="kartya-nev">${NEV[valasztott]}</strong>
            <div class="sugo" id="kartya-sugo">${SUGO[valasztott]}</div>
          </div>
          <div class="osszeg" id="kartya-osszeg">${OSSZEG[valasztott]}</div>
        </div>
        <div class="csak-teljes"${valasztott === "teljes" ? "" : " hidden"}>
          <p class="kod-sugo">
            Van kedvezménykódotok? A fizetési oldalon, a „Promóciós kód
            hozzáadása" mezőbe írjátok be.
          </p>
          <!-- Pár-ajánló (2026-11-09): egy másik pár kódja (az oldaluk neve).
               A Stripe teljes árat von le — a kedvezményt a fizetés után
               visszaadjuk a kártyára. Előre NEM töltjük ki: a vevő gépeli be.
               2026-12-21 óta csak az egyben fizetésnél (az előfizetésre nincs kedvezmény). -->
          <div class="mezo ajanlo-mezo">
            <label for="k-ajanlo">Egy pár ajánlott minket? Az ő kódjuk <span class="halk">(nem kötelező)</span></label>
            <input id="k-ajanlo" autocomplete="off" spellcheck="false" maxlength="60"
                   placeholder="pl. ZSOFIESMARCI" style="text-transform:uppercase">
            <div class="kod-valasz" id="k-ajanlo-valasz" aria-live="polite"></div>
          </div>
        </div>
        <p class="kartya-megjegyzes csak-teljes" id="kartya-megjegyzes"${valasztott === "teljes" ? "" : " hidden"}>${
          (surgos.felar ?? 0) > 0
            ? `Ha az esküvő ${surgos.nap} napon belül lesz, ${ft(surgos.felar)} sürgősségi
          felár jár — ezt a kártyás fizetés nem számolja, ezért ilyenkor lent,
          átutalással rendeljetek.`
            : ""}</p>

        <div class="jogi-elfogadas">
          <label class="jelolo">
            <input type="checkbox" id="k-aszf">
            <span>
              Elolvastam és elfogadom az
              <a href="/aszf/" target="_blank" rel="noopener">általános szerződési feltételeket</a>
              — ideértve az
              <a href="/aszf/#adatfeldolgozoi" target="_blank" rel="noopener">adatfeldolgozói
              feltételeket</a> is, amelyek a vendégeitek adataira vonatkoznak —
              és az
              <a href="/adatkezeles/" target="_blank" rel="noopener">adatkezelési tájékoztatót</a>.
            </span>
          </label>
          <label class="jelolo csak-elofizetes"${valasztott === "teljes" ? " hidden" : ""}>
            <input type="checkbox" id="k-ismetlodo">
            <span>
              Tudomásul veszem, hogy az előfizetés díját havonta automatikusan levonjátok
              a kártyámról — a 3 havinál összesen háromszor, a havinál addig, amíg le nem
              mondom. A lemondás bármikor egy kattintás az oldalunkon, a Csomag menüpontban.
            </span>
          </label>
          <label class="jelolo">
            <input type="checkbox" id="k-azonnali">
            <span>
              Kérem, hogy az oldal beállítását a fizetés után azonnal kezdjétek el,
              a 14 napos elállási határidő letelte előtt. Tudomásul veszem, hogy a
              szolgáltatás teljesítése után az elállási jogom megszűnik.
            </span>
          </label>
        </div>

        <button type="button" class="gomb gomb-fo kartya-gomb" id="kartya-gomb">Fizetés kártyával</button>
        <div class="urlap-hiba" id="kartya-hiba" role="alert"></div>

        <p class="fizetes-jelek">
          <span>Bankkártya</span><span>Apple Pay</span><span>Google Pay</span>
        </p>
        <p class="kartya-utana">
          A fizetés a Stripe biztonságos oldalán történik, a kártyaadatok hozzánk
          nem jutnak el. A számlát e-mailben küldjük. Utána 24 órán belül
          jelentkezünk e-mailben, hogy beállítsuk az oldalatokat.
        </p>
      </div>

      <!-- ── átutalás: ugyanúgy működik, mint eddig, csak másodlagos ── -->
      <p class="kartya-utana csak-elofizetes"${valasztott === "teljes" ? " hidden" : ""}>
        Az előfizetést csak bankkártyával lehet fizetni. Átutalással az egyben fizetést választhatjátok.
      </p>
      <details class="doboz atutalas csak-teljes" id="atutalas"${valasztott === "teljes" ? "" : " hidden"}>
        <summary>
          <span>
            <strong>Inkább átutalással fizetnétek?</strong>
            <span class="sugo">Kitöltötök egy rövid megrendelőt, és rögtön megkapjátok
            a számlaszámot meg a közleményt.</span>
          </span>
        </summary>

      <form id="rendeles" novalidate>
        <input type="hidden" name="csomag" id="csomag-mezo" value="${valasztott}">
        <div class="csoport">
          <h2>Rólatok</h2>
          <p class="halk">Ez kerül majd az oldalatokra — később bármit átírhattok.</p>
          <div class="mezok">
            <div class="mezo">
              <label for="couple_names">A nevetek *</label>
              <input id="couple_names" name="couple_names" required
                     placeholder="Zsófi és Marci" autocomplete="off">
            </div>
            <div class="mezok ketto">
              <div class="mezo">
                <label for="wedding_date">Az esküvő napja</label>
                <input id="wedding_date" name="wedding_date" type="date">
                <div class="sugo">Ha még nincs meg, hagyjátok üresen.</div>
                <div class="surgos-jelzes" id="surgos-jelzes"></div>
              </div>
              <div class="mezo">
                <label for="cim_keres">Milyen címet szeretnétek?</label>
                <input id="cim_keres" name="cim_keres" placeholder="zsofiesmarci">
                <div class="sugo">Így: zsofiesmarci.eskuszom.hu</div>
              </div>
            </div>
          </div>
        </div>

        <div class="csoport">
          <h2>Kivel tartjuk a kapcsolatot?</h2>
          <p class="halk">Ide küldjük az utalási adatokat és a belépőt.</p>
          <div class="mezok">
            <div class="mezok ketto">
              <div class="mezo">
                <label for="contact_name">Név *</label>
                <input id="contact_name" name="contact_name" required
                       autocomplete="name" placeholder="Kovács Zsófia">
              </div>
              <div class="mezo">
                <label for="phone">Telefon</label>
                <input id="phone" name="phone" type="tel" autocomplete="tel"
                       placeholder="+36 30 123 4567">
              </div>
            </div>
            <div class="mezo">
              <label for="email">E-mail *</label>
              <input id="email" name="email" type="email" required
                     autocomplete="email" placeholder="zsofi@pelda.hu">
            </div>
          </div>
        </div>

        <div class="csoport">
          <h2>Számlázás</h2>
          <p class="halk">
            A számlát erre a névre és címre állítjuk ki. Ha nem adjátok meg,
            a fenti nevet használjuk, és utólag kérjük be a többit.
          </p>
          <div class="mezok">
            <div class="mezo">
              <label for="billing_name">Számlázási név</label>
              <input id="billing_name" name="billing_name" autocomplete="off">
            </div>
            <div class="mezok ketto">
              <div class="mezo">
                <label for="billing_zip">Irányítószám</label>
                <input id="billing_zip" name="billing_zip" inputmode="numeric"
                       autocomplete="postal-code" placeholder="9700">
              </div>
              <div class="mezo">
                <label for="billing_city">Város</label>
                <input id="billing_city" name="billing_city"
                       autocomplete="address-level2" placeholder="Szombathely">
              </div>
            </div>
            <div class="mezo">
              <label for="billing_address">Utca, házszám</label>
              <input id="billing_address" name="billing_address"
                     autocomplete="street-address">
            </div>
            <div class="mezo">
              <label for="tax_number">Adószám</label>
              <input id="tax_number" name="tax_number" placeholder="csak ha cégre kéritek">
            </div>
          </div>
        </div>

        <div class="csoport csak-teljes"${valasztott === "teljes" ? "" : " hidden"}>
          <h2>Van kedvezménykódotok?</h2>
          <p class="halk">
            Ha egy esküvői oldalunk alján vagy tőlünk kaptatok kódot, írjátok ide.
            Ha nincs, hagyjátok üresen — enélkül is mehet a megrendelés.
          </p>
          <div class="mezo">
            <label for="kedvezmenykod">Kedvezménykód</label>
            <input id="kedvezmenykod" name="kedvezmenykod" autocomplete="off"
                   spellcheck="false" placeholder="pl. ZSOFIESMARCI"
                   style="text-transform:uppercase">
            <div class="kod-valasz" id="kod-valasz"></div>
          </div>
        </div>

        <input class="mezcsak-robot" type="text" name="honeypot" tabindex="-1"
               autocomplete="off" aria-hidden="true">

        <div class="ar-sor">
          <div>
            <strong id="ar-nev">${NEV[valasztott]}</strong>
            <div class="sugo" id="ar-sugo">Egyszeri díj · nincs létszámkorlát</div>
          </div>
          <div class="osszeg" id="ar-osszeg">${ft(ARAK[valasztott])}</div>
        </div>

        <div class="jogi-elfogadas">
          <label class="jelolo">
            <input type="checkbox" name="aszf" value="1" required>
            <span>
              Elolvastam és elfogadom az
              <a href="/aszf/" target="_blank" rel="noopener">általános szerződési feltételeket</a>
              — ideértve az
              <a href="/aszf/#adatfeldolgozoi" target="_blank" rel="noopener">adatfeldolgozói
              feltételeket</a> is, amelyek a vendégeitek adataira vonatkoznak —
              és az
              <a href="/adatkezeles/" target="_blank" rel="noopener">adatkezelési tájékoztatót</a>.
            </span>
          </label>
          <label class="jelolo">
            <input type="checkbox" name="azonnali" value="1" required>
            <span>
              Kérem, hogy az oldal a fizetés beérkezése után azonnal induljon, a 14 napos
              elállási határidő letelte előtt. Tudomásul veszem, hogy a szolgáltatás
              teljesítése után az elállási jogom megszűnik.
            </span>
          </label>
        </div>

        <button type="submit" class="gomb gomb-fo kuldes" id="kuldes">
          Megrendelés fizetési kötelezettséggel
        </button>
        <div class="urlap-hiba" id="hiba"></div>

        <p class="sugo" style="margin-top:1rem;text-align:center">
          A megrendeléssel nem vonunk le semmit — a következő lépésben megkapjátok
          a számlaszámot és a közleményt, amivel utalni tudtok.
        </p>
      </form>
      </details>

      <p class="sugo" style="margin-top:1.4rem;text-align:center">
        Kérdésetek van? Hívjatok: <a href="tel:+36204087765">+36 20 408 7765</a>
        · <a href="mailto:info@mmdigital.hu">info@mmdigital.hu</a>
      </p>
    </div>
  </div>
</section>

<script>
/* ── a csomag ── */
var CSOMAG = (function () {
  var ARAK = ${JSON.stringify(ARAK)};
  var NEV = ${JSON.stringify(NEV)};
  var SUGO = ${JSON.stringify(SUGO)};
  var OSSZEG = ${JSON.stringify(OSSZEG)};
  var figyelok = [];
  var most = ${JSON.stringify(valasztott)};
  function ervenyes(c) { return c === "havi" || c === "harom" ? c : "teljes"; }
  function forint(n) { return Number(n).toLocaleString("hu-HU") + " Ft"; }
  function beallit(c) {
    most = ervenyes(c);
    document.getElementById("kartya-nev").textContent = NEV[most];
    document.getElementById("kartya-osszeg").textContent = OSSZEG[most];
    document.getElementById("kartya-sugo").textContent = SUGO[most];
    document.getElementById("csomag-mezo").value = most;
    // A kedvezménykód, a pár-ajánló és az átutalás csak az egyben fizetésnél él;
    // az előfizetésnél a havi levonás tudomásulvétele kell
    document.querySelectorAll(".csak-teljes").forEach(function (el) { el.hidden = most !== "teljes"; });
    document.querySelectorAll(".csak-elofizetes").forEach(function (el) { el.hidden = most === "teljes"; });
    // A címben is legyen ott, hogy újratöltésnél és a Vissza gombnál ugyanez maradjon
    try {
      var u = new URL(location.href);
      u.searchParams.set("csomag", most);
      u.searchParams.delete("megszakitva");
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch (e) { /* régi böngésző */ }
    figyelok.forEach(function (f) { f(most); });
  }
  document.querySelectorAll('input[name="csomag-valasztas"]').forEach(function (r) {
    r.addEventListener("change", function () { if (r.checked) beallit(r.value); });
  });
  // A böngésző a Vissza gombnál a régi jelölést is visszahozhatja
  window.addEventListener("pageshow", function () {
    var j = document.querySelector('input[name="csomag-valasztas"]:checked');
    if (j && j.value !== most) beallit(j.value);
  });
  return {
    ar: function () { return ARAK[most]; },
    nev: function () { return NEV[most]; },
    melyik: function () { return most; },
    figyel: function (f) { figyelok.push(f); },
  };
})();

/* ── kártya ── */
(function () {
  var gomb = document.getElementById("kartya-gomb");
  var hiba = document.getElementById("kartya-hiba");
  var aszf = document.getElementById("k-aszf");
  var azonnali = document.getElementById("k-azonnali");
  var ismetlodo = document.getElementById("k-ismetlodo");

  // Pár-ajánló kód: csak egy másik pár kódját fogadjuk itt el, és csak azt
  // küldjük tovább, amit a vezérlőpult annak ismert fel
  var ajanloMezo = document.getElementById("k-ajanlo");
  var ajanloValasz = document.getElementById("k-ajanlo-valasz");
  var ajanloKod = "";
  var ajanloIdozit = null;
  function forintK(n) { return Number(n).toLocaleString("hu-HU") + " Ft"; }
  async function ajanloEllenoriz() {
    var k = (ajanloMezo.value || "").trim().toUpperCase();
    ajanloKod = "";
    ajanloValasz.className = "kod-valasz";
    ajanloValasz.textContent = "";
    if (!k) return;
    try {
      var v = await fetch("${ALAP}/api/eskuvo/megrendeles?csomag=teljes&kod=" + encodeURIComponent(k));
      var j = await v.json();
      if (j.ervenyes && j.parKod) {
        ajanloKod = k;
        ajanloValasz.className = "kod-valasz jo";
        ajanloValasz.textContent = j.parKedvezmeny > 0
          ? "Rendben — a fizetés után " + forintK(j.parKedvezmeny) + "-ot visszaadunk a kártyátokra."
          : "Rendben — feljegyeztük, kitől jöttetek.";
      } else if (j.ervenyes) {
        ajanloValasz.className = "kod-valasz rossz";
        ajanloValasz.textContent = "Ez nem egy pár kódja. A kedvezménykódot a fizetési oldalon írjátok be.";
      } else {
        ajanloValasz.className = "kod-valasz rossz";
        ajanloValasz.textContent = j.hiba || "Ezt a kódot nem ismerjük fel.";
      }
    } catch (e) { /* ha nem érjük el, a fizetést nem tartjuk fel */ }
  }
  ajanloMezo.addEventListener("input", function () {
    clearTimeout(ajanloIdozit);
    ajanloIdozit = setTimeout(ajanloEllenoriz, 500);
  });

  /* Kedvezménykódot nem teszünk rá senkire magától: a kódot a Stripe
     fizetési oldalán maguk írják be (csak a Teljesnél van kódmező). */

  function visszaallit() {
    gomb.classList.remove("var");
    gomb.disabled = false;
    gomb.textContent = "Fizetés kártyával";
  }
  // Ha a Stripe-ról a Vissza gombbal jönnek, a lap a gyorsítótárból
  // töltődik be — a gomb ne maradjon „átirányítunk" állapotban.
  window.addEventListener("pageshow", visszaallit);

  gomb.addEventListener("click", async function () {
    hiba.textContent = "";
    if (!aszf.checked || !azonnali.checked) {
      hiba.textContent = !aszf.checked
        ? "Kérjük, fogadjátok el az ÁSZF-et és az adatkezelési tájékoztatót — enélkül nem indulhat a fizetés."
        : "Kérjük, jelöljétek be, hogy az oldal beállítását a fizetés után azonnal kezdhetjük.";
      (!aszf.checked ? aszf : azonnali).focus();
      return;
    }
    // Előfizetésnél a havi levonást kifejezetten tudomásul kell venni (2026-12-21)
    if (CSOMAG.melyik() !== "teljes" && !ismetlodo.checked) {
      hiba.textContent = "Kérjük, jelöljétek be, hogy tudjátok: az előfizetés díját havonta vonjuk le a kártyátokról.";
      ismetlodo.focus();
      return;
    }

    // Egy azonosító a fizetéshez. Nem személyes adat: véletlen szám, ami
    // a Stripe-ban is megjelenik a fizetés mellett. Ha a próbaoldalukról
    // jöttek (?oldal=…), az oldal neve is a végére kerül: így a menedzser
    // akkor is azt az oldalt élesíti, ha más e-mail-címmel fizetnek.
    var oldal = "";
    try { oldal = (new URLSearchParams(location.search).get("oldal") || "").toLowerCase(); } catch (err) { /* régi böngésző */ }
    if (!/^[a-z0-9-]{2,60}$/.test(oldal)) oldal = "";
    var azon = "esk-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10)
             + (oldal ? "-" + oldal : "");
    var csomag = CSOMAG.melyik();
    var ertek = CSOMAG.ar();

    gomb.classList.add("var");
    gomb.disabled = true;
    gomb.textContent = "Átirányítunk a fizetéshez…";

    // A vezérlőpult feljegyzi az elfogadást, és indítja a fizetést.
    // text/plain, hogy ne kelljen előzetes CORS-kérés.
    try {
      var v = await fetch("${ALAP}/api/eskuvo/fizetes", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          azon: azon, aszf: true, azonnali: true, aszf_valtozat: "${ASZF_VALTOZAT}",
          csomag: csomag, oldal: oldal, kod: csomag === "teljes" ? ajanloKod : "",
        }),
      });
      var j = await v.json().catch(function () { return {}; });
      if (!v.ok || !j.ok || !/^https:\\/\\/checkout\\.stripe\\.com\\//.test(String(j.url || ""))) {
        throw new Error(j.hiba || "A fizetést most nem sikerült elindítani.");
      }

      // A mérőnek (pixel.js) — ő dönti el, mérhet-e.
      try {
        window.dispatchEvent(new CustomEvent("eskuszom:fizetes", {
          detail: { ertek: ertek, azon: azon, kodos: false, csomag: csomag },
        }));
      } catch (err) { /* régi böngésző */ }

      setTimeout(function () { location.href = j.url; }, 250);
    } catch (err) {
      hiba.textContent = String(err.message || err)
        + " Ha nem megy, fizessetek átutalással (lent), vagy hívjatok: +36 20 408 7765.";
      visszaallit();
    }
  });

  // Aki átutalást keres (#atutalas), annak nyissuk ki
  if (location.hash === "#atutalas") document.getElementById("atutalas").open = true;
})();

/* ── átutalás ── */
(function () {
  var urlap = document.getElementById("rendeles");
  var gomb = document.getElementById("kuldes");
  var hiba = document.getElementById("hiba");
  var kodMezo = document.getElementById("kedvezmenykod");
  var kodValasz = document.getElementById("kod-valasz");
  var arOsszeg = document.getElementById("ar-osszeg");
  var arNev = document.getElementById("ar-nev");
  var arSugo = document.getElementById("ar-sugo");
  var datumMezo = document.getElementById("wedding_date");
  var surgosJelzes = document.getElementById("surgos-jelzes");
  var surgosFelar = 0;
  var kedvezmeny = 0;

  function forint(n) {
    // Magyarul a négyjegyű számot nem tagoljuk, ötjegyűtől igen
    return n.toLocaleString("hu-HU") + " Ft";
  }

  /* Az árat egy helyen számoljuk: a kedvezmény és a sürgősségi felár
     egyszerre is érvényes lehet, és nem írhatják felül egymást. */
  function arFrissit() {
    var alap = CSOMAG.ar();
    var vegso = alap - kedvezmeny + surgosFelar;
    arNev.textContent = CSOMAG.nev();
    arOsszeg.textContent = forint(vegso);
    var reszek = [];
    if (kedvezmeny > 0) reszek.push("kedvezmény −" + forint(kedvezmeny));
    if (surgosFelar > 0) reszek.push("sürgősségi felár +" + forint(surgosFelar));
    arSugo.textContent = reszek.length
      ? "Alapár " + forint(alap) + " · " + reszek.join(" · ")
      : "Egyszeri díj · nincs létszámkorlát";
  }

  // A kódmezőt nem töltjük ki magunktól (se a címből, se tárolóból):
  // kedvezménykódot senkire nem teszünk rá automatikusan, beírják, ha van.

  var kodIdozit = null;
  async function kodEllenoriz() {
    var k = (kodMezo.value || "").trim().toUpperCase();
    kodValasz.className = "kod-valasz";
    if (!k || CSOMAG.melyik() !== "teljes") {
      kodValasz.textContent = "";
      kedvezmeny = 0;
      arFrissit();
      return;
    }
    try {
      var v = await fetch("${ALAP}/api/eskuvo/megrendeles?csomag=teljes&kod=" + encodeURIComponent(k));
      var j = await v.json();
      if (CSOMAG.melyik() !== "teljes") return;
      if (j.ervenyes) {
        kodValasz.className = "kod-valasz jo";
        kodValasz.textContent = j.kedvezmeny > 0
          ? "Rendben — " + forint(j.kedvezmeny) + " kedvezmény."
          : (j.uzenet || "Rendben.");
        kedvezmeny = j.kedvezmeny;
      } else {
        kodValasz.className = "kod-valasz rossz";
        kodValasz.textContent = j.hiba || "Ezt a kódot nem ismerjük fel.";
        kedvezmeny = 0;
      }
      arFrissit();
    } catch (e) {
      // Ha nem érjük el, ne akadályozzuk a megrendelést — a szerver úgyis ellenőrzi
      kodValasz.textContent = "";
    }
  }
  /* A dátum alapján a szerver mondja meg, sürgős-e — nem az űrlap dönti el,
     hogy a felárat ne lehessen egy átírt mezővel megkerülni. */
  async function surgossegetNez() {
    var nap = datumMezo.value;
    if (!nap) {
      surgosFelar = 0;
      surgosJelzes.textContent = "";
      arFrissit();
      return;
    }
    try {
      var v = await fetch("${ALAP}/api/eskuvo/megrendeles?nap=" + encodeURIComponent(nap));
      var j = await v.json();
      surgosFelar = j.surgos ? j.felar : 0;
      if (j.surgos) {
        surgosJelzes.innerHTML =
          "<strong>Ez már nagyon közel van.</strong> " + j.hatarNap +
          " napon belüli esküvőnél azonnal nekiállunk, és nem tudjuk más elé sorolni — " +
          "ezért " + forint(j.felar) + " sürgősségi felárat számolunk. " +
          "Az oldalatok így is két napon belül él.";
      } else {
        surgosJelzes.textContent = "";
      }
    } catch (e) {
      // Ha nem érjük el, ne ijesszük meg őket — a szerver úgyis kiszámolja
      surgosFelar = 0;
      surgosJelzes.textContent = "";
    }
    arFrissit();
  }
  datumMezo.addEventListener("change", surgossegetNez);
  if (datumMezo.value) surgossegetNez();

  kodMezo.addEventListener("input", function () {
    clearTimeout(kodIdozit);
    kodIdozit = setTimeout(kodEllenoriz, 450);
  });
  if (kodMezo.value) kodEllenoriz();

  // Fizetési mód váltásakor: előfizetésnél a kódot eldobjuk (arra nincs kedvezmény)
  CSOMAG.figyel(function (c) {
    if (c !== "teljes") {
      kodMezo.value = "";
      kodValasz.textContent = "";
      kedvezmeny = 0;
      arFrissit();
    } else {
      kodEllenoriz();
    }
  });

  urlap.addEventListener("submit", async function (e) {
    e.preventDefault();
    hiba.textContent = "";
    gomb.disabled = true;
    gomb.textContent = "Küldjük…";

    var adat = {};
    new FormData(urlap).forEach(function (ertek, kulcs) { adat[kulcs] = ertek; });
    adat.csomag = CSOMAG.melyik();
    if (adat.csomag !== "teljes") adat.kedvezmenykod = "";
    adat.aszf = urlap.querySelector("[name=aszf]").checked ? "1" : "";
    adat.azonnali = urlap.querySelector("[name=azonnali]").checked ? "1" : "";

    try {
      var valasz = await fetch("${ALAP}/api/eskuvo/megrendeles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(adat),
      });
      var j = await valasz.json();
      if (!valasz.ok || !j.ok) throw new Error(j.hiba || "Most nem sikerült elküldeni.");
      window.location.href = "/megrendeles/" + j.token + "/";
    } catch (err) {
      hiba.textContent = String(err.message || err);
      gomb.disabled = false;
      gomb.textContent = "Megrendelés fizetési kötelezettséggel";
    }
  });
})();
</script>`,
  });
}

/* ═══════════════════════════════════════════════ az állapotlap ══ */

function sor(cimke, ertek, kiemelt) {
  return `<div class="utalas-sor${kiemelt ? " kiemelt" : ""}">
        <span class="cimke">${ki(cimke)}</span>
        <span class="ertek" id="m-${ki(cimke.toLowerCase().replace(/[^a-z]/g, ""))}">${ki(ertek)}</span>
        <button type="button" class="masol" data-ertek="${ki(ertek)}">Másolom</button>
      </div>`;
}

function allapotOldal(m, token) {
  const osszeg = Number(m.osszeg).toLocaleString("hu-HU") + " Ft";
  const fizetve = m.allapot === "fizetve";
  const jelezte = m.allapot === "jelezte" || fizetve;

  const lepes = (kesz, most, cim, szoveg, mikor) => `
        <div class="lepes${kesz ? " kesz" : most ? " most" : ""}">
          <span class="jel">${kesz ? "✓" : "•"}</span>
          <div class="szoveg">
            <strong>${ki(cim)}</strong>
            <p>${szoveg}</p>
            ${mikor ? `<div class="mikor">${ki(String(mikor).slice(0, 16))}</div>` : ""}
          </div>
        </div>`;

  return oldal({
    cim: "A megrendelésetek — Esküszöm",
    leiras: "A megrendelésetek állapota és az utalási adatok.",
    url: `https://eskuszom.hu/megrendeles/${token}/`,
    robots: "noindex, nofollow",
    fejlecek: `<style>${STILUS}</style>`,
    tartalom: `
<section class="vilagos">
  <div class="hatar">
    <div class="rendel">
      <div class="rendel-fej">
        <div class="folcim">${ki(m.par)}</div>
        <h1>${fizetve ? "Megérkezett. Köszönjük!" : "Már csak egy utalás."}</h1>
        <p class="vezeto">
          ${fizetve
            ? "Nálunk a labda: elkészítjük az oldalatokat, és két napon belül jelentkezünk a saját címetekkel meg egy belépővel."
            : "Ezekkel az adatokkal tudtok utalni. A közlemény a legfontosabb — abból tudjuk, hogy a ti esküvőtökről van szó."}
        </p>
      </div>

      ${fizetve ? "" : `
      <div class="doboz">
        <div class="csoport" style="margin-bottom:0">
          <h2>Utalási adatok</h2>
          <p class="halk">Bármelyiket egy kattintással másolhatjátok.</p>
          <div class="utalas">
            ${sor("Kedvezményezett", m.bank.nev)}
            ${sor("Bank", m.bank.bank)}
            ${sor("Számlaszám", m.bank.szamla)}
            ${sor("Összeg", osszeg)}
            ${Number(m.kedvezmeny) > 0 ? `<div class="utalas-sor kedvezmeny-sor">
              <span class="cimke">Kedvezmény</span>
              <span class="ertek">−${Number(m.kedvezmeny).toLocaleString("hu-HU")} Ft már levonva${m.kedvezmenykod ? ` (${ki(String(m.kedvezmenykod).toUpperCase())})` : ""}</span>
            </div>` : ""}
            ${Number(m.surgos) > 0 ? `<div class="utalas-sor surgos-sor">
              <span class="cimke">Sürgősségi felár</span>
              <span class="ertek">+${Number(m.surgos).toLocaleString("hu-HU")} Ft — mert három héten belül van</span>
            </div>` : ""}
            ${sor("Közlemény", m.ref, true)}
          </div>

          ${jelezte ? `
          <p style="margin-top:1.4rem">
            <span class="allapot-jel">Megkaptuk a jelzéseteket — nézzük a bankot.</span>
          </p>
          <p class="sugo" style="margin-top:.7rem">
            A jóváírás általában egy munkanap, hétvégén hosszabb is lehet.
            Amint megérkezett, e-mailben szólunk. Nektek addig nincs teendőtök.
          </p>` : `
          <button type="button" class="gomb gomb-fo kuldes" id="utaltam"
                  style="margin-top:1.6rem">
            Elutaltam
          </button>
          <p class="sugo" style="margin-top:.7rem;text-align:center">
            Nyomjátok meg, ha elindítottátok az utalást — így tudjuk, hogy számítsunk rá.
          </p>
          <div class="urlap-hiba" id="hiba"></div>`}
        </div>
      </div>`}

      <div class="doboz">
        <div class="lepesek">
          ${lepes(true, false, "Megrendeltétek",
                  (m.csomag === "teljes" ? "Egyben fizetve. " : m.csomag === "kezdo" ? "Kezdő csomag. " : "")
                  + "Az adataitok megvannak, a helyetek foglalva.", m.letrehozva)}
          ${lepes(jelezte, !jelezte, "Elutaljátok",
                  jelezte ? "Jeleztétek, hogy elindítottátok az utalást."
                          : `Utaljátok el a ${osszeg}-ot a fenti számlára, a közleménnyel.`,
                  m.jelezte)}
          ${lepes(fizetve, jelezte && !fizetve, "Megérkezik hozzánk",
                  fizetve ? "Megvan. Küldjük a számlát külön levélben."
                          : "Ellenőrizzük a jóváírást, és e-mailben visszaigazoljuk.",
                  m.fizetve)}
          ${lepes(false, fizetve, "Elkészítjük az oldalatokat",
                  "Két napon belül küldjük a saját címeteket és a belépőt.", null)}
        </div>
      </div>

      <p class="sugo" style="margin-top:1.4rem;text-align:center">
        Tegyétek el ezt a címet — bármikor megnézhetitek rajta, hol tart a dolog.
        Kérdés esetén elég válaszolni a visszaigazoló levelünkre.
      </p>
    </div>
  </div>
</section>

<script>
(function () {
  document.querySelectorAll(".masol").forEach(function (g) {
    g.addEventListener("click", function () {
      navigator.clipboard.writeText(g.dataset.ertek).then(function () {
        var elozo = g.textContent;
        g.textContent = "Másolva";
        setTimeout(function () { g.textContent = elozo; }, 1600);
      });
    });
  });

  var gomb = document.getElementById("utaltam");
  if (!gomb) return;
  var hiba = document.getElementById("hiba");

  gomb.addEventListener("click", async function () {
    gomb.disabled = true;
    gomb.textContent = "Rögzítjük…";
    try {
      var valasz = await fetch(
        "${ALAP}/api/eskuvo/megrendeles?utaltam=1&token=" + encodeURIComponent("${token}"),
        { method: "POST" });
      var j = await valasz.json();
      if (!valasz.ok || !j.ok) throw new Error(j.hiba || "Most nem sikerült.");
      window.location.reload();
    } catch (err) {
      hiba.textContent = String(err.message || err);
      gomb.disabled = false;
      gomb.textContent = "Elutaltam";
    }
  });
})();
</script>`,
  });
}

/* ══════════════════════════════════════════════════ útvonalak ══ */

export async function onRequest({ params, request }) {
  const reszek = (params.ut ?? []).filter(Boolean);

  // A megrendelő űrlap. A régi szervezői link az ajánlatkérőre visz:
  // a cégeknek nincs kiírt ár.
  if (reszek.length === 0) {
    const kerdes = new URL(request.url).searchParams;
    if (kerdes.get("tipus") === "szervezo") {
      return Response.redirect(new URL("/eskuvoszervezoknek/#ajanlat", request.url), 302);
    }
    const arak = await arakLekeres();
    return new Response(urlapOldal(arak, kerdes), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (reszek.length > 1) return hibaOldal("Ilyen cím nincs.", 404);

  const token = reszek[0];
  try {
    const v = await fetch(
      `${ALAP}/api/eskuvo/megrendeles?token=${encodeURIComponent(token)}`,
      { headers: { Accept: "application/json" } },
    );
    if (v.status === 404) {
      return hibaOldal("Ez a megrendelés nincs meg. Lehet, hogy elírás csúszott a címbe.", 404);
    }
    if (!v.ok) throw new Error(String(v.status));
    const j = await v.json();
    if (!j?.megrendeles) throw new Error("ures");

    return new Response(allapotOldal(j.megrendeles, token), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch {
    return hibaOldal("Most nem érjük el a megrendelést. Próbáljátok pár perc múlva.", 503);
  }
}
