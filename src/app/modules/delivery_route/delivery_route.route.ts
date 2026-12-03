import { Router } from "express";
import validateRequest from "../../middlewares/validateRequest";
import { DeliveryRouteControllers } from "./delivery_route.controller";
import { deliveryQuoteZodSchema } from "./delivery_route.validation";

const router = Router();

/**
 * @swagger
 * /delivery-quote:
 *   get:
 *     tags: [Delivery quote]
 *     summary: How a store's parcel reaches a town, and its price (public)
 *     description: |
 *       From a store (`vendorId`) or a town (`fromTownId`, the team's route test) to the customer's
 *       town. `lat`/`lng` (the delivery address) check the home delivery distance and price a
 *       delivery inside a town. Options: `home` (when a moto can bring it to the door) and/or
 *       `pickup_point` (collected in `pickupTown`), or `pickup_store` (same town without motos).
 *       Errors: `NO_ROUTE_TO_TOWN {town}`, `STORE_TOWN_UNKNOWN {store}`, `TOWN_UNAVAILABLE`.
 *     parameters:
 *       - { in: query, name: vendorId, schema: { type: string } }
 *       - { in: query, name: fromTownId, schema: { type: string } }
 *       - { in: query, name: townId, required: true, schema: { type: string } }
 *       - { in: query, name: lat, schema: { type: number } }
 *       - { in: query, name: lng, schema: { type: number } }
 *     responses:
 *       200:
 *         description: "{ from: { _id, name }, to: { _id, name, homeDelivery }, options: [{ receive, towns: [name], steps: [{ kind: moto|car, from, to, fee }], total, estimatedHours?, pickupTown?, shortened, approximate?, distanceKm? }] }"
 */
router.get("/", validateRequest(deliveryQuoteZodSchema), DeliveryRouteControllers.quote);

export const DeliveryRouteRoutes = router;
