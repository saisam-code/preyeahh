import ApiResponse from "../utils/ApiResponse.js";
import { getPublicCareerWheelCatalog } from "../services/publicCareerCatalogService.js";

export function getPublicCareerWheel(req, res) {
  res.set("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
  res.status(200).json(
    new ApiResponse(200, getPublicCareerWheelCatalog(), "Public career wheel fetched")
  );
}
