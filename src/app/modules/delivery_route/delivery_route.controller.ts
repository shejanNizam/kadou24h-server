import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { DeliveryRouteServices } from "./delivery_route.service";

const quote = catchAsync(async (req: Request, res: Response) => {
  const result = await DeliveryRouteServices.quote(req.query as unknown as Parameters<typeof DeliveryRouteServices.quote>[0]);
  sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Delivery quote", data: result });
});

export const DeliveryRouteControllers = { quote };
