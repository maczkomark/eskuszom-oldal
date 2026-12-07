// A régi Meta-hirdetési landolók (/fb/, /fb20/, /fb40/) — 2026-12-07 óta
// nincsenek. Kuponos ígéretet a weben nem teszünk, és két csomag van, ezért
// a régi hirdetési linkek a főoldalra visznek, a címkéikkel (utm_*, fbclid)
// együtt, hogy a mérés megmaradjon.
export function fbAtiranyit(context) {
  const url = new URL(context.request.url);
  return new Response(null, {
    status: 302,
    headers: { Location: `/${url.search}`, "Cache-Control": "no-store" },
  });
}
