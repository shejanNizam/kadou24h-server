import { findCarPath, PlanInput, PlanLink, planRoute, PlanTown } from "../app/modules/delivery_route/delivery_route.planner";

// The client's examples (2026-12-03): Conakry and Labé are capitals with motos, Koubia and Mali
// are prefectures of the Labé region without motos.
const conakry: PlanTown = { id: "conakry", name: "Conakry", homeDelivery: true };
const labe: PlanTown = { id: "labe", name: "Labé", homeDelivery: true };
const koubia: PlanTown = { id: "koubia", name: "Koubia", homeDelivery: false };
const mali: PlanTown = { id: "mali", name: "Mali", homeDelivery: false };
const kankan: PlanTown = { id: "kankan", name: "Kankan", homeDelivery: true };

const links: PlanLink[] = [
  { a: "conakry", b: "labe", price: 40000, hours: 10 },
  { a: "koubia", b: "labe", price: 15000, hours: 3 },
  { a: "labe", b: "mali", price: 15000, hours: 4 },
];
const fees = { firstMile: 10000, lastMile: 10000 };

const plan = (from: PlanTown, to: PlanTown, extra: Partial<PlanInput> = {}) =>
  planRoute({ from, to, links, receive: "home", homeDeliveryKm: 10, fees, ...extra });

const kinds = (p: ReturnType<typeof planRoute>) => (p.type === "route" ? p.steps.map((s) => s.kind) : []);

describe("planRoute: same town", () => {
  it("moto town: local delivery", () => {
    expect(plan(conakry, conakry)).toEqual({ type: "local" });
  });

  it("town without motos: collect at the store, free", () => {
    const p = plan(koubia, koubia);
    expect(p).toMatchObject({ type: "route", receive: "pickup_store", steps: [], total: 0, homeAvailable: false });
  });
});

describe("planRoute: the client's examples", () => {
  it("Conakry → Labé, home: moto, car, moto to the door", () => {
    const p = plan(conakry, labe);
    expect(kinds(p)).toEqual(["moto", "car", "moto"]);
    expect(p).toMatchObject({ receive: "home", total: 60000, estimatedHours: 10, townIds: ["conakry", "labe"], homeAvailable: true });
  });

  it("Conakry → Labé, pickup: no last moto", () => {
    const p = plan(conakry, labe, { receive: "pickup" });
    expect(kinds(p)).toEqual(["moto", "car"]);
    expect(p).toMatchObject({ receive: "pickup_point", total: 50000, endTownId: "labe", homeAvailable: true });
  });

  it("Conakry → Koubia: moto, car to Labé, car to Koubia, collected in Koubia", () => {
    const p = plan(conakry, koubia);
    expect(kinds(p)).toEqual(["moto", "car", "car"]);
    expect(p).toMatchObject({ receive: "pickup_point", endTownId: "koubia", total: 65000, estimatedHours: 13, shortened: false, homeAvailable: false });
    expect(p.type === "route" && p.townIds).toEqual(["conakry", "labe", "koubia"]);
  });

  it("Koubia → Conakry, home: the store brings it, two cars, moto to the door", () => {
    const p = plan(koubia, conakry);
    expect(kinds(p)).toEqual(["car", "car", "moto"]);
    expect(p).toMatchObject({ receive: "home", total: 65000, endTownId: "conakry" });
  });

  it("Koubia → Mali (no direct car): through Labé, collected in Mali", () => {
    const p = plan(koubia, mali);
    expect(kinds(p)).toEqual(["car", "car"]);
    expect(p).toMatchObject({ receive: "pickup_point", endTownId: "mali", total: 30000, townIds: ["koubia", "labe", "mali"] });
  });
});

describe("planRoute: limits", () => {
  it("an address far from the town centre is collected, not delivered", () => {
    const p = plan(conakry, labe, { addressKm: 15 });
    expect(p).toMatchObject({ receive: "pickup_point", homeAvailable: false });
    expect(plan(conakry, labe, { addressKm: 9.5 })).toMatchObject({ receive: "home" });
  });

  it("more than 3 steps: collected at the last town reachable", () => {
    // Conakry → Labé → Koubia → Kankan: moto + 3 cars is too long
    const long = [...links, { a: "koubia", b: "kankan", price: 20000 }];
    const p = plan(conakry, kankan, { links: long });
    expect(kinds(p)).toEqual(["moto", "car", "car"]);
    expect(p).toMatchObject({ receive: "pickup_point", endTownId: "koubia", shortened: true, homeAvailable: false });
  });

  it("no car path at all", () => {
    expect(plan(conakry, kankan)).toEqual({ type: "none" });
  });
});

describe("findCarPath", () => {
  it("prefers fewer cars over a cheaper path", () => {
    const path = findCarPath("conakry", "mali", [...links, { a: "conakry", b: "mali", price: 90000 }]);
    expect(path?.map((leg) => leg.to)).toEqual(["mali"]);
  });

  it("with as many cars, takes the cheapest", () => {
    const path = findCarPath("conakry", "mali", [
      { a: "conakry", b: "labe", price: 40000 },
      { a: "labe", b: "mali", price: 15000 },
      { a: "conakry", b: "koubia", price: 30000 },
      { a: "koubia", b: "mali", price: 10000 },
    ]);
    expect(path?.map((leg) => leg.to)).toEqual(["koubia", "mali"]);
  });

  it("works both ways with the same price", () => {
    const there = findCarPath("conakry", "labe", links);
    const back = findCarPath("labe", "conakry", links);
    expect(there?.[0].price).toBe(back?.[0].price);
  });
});
