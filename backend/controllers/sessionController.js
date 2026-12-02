import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import { invalidateRefreshSessions } from "../services/sessionService.js";

export const logoutSession = asyncHandler(async (req, res) => {
  await invalidateRefreshSessions(req, res);
  res.status(200).json(new ApiResponse(200, null, "Logged out successfully"));
});
