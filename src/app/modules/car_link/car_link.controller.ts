import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { CarLinkServices } from "./car_link.service";

const getCarLinks = catchAsync(async (req: Request, res: Response) => {
  const result = await CarLinkServices.getCarLinks(req.query as { townId?: string });
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Car links retrieved successfully!", data: result });
});

const createCarLink = catchAsync(async (req: Request, res: Response) => {
  const result = await CarLinkServices.createCarLink(req.body, req.user._id);
  sendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: "Car link created successfully!", data: result });
});

const updateCarLink = catchAsync(async (req: Request, res: Response) => {
  const result = await CarLinkServices.updateCarLink(req.params.id as string, req.body, req.user._id);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Car link updated successfully!", data: result });
});

const deleteCarLink = catchAsync(async (req: Request, res: Response) => {
  await CarLinkServices.deleteCarLink(req.params.id as string, req.user._id);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Car link deleted successfully!", data: null });
});

export const CarLinkControllers = { getCarLinks, createCarLink, updateCarLink, deleteCarLink };
