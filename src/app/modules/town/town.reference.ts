import { GuineaRegion, TownKind } from "./town.interface";

interface ReferenceTown {
  name: string;
  region: GuineaRegion;
  kind: TownKind;
  lat: number;
  lng: number;
}

const R = GuineaRegion;
const capital = (name: string, region: GuineaRegion, lat: number, lng: number): ReferenceTown => ({
  name,
  region,
  kind: TownKind.region_capital,
  lat,
  lng,
});
const prefecture = (name: string, region: GuineaRegion, lat: number, lng: number): ReferenceTown => ({
  name,
  region,
  kind: TownKind.prefecture,
  lat,
  lng,
});

/**
 * Starting list for the admin's "import" button (client, 2026-12-03): the 8 regional capitals
 * and the other prefectures of Guinea. Nothing is written to a database until an admin imports
 * it; the team checks the names and moves a centre if needed. Centres are approximate on
 * purpose (they only measure the home delivery distance).
 */
export const REFERENCE_TOWNS: ReferenceTown[] = [
  capital("Conakry", R.conakry, 9.537, -13.6785),

  capital("Boké", R.boke, 10.9409, -14.2967),
  prefecture("Boffa", R.boke, 10.1808, -14.0392),
  prefecture("Fria", R.boke, 10.3672, -13.5843),
  prefecture("Gaoual", R.boke, 11.7536, -13.2003),
  prefecture("Koundara", R.boke, 12.4833, -13.3),

  capital("Kindia", R.kindia, 10.0569, -12.8658),
  prefecture("Coyah", R.kindia, 9.7069, -13.3878),
  prefecture("Dubréka", R.kindia, 9.7906, -13.5147),
  prefecture("Forécariah", R.kindia, 9.43, -13.088),
  prefecture("Télimélé", R.kindia, 10.905, -13.043),

  capital("Mamou", R.mamou, 10.3755, -12.0915),
  prefecture("Dalaba", R.mamou, 10.6868, -12.249),
  prefecture("Pita", R.mamou, 11.056, -12.396),

  capital("Labé", R.labe, 11.3182, -12.2833),
  prefecture("Koubia", R.labe, 11.58, -11.89),
  prefecture("Lélouma", R.labe, 11.45, -12.7),
  prefecture("Mali", R.labe, 12.08, -12.3),
  prefecture("Tougué", R.labe, 11.444, -11.664),

  capital("Faranah", R.faranah, 10.0404, -10.7434),
  prefecture("Dabola", R.faranah, 10.75, -11.1167),
  prefecture("Dinguiraye", R.faranah, 11.3, -10.7167),
  prefecture("Kissidougou", R.faranah, 9.1848, -10.0999),

  capital("Kankan", R.kankan, 10.3854, -9.3057),
  prefecture("Kérouané", R.kankan, 9.27, -9.01),
  prefecture("Kouroussa", R.kankan, 10.653, -9.883),
  prefecture("Mandiana", R.kankan, 10.63, -8.69),
  prefecture("Siguiri", R.kankan, 11.4228, -9.1685),

  capital("N'Zérékoré", R.nzerekore, 7.7562, -8.8179),
  prefecture("Beyla", R.nzerekore, 8.687, -8.657),
  prefecture("Guéckédou", R.nzerekore, 8.565, -10.133),
  prefecture("Lola", R.nzerekore, 7.802, -8.533),
  prefecture("Macenta", R.nzerekore, 8.544, -9.472),
  prefecture("Yomou", R.nzerekore, 7.566, -9.253),
];
