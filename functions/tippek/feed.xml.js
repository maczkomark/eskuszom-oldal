// A cikkek RSS-hírfolyama (2026-12-22).
//
// A Google sitemapként is elfogadja (a robots.txt hivatkozik rá), és gyakrabban
// olvassa, mint a sitemapet — így az új cikkeket hamarabb megtalálja. Mindig
// frissen készül: a vezérlőpult cikkei + a Soro-archívum, mint a sitemap-tippek.xml.
import { ALAP, ki, soroLista } from "../_kozos.js";

async function sajat() {
  try {
    const v = await fetch(`${ALAP}/api/eskuvo/cikkek`, {
      headers: { Accept: "application/json" },
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    if (!v.ok) return [];
    const j = await v.json();
    return (Array.isArray(j?.cikkek) ? j.cikkek : []).map((c) => ({
      slug: c.slug, cim: c.title, leiras: c.lead, mikor: String(c.created_at ?? ""),
    }));
  } catch { return []; }
}

function rfc822(s) {
  const t = String(s ?? "").trim();
  const d = new Date(/^\d{4}-\d{2}-\d{2} \d/.test(t) ? t.replace(" ", "T") + "Z" : t);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function onRequest() {
  const [a, b] = await Promise.all([
    sajat(),
    soroLista().then((l) => l.map((x) => ({ slug: x.slug, cim: x.title, leiras: x.excerpt, mikor: x.isoDate }))),
  ]);
  const latott = new Set();
  const cikkek = [...a, ...b]
    .filter((c) => c.slug && c.cim && !latott.has(c.slug) && latott.add(c.slug))
    .map((c) => ({ ...c, d: rfc822(c.mikor) }))
    .sort((x, y) => (y.d?.getTime() ?? 0) - (x.d?.getTime() ?? 0));

  const elemek = cikkek.map((c) => {
    const link = `https://eskuszom.hu/tippek/${ki(c.slug)}/`;
    return `    <item>
      <title>${ki(c.cim)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>${c.d ? `
      <pubDate>${c.d.toUTCString()}</pubDate>` : ""}
      <description>${ki(c.leiras ?? "")}</description>
    </item>`;
  }).join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Esküszöm – tippek esküvőszervezéshez</title>
    <link>https://eskuszom.hu/tippek/</link>
    <atom:link href="https://eskuszom.hu/tippek/feed.xml" rel="self" type="application/rss+xml"/>
    <description>Esküvői weboldal, meghívó, vendéglista, ültetésrend — gyakorlati tippek pároknak.</description>
    <language>hu</language>${cikkek[0]?.d ? `
    <lastBuildDate>${cikkek[0].d.toUTCString()}</lastBuildDate>` : ""}
${elemek}
  </channel>
</rss>
`;
  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=600",
    },
  });
}
