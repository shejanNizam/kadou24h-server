import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { DeparturePointServices } from "./departure_point.service";

const getDeparturePoints = catchAsync(async (req: Request, res: Response) => {
  const result = await DeparturePointServices.getDeparturePoints(req.query as { townId?: string });
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Departure points retrieved successfully!", data: result });
});

const createDeparturePoint = catchAsync(async (req: Request, res: Response) => {
  const result = await DeparturePointServices.createDeparturePoint(req.body, req.user._id);
  sendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: "Departure point created successfully!", data: result });
});

const updateDeparturePoint = catchAsync(async (req: Request, res: Response) => {
  const result = await DeparturePointServices.updateDeparturePoint(req.params.id as string, req.body, req.user._id);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Departure point updated successfully!", data: result });
});

const deleteDeparturePoint = catchAsync(async (req: Request, res: Response) => {
  await DeparturePointServices.deleteDeparturePoint(req.params.id as string, req.user._id);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Departure point deleted successfully!", data: null });
});

export const DeparturePointControllers = { getDeparturePoints, createDeparturePoint, updateDeparturePoint, deleteDeparturePoint };
