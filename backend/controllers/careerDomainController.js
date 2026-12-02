import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import {
  isCatalogResourcesSource,
  findCatalogDomains,
  ResourcesDatabaseUnavailableError,
  getCatalogModel,
} from "../repositories/catalogRepository.js";

export const getCareerDomains = asyncHandler(async (req, res) => {
  if (isCatalogResourcesSource()) {
    try {
      const domains = await findCatalogDomains({ isPublished: { $ne: false } });
      return res.status(200).json(new ApiResponse(200, domains, "Career domains fetched"));
    } catch (error) {
      if (error instanceof ResourcesDatabaseUnavailableError) {
        if ((process.env.CATALOG_SOURCE || "user").toLowerCase() === "dual-read") {
          const domains = await getCatalogModel("CareerDomain").find().sort({ displayOrder: 1, name: 1 });
          return res.status(200).json(new ApiResponse(200, domains, "Career domains fetched"));
        }
        throw ApiError.serviceUnavailable(error.message);
      }
      throw error;
    }
  }
  const domains = await getCatalogModel("CareerDomain").find().sort({ displayOrder: 1, name: 1 });
  res.status(200).json(new ApiResponse(200, domains, "Career domains fetched"));
});
