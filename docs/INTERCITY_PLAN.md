# Delivery to another town: plan v2 (towns, car links, max 3 steps)

Status: **approved by the user 2026-12-03. Steps 1 (towns), 2 (car links, departure points, route rule, quote) 3 (checkout, order route, legs) 4 (car driver: town routes, "Arrivé", reminders, waiting list) and 5 (cleanup) built**. Collecting at the store (same town without motos) still waits for the client (§9 question 2). Written 2026-12-03 from the client's messages of 2026-12-02/03.
Points marked **[default]** are our recommendation, built so they can be changed in the admin; the client
has not answered them yet. Points marked **[waits for client]** are not built until he answers.

## 1. What the client wants (summary)

- The customer chooses nothing about the route: the app knows the store's town and the customer's town.
- Towns = the 8 regions and 33 prefectures at the start; sub-prefectures can be added later.
- Maximum 3 steps: moto to the departure point → car between towns → moto to the door **or** a second car further.
- If no car goes directly, the parcel goes through the regional capital (hub).
- Moto home delivery only where motos exist (regional capitals at the start), within 10 km (admin setting). Everywhere else the customer collects the parcel; the driver writes in the chat where to meet.
- More than 3 steps: the customer collects at the last town that can be reached.
- Fixed price, the same both ways, shown and paid before ordering. The customer never sees station names, only towns.
- Station GPS is not reliable: GPS is used only for the 10 km home delivery limit.
- The car driver is checked once, carries several parcels from several stores (one code per parcel), presses "Arrived" once.
- No hold time in the app.

## 2. Today (what changes)

| Today                                                                                  | Problem                                       | v2                                                                |
| -------------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------- |
| Customer picks `deliveryType` (local / intercity / station_pickup) for the whole order | Doesn't know where products are; mixed orders | Server decides per store part                                     |
| Customer picks the destination station from a list                                     | 300+ places, names change                     | Customer's town comes from the address                            |
| `TransitStation` with exact GPS, nearest to the store                                  | Stations move; named after destinations       | `DeparturePoint` per town and destination, internal, GPS optional |
| `DeliveryRate` per station pair                                                        | Too many pairs                                | Price per **direct car link**, the route price is the sum         |
| `address.city` / `vendor.address.city` free text                                       | Can't match routes                            | `townId` from the admin list                                      |
| Always 3 legs (moto, bus, moto) or 2                                                   | No hub, no "car + car"                        | 1 to 3 legs built from the route                                  |

## 3. Data model (server)

**Town** (`town` module, new)

- `name`, `region` (one of the 8), `kind`: `region_capital | prefecture | sub_prefecture`
- `parentTownId`: a sub-prefecture's prefecture (same region). No hub field: the route search uses the car links, so a regional capital is a hub because its links make it one.
- `center`: approximate GeoPoint, used **only** for the home delivery distance.
- `homeDelivery: boolean`: motos deliver to the door here. **[default]** on for the 8 capitals (Conakry included).
- `isActive`.

**CarLink** (`car_link`, new): a direct car between two towns.

- `townA`, `townB` (stored sorted, unique pair), `price` (GNF, car only), `estimatedHours`, `isActive`.
- Same price both ways (client).

**DeparturePoint** (`departure_point`, new; internal, never shown to customers)

- `townId`, `toTownId` ("in Boké, the cars for Conakry leave from…"), `name`, `landmark`, `location` (optional), `isActive`.
- Shown to the store's moto rider, the car driver and the team only.

**Settings `intercity`** (existing block, extended)

- `firstMileFee`, `lastMileFee` (exist, 10 000 each): the moto steps, added to the route price.
- `homeDeliveryKm` (new, default 10; replaces `maxAddressKm` 30).
- `maxSteps` (fixed 3, not a setting).
- `pickupReminderDays` (new, default 3) **[default]**.

**Addresses and stores**: `townId` on the user address and on the vendor address. The free-text `city` stays for display and history.

**Sub-order snapshot** (`route`, replaces `legFees` + station names for new orders)

```
route: {
  receive: "home" | "pickup_point" | "pickup_store",
  towns: ["Conakry", "Labé", "Koubia"],          // what the customer sees
  steps: [{ kind: "moto" | "car", fromTownId, toTownId, fee, departurePoint? }],
  estimatedHours, total
}
```

Old orders keep `destinationStationId` / `legFees` and are read as before.

## 4. The route rule (one pure function, unit-tested)

Input: store town, customer town, address position, customer's choice (home / pickup).

1. **Same town**
   - Moto town → today's local moto delivery.
   - No moto → **[default]** collect at the store (`pickup_store`, no leg, free).
