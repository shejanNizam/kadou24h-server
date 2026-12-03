/**
 * The route rule of delivery to another town (docs/INTERCITY_PLAN.md §4, client 2026-12-03).
 * Pure: no database, so every case is unit-tested. The service loads the towns, car links and
 * settings and calls planRoute.
 *
 * - Same town: a moto delivers (priced by distance by the caller), or, in a town without motos,
 *   the customer collects at the store.
 * - Different towns: the car path with the fewest cars, then the cheapest. A moto takes the
 *   parcel to the departure point when the store's town has motos (else the store brings it),
 *   and a moto delivers to the door when the customer asked for it and their town has motos.
 * - At most 3 steps (motos + cars). A longer path stops at the last town reachable in 3 steps,
 *   where the customer collects the parcel.
 */

export const MAX_STEPS = 3;

export interface PlanTown {
  id: string;
  name: string;
  /** Motos deliver to the door here */
  homeDelivery: boolean;
}

export interface PlanLink {
  a: string;
  b: string;
  price: number;
  hours?: number;
}

export type ReceiveChoice = "home" | "pickup";

/** How the customer gets the parcel */
export type Receive = "home" | "pickup_point" | "pickup_store";

export interface PlanStep {
  kind: "moto" | "car";
  fromTownId: string;
  toTownId: string;
  fee: number;
  hours?: number;
}

export interface PlanInput {
  from: PlanTown;
  to: PlanTown;
  links: PlanLink[];
  receive: ReceiveChoice;
  /** Distance from the delivery address to the centre of its town; unknown = close enough */
  addressKm?: number;
  homeDeliveryKm: number;
  fees: { firstMile: number; lastMile: number };
}

export type RoutePlan =
  /** Same town with motos: today's local delivery, priced by distance */
  | { type: "local" }
  | {
      type: "route";
      receive: Receive;
      /** The towns the parcel goes through, store town first */
      townIds: string[];
      steps: PlanStep[];
      total: number;
      estimatedHours?: number;
      /** Where the customer gets the parcel */
      endTownId: string;
      /** The path was longer than 3 steps: the customer collects before their town */
      shortened: boolean;
      /** Choosing "home" would bring it to the door */
      homeAvailable: boolean;
    }
  /** No car goes there yet, even through other towns */
  | { type: "none" };

interface CarLeg {
  from: string;
  to: string;
  price: number;
  hours?: number;
}

/** The car path with the fewest cars, then the cheapest (Dijkstra on [cars, price]). */
export const findCarPath = (fromId: string, toId: string, links: PlanLink[]): CarLeg[] | null => {
  const next = new Map<string, CarLeg[]>();
  const add = (leg: CarLeg) => next.set(leg.from, [...(next.get(leg.from) ?? []), leg]);
  for (const link of links) {
    if (link.a === link.b) continue;
    add({ from: link.a, to: link.b, price: link.price, hours: link.hours });
    add({ from: link.b, to: link.a, price: link.price, hours: link.hours });
  }

  const best = new Map<string, { cars: number; price: number; via?: CarLeg }>([[fromId, { cars: 0, price: 0 }]]);
  const done = new Set<string>();
  const better = (a: { cars: number; price: number }, b: { cars: number; price: number }) =>
    a.cars < b.cars || (a.cars === b.cars && a.price < b.price);

  for (;;) {
    let current: string | undefined;
    for (const [id, cost] of best) {
      if (!done.has(id) && (current === undefined || better(cost, best.get(current)!))) current = id;
    }
    if (current === undefined) return null;
    if (current === toId) break;
    done.add(current);
    const here = best.get(current)!;
    for (const leg of next.get(current) ?? []) {
      if (done.has(leg.to)) continue;
      const cost = { cars: here.cars + 1, price: here.price + leg.price };
      const known = best.get(leg.to);
      if (!known || better(cost, known)) best.set(leg.to, { ...cost, via: leg });
    }
  }

  const path: CarLeg[] = [];
  for (let at = toId; at !== fromId; ) {
    const leg = best.get(at)!.via!;
    path.unshift(leg);
    at = leg.from;
  }
  return path;
};

export const planRoute = (input: PlanInput): RoutePlan => {
  const { from, to, fees } = input;

  if (from.id === to.id) {
    if (from.homeDelivery) return { type: "local" };
    // No motos in this town: the customer collects at the store (no step, free)
    return {
      type: "route",
      receive: "pickup_store",
      townIds: [from.id],
      steps: [],
      total: 0,
      endTownId: from.id,
      shortened: false,
      homeAvailable: false,
    };
  }

  const path = findCarPath(from.id, to.id, input.links);
  if (!path) return { type: "none" };

  // A store in a town without motos brings the parcel to the departure point itself
  const firstMoto = from.homeDelivery;
  const maxCars = MAX_STEPS - (firstMoto ? 1 : 0);
  const shortened = path.length > maxCars;
  const cars = shortened ? path.slice(0, maxCars) : path;
  const endTownId = cars[cars.length - 1].to;

  const closeEnough = input.addressKm === undefined || input.addressKm <= input.homeDeliveryKm;
  const stepsBeforeDoor = (firstMoto ? 1 : 0) + cars.length;
  const homeAvailable = !shortened && to.homeDelivery && closeEnough && stepsBeforeDoor < MAX_STEPS;
  const toDoor = input.receive === "home" && homeAvailable;

  const steps: PlanStep[] = [
    ...(firstMoto ? [{ kind: "moto" as const, fromTownId: from.id, toTownId: from.id, fee: fees.firstMile }] : []),
    ...cars.map((leg) => ({ kind: "car" as const, fromTownId: leg.from, toTownId: leg.to, fee: leg.price, hours: leg.hours })),
    ...(toDoor ? [{ kind: "moto" as const, fromTownId: to.id, toTownId: to.id, fee: fees.lastMile }] : []),
  ];
  const hours = cars.filter((leg) => leg.hours !== undefined).map((leg) => leg.hours as number);

  return {
    type: "route",
    receive: toDoor ? "home" : "pickup_point",
    townIds: [from.id, ...cars.map((leg) => leg.to)],
    steps,
    total: steps.reduce((sum, step) => sum + step.fee, 0),
    estimatedHours: hours.length ? hours.reduce((a, b) => a + b, 0) : undefined,
    endTownId,
    shortened,
    homeAvailable,
  };
};
