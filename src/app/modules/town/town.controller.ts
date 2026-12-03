import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { TownServices } from "./town.service";

const getTowns = catchAsync(async (req: Request, res: Response) => {
  const result = await TownServices.getTowns(req.query as Record<string, string>);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Towns retrieved successfully!", data: result });
});

const getTownsForAdmin = catchAsync(async (req: Request, res: Response) => {
  const result = await TownServices.getTowns(req.query as Record<string, string>, true);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Towns retrieved successfully!", data: result });
});

const getNearestTown = catchAsync(async (req: Request, res: Response) => {
  const { lat, lng } = req.query as unknown as { lat: number; lng: number };
  const result = await TownServices.nearestTown({ lat, lng });
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Nearest town retrieved successfully!", data: result });
});

const createTown = catchAsync(async (req: Request, res: Response) => {
  const result = await TownServices.createTown(req.body, req.user._id);
  sendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: "Town created successfully!", data: result });
});

const updateTown = catchAsync(async (req: Request, res: Response) => {
  const result = await TownServices.updateTown(req.params.id as string, req.body, req.user._id);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Town updated successfully!", data: result });
});

const importReference = catchAsync(async (req: Request, res: Response) => {
  const result = await TownServices.importReference(req.user._id);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Reference towns imported!", data: result });
});

export const TownControllers = {
  getTowns,
  getTownsForAdmin,
  getNearestTown,
  createTown,
  updateTown,
  importReference,
};