2. **Different towns**: find the car path with the fewest cars, then the cheapest, using active CarLinks
   (direct, or through hubs).
   - First step: moto to the departure point **if** the store's town has motos; otherwise **[default]** the store brings the parcel itself (no step counted).
   - Last step: moto to the door if the customer chose home, their town has motos and the address is within `homeDeliveryKm` of the town center; otherwise collect.
   - Total steps (motos + cars) ≤ 3. Too long: stop at the last town reachable within 3 steps, `receive = pickup_point`, and the summary says "Retrait à Labé" **before payment**.
   - No car path at all → "Pas encore de livraison vers {ville}" (the item can't be ordered to that address).
3. Price = sum of the step fees. Shown per store part.

Examples (Labé and Conakry capitals, Koubia prefecture of Labé):
| Store → customer | Steps | Receive |
|---|---|---|
| Conakry → Labé (home) | moto, car, moto | door |
| Conakry → Koubia | moto, car Conakry–Labé, car Labé–Koubia | pickup Koubia |
| Koubia → Conakry (home) | store brings it, car Koubia–Labé, car Labé–Conakry, moto | door |
| Koubia → Mali (no direct car) | store brings it, car Koubia–Labé, car Labé–Mali | pickup Mali |

## 5. API changes

- Built: `GET /towns`, `GET /towns/nearest`, admin `GET /towns/admin`, `POST /towns`, `PATCH /towns/:id`, `POST /towns/import-reference`; admin `/car-links` and `/departure-points` (CRUD); `GET /delivery-quote` (route rule in `delivery_route/delivery_route.planner.ts`, unit tests `src/__tests__/delivery_route.test.ts`).
- Admin import of the reference list of regions + 33 prefectures (a button; nothing is seeded automatically).
- Built as `GET /delivery-quote?vendorId=&townId=&lat=&lng=` (public; `fromTownId` instead of `vendorId` for the team's route test): for the product page ("Livraison vers Labé : 45 000 GNF, 2–3 jours").
- Built (step 3): `checkout-summary` / `POST /orders`: `deliveryType` + `destinationStationId` replaced by `receive: "home" | "pickup"` (asked once). The answer has one line per store: towns, steps, fee, time, `receive`, and whether home delivery is possible. Old fields still accepted for old app versions until the OTA is out, then removed.
- Addresses: `townId` required for new addresses; an old address without it can be used locally but an order to another town asks to complete it (like the quartier rule).

## 6. Delivery legs and the car driver

- Legs are built from `route.steps`: 1 to 3 legs, kinds `local / first_mile / line_haul / last_mile` (existing enum; a second car is another `line_haul`).
- Store with no moto: leg 1 is the car, picked up at the departure point; the store gives it with the pickup code.
- Built (step 3): legs from `route.steps`, one per step; only the leg to the customer collects COD cash; the customer's code is the last leg's handover PIN. Collecting at the store (`pickup_store`) is refused at checkout (`STORE_PICKUP_UNAVAILABLE`) until step 4.
- Change of car at the hub: **[waits for client]** default plan = the first driver hands it to the next driver with the code (existing station handover).
- Car driver (existing `transit` partner, KYC by the team = "checked once"):
  - his routes become town pairs;
  - he can hold several parcels at once (no active-delivery cap for car legs);
  - `POST /deliveries/arrived { townId }`: one tap marks all his parcels for that town as arrived → customers notified ("Votre colis est arrivé à Koubia, le chauffeur va vous écrire"), last moto legs / next car legs opened;
  - the customer gives their code (existing handover PIN) to collect.
- Chat driver ↔ customer: the existing per-delivery chat (no phone shown).
- No hold time. **[default]** A parcel not collected after `pickupReminderDays`: reminder to the customer, and it appears in the admin "parcels waiting" list. Nothing is cancelled.

## 7. App and dashboard

**App**

- Address form: searchable town picker, suggested from the GPS pin (nearest town center).
- Vendor store address: town picker.
- Product page: "Livraison vers {ville}" quote.
- Cart: store town on each store group.
- Checkout: no station picker; one choice "À domicile / Je récupère" with prices; one line per store (towns + price + time); "Retrait à {ville}" when needed.
- Order / tracking: steps by town; pickup code and "Le chauffeur vous écrira".
- Driver: parcels grouped by destination town, one "Arrivé à {ville}" button.

**Dashboard**

- Towns, Car links, Departure points pages; intercity settings; "parcels waiting" list.
- Old Stations and station-pair rates pages: hidden for new data, kept read-only for old orders.

## 8. Build order (each step tested before the next)

1. **Towns**: model, admin pages, reference import, `townId` on addresses and stores, app pickers.
2. **Car links + departure points + route rule + quote**: unit tests on the route function (all §4 examples).
3. **Checkout + order snapshot + legs**: server, app checkout / product / cart; e2e.
4. **Car driver**: several parcels, "Arrived", pickup by code, chat, reminders (after the client's answer on the hub change).
5. **Cleanup** (built 2026-12-04): dashboard Stations page off the menu and read-only, station-pair prices read-only (moto prices inside a town stay), `maxAddressKm` off the settings form; the app no longer loads stations; docs.
6. **Later, once every phone has the OTA:** remove the old checkout path on the server (`deliveryType` local / intercity / station_pickup + `destinationStationId`, station-pair rates, `maxAddressKm`, public `GET /transit-stations`). Old orders keep their legs and are read as before.

## 9. Open questions for the client

1. Change of car at the hub: driver to driver with the code, or a moto between two stations?
2. Same town without motos: collect at the store?
3. Store in a town without motos: the store brings the parcel to the departure point?
4. Home delivery price: route + one fixed fee (admin), OK?
5. Reminder after N days for uncollected parcels, OK?
6. The first car links with prices and times; the official list of towns (we prepare the regions + 33 prefectures, he checks the names).
