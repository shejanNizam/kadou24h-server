import { GuineaRegion, TownKind } from "../app/modules/town/town.interface";
import { REFERENCE_TOWNS } from "../app/modules/town/town.reference";
import { townKey } from "../app/modules/town/town.utils";

describe("townKey", () => {
  it("ignores accents, case and punctuation", () => {
    expect(townKey("N'Zérékoré")).toBe("nzerekore");
    expect(townKey("  LABÉ ")).toBe("labe");
    expect(townKey("Guéckédou")).toBe(townKey("gueckedou"));
  });
});

describe("REFERENCE_TOWNS (regions + prefectures of Guinea)", () => {
  it("has one capital per region and 33 prefectures with Conakry", () => {
    const capitals = REFERENCE_TOWNS.filter((t) => t.kind === TownKind.region_capital);
    expect(capitals).toHaveLength(8);
    expect(new Set(capitals.map((t) => t.region))).toEqual(new Set(Object.values(GuineaRegion)));
    // 33 prefectures + the special zone of Conakry
    expect(REFERENCE_TOWNS).toHaveLength(34);
  });

  it("matches the client's example: Labé region has 5 prefectures", () => {
    const labe = REFERENCE_TOWNS.filter((t) => t.region === GuineaRegion.labe).map((t) => t.name);
    expect(labe.sort()).toEqual(["Koubia", "Labé", "Lélouma", "Mali", "Tougué"]);
  });

  it("has no duplicate names in a region, and every centre is in Guinea", () => {
    const keys = REFERENCE_TOWNS.map((t) => `${t.region}|${townKey(t.name)}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of REFERENCE_TOWNS) {
      expect(t.lat).toBeGreaterThan(7);
      expect(t.lat).toBeLessThan(12.8);
      expect(t.lng).toBeGreaterThan(-15.1);
      expect(t.lng).toBeLessThan(-7.6);
    }
  });
});
