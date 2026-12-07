// A főoldal statikus, de az ár benne a vezérlőpultból jön.
// Lásd: _kozos.js → statikusArakkal
//
// 2026-12-07 óta a hirdetésből érkezőket NEM küldjük külön landolóra (a régi
// /fb20/ és /fb40/ kuponos oldal megszűnt): ők is a főoldalt látják.
import { statikusArakkal } from "./_kozos.js";

export const onRequest = statikusArakkal;
