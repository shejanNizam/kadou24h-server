import { Router } from "express";
import { checkAuth } from "../../middlewares/checkAuth";
import validateRequest from "../../middlewares/validateRequest";
import { ADMIN_ROLES, UserRole } from "../user/user.interface";
import { CarLinkControllers } from "./car_link.controller";
import { createCarLinkZodSchema, updateCarLinkZodSchema } from "./car_link.validation";

const router = Router();
const manageRoles = [UserRole.admin, UserRole.super_admin];

/**
 * @swagger
 * /car-links:
 *   get:
 *     tags: [Car link]
 *     summary: Direct cars between towns, both towns filled in (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: townId, schema: { type: string }, description: "Only the links of this town" }
 *     responses:
 *       200:
 *         description: "[{ _id, townA: town, townB: town, price, estimatedHours?, isActive }]"
 *   post:
 *     tags: [Car link]
 *     summary: Add a direct car between two towns (admin). Same price both ways.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [townA, townB, price]
 *             properties:
 *               townA: { type: string }
 *               townB: { type: string }
 *               price: { type: integer, example: 40000, description: "GNF, the car only" }
 *               estimatedHours: { type: number, example: 10 }
 *               isActive: { type: boolean }
 *     responses:
 *       201:
 *         description: Created
 *       409:
 *         description: CAR_LINK_EXISTS
 * /car-links/{id}:
 *   patch:
 *     tags: [Car link]
 *     summary: Change the price / time, or switch a link off (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/id'
 *     responses:
 *       200:
 *         description: Updated
 *   delete:
 *     tags: [Car link]
 *     summary: Remove a link entered by mistake (admin; orders keep their own copy)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/id'
 *     responses:
 *       200:
 *         description: Deleted
 */
router.get("/", checkAuth(...ADMIN_ROLES), CarLinkControllers.getCarLinks);
router.post("/", checkAuth(...manageRoles), validateRequest(createCarLinkZodSchema), CarLinkControllers.createCarLink);
router.patch("/:id", checkAuth(...manageRoles), validateRequest(updateCarLinkZodSchema), CarLinkControllers.updateCarLink);
router.delete("/:id", checkAuth(...manageRoles), CarLinkControllers.deleteCarLink);

export const CarLinkRoutes = router;
