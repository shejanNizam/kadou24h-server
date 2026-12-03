import { Router } from "express";
import { checkAuth } from "../../middlewares/checkAuth";
import validateRequest from "../../middlewares/validateRequest";
import { ADMIN_ROLES, UserRole } from "../user/user.interface";
import { TownControllers } from "./town.controller";
import { createTownZodSchema, nearestTownZodSchema, updateTownZodSchema } from "./town.validation";

const router = Router();
const manageRoles = [UserRole.admin, UserRole.super_admin];

/**
 * @swagger
 * /towns:
 *   get:
 *     tags: [Town]
 *     summary: Active towns (public) — the town picker of addresses and stores
 *     parameters:
 *       - { in: query, name: region, schema: { type: string, example: "Labé" } }
 *       - { in: query, name: kind, schema: { type: string, enum: [region_capital, prefecture, sub_prefecture] } }
 *       - { in: query, name: search, schema: { type: string, example: "labe" } }
 *     responses:
 *       200:
 *         description: "[{ _id, name, region, kind, parentTownId?, center: { lat, lng }, homeDelivery, isActive }]"
 *   post:
 *     tags: [Town]
 *     summary: Create a town (admin)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, region, kind, center]
 *             properties:
 *               name: { type: string, example: "Tountouroun" }
 *               region: { type: string, example: "Labé" }
 *               kind: { type: string, enum: [region_capital, prefecture, sub_prefecture] }
 *               parentTownId: { type: string, description: "Required for a sub_prefecture: its prefecture" }
 *               center: { $ref: '#/components/schemas/LatLng' }
 *               homeDelivery: { type: boolean }
 *               isActive: { type: boolean }
 *     responses:
 *       201:
 *         description: Created
 * /towns/nearest:
 *   get:
 *     tags: [Town]
 *     summary: The active town nearest to a point (suggests the town of a map pin), or null
 *     parameters:
 *       - { in: query, name: lat, required: true, schema: { type: number } }
 *       - { in: query, name: lng, required: true, schema: { type: number } }
 *     responses:
 *       200:
 *         description: "{ ...town, distanceKm } | null"
 * /towns/admin:
 *   get:
 *     tags: [Town]
 *     summary: All towns incl. inactive (admin panel)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Town list
 * /towns/import-reference:
 *   post:
 *     tags: [Town]
 *     summary: Add the regions + prefectures of Guinea that are missing (admin; existing towns untouched)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{ added, skipped }"
 * /towns/{id}:
 *   patch:
 *     tags: [Town]
 *     summary: Update / switch off a town (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/id'
 *     responses:
 *       200:
 *         description: Updated
 */
router.get("/", TownControllers.getTowns);
router.get("/nearest", validateRequest(nearestTownZodSchema), TownControllers.getNearestTown);
router.get("/admin", checkAuth(...ADMIN_ROLES), TownControllers.getTownsForAdmin);
router.post("/import-reference", checkAuth(...manageRoles), TownControllers.importReference);
router.post("/", checkAuth(...manageRoles), validateRequest(createTownZodSchema), TownControllers.createTown);
router.patch("/:id", checkAuth(...manageRoles), validateRequest(updateTownZodSchema), TownControllers.updateTown);

export const TownRoutes = router;
