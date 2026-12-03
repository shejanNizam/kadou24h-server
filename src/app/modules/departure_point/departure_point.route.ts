import { Router } from "express";
import { checkAuth } from "../../middlewares/checkAuth";
import validateRequest from "../../middlewares/validateRequest";
import { ADMIN_ROLES, UserRole } from "../user/user.interface";
import { DeparturePointControllers } from "./departure_point.controller";
import { createDeparturePointZodSchema, updateDeparturePointZodSchema } from "./departure_point.validation";

const router = Router();
const manageRoles = [UserRole.admin, UserRole.super_admin];

/**
 * @swagger
 * /departure-points:
 *   get:
 *     tags: [Departure point]
 *     summary: Where the cars leave from in each town (admin; never shown to customers)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: townId, schema: { type: string } }
 *     responses:
 *       200:
 *         description: "[{ _id, townId: town, toTownId?: town, name, landmark?, location?: { lat, lng }, isActive }]"
 *   post:
 *     tags: [Departure point]
 *     summary: Add a departure point (admin). Without toTownId it serves every destination.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [townId, name]
 *             properties:
 *               townId: { type: string }
 *               toTownId: { type: string, nullable: true }
 *               name: { type: string, example: "Gare routière de Bambeto" }
 *               landmark: { type: string }
 *               location: { $ref: '#/components/schemas/LatLng' }
 *               isActive: { type: boolean }
 *     responses:
 *       201:
 *         description: Created
 * /departure-points/{id}:
 *   patch:
 *     tags: [Departure point]
 *     summary: Update / switch off a departure point (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/id'
 *     responses:
 *       200:
 *         description: Updated
 *   delete:
 *     tags: [Departure point]
 *     summary: Remove a departure point (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/id'
 *     responses:
 *       200:
 *         description: Deleted
 */
router.get("/", checkAuth(...ADMIN_ROLES), DeparturePointControllers.getDeparturePoints);
router.post("/", checkAuth(...manageRoles), validateRequest(createDeparturePointZodSchema), DeparturePointControllers.createDeparturePoint);
router.patch("/:id", checkAuth(...manageRoles), validateRequest(updateDeparturePointZodSchema), DeparturePointControllers.updateDeparturePoint);
router.delete("/:id", checkAuth(...manageRoles), DeparturePointControllers.deleteDeparturePoint);

export const DeparturePointRoutes = router;
