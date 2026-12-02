import { getCatalogModel } from "../repositories/catalogRepository.js";
import ApiResponse from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

export const getPublicCatalog = asyncHandler(async (req, res) => {
  const GovernmentJob = getCatalogModel("GovernmentJob");
  const GovernmentNotification = getCatalogModel("GovernmentNotification");
  const ExamCertification = getCatalogModel("ExamCertification");
  const type = req.query.type;
  if (type && !["GovernmentJob", "GovernmentNotification", "EXAM", "CERTIFICATION"].includes(type)) {
    throw ApiError.badRequest("Unsupported catalog type");
  }
  const filter = { cmsStatus: "PUBLISHED", isActive: true };
  const governmentFilter = { ...filter, "verification.status": "VERIFIED OFFICIAL" };
  const examFilter = { ...filter, "verification.status": "VERIFIED" };
  const requests = [];

  if (!type || type === "GovernmentJob") {
    requests.push(GovernmentJob.find(governmentFilter)
      .select("title slug category department overview examination.examName verification cmsSources")
      .sort({ title: 1 }).lean()
      .then((items) => items.map((item) => ({ type: "GovernmentJob", ...item, sources: item.cmsSources }))));
  }
  if (!type || type === "GovernmentNotification") {
    requests.push(GovernmentNotification.find(governmentFilter)
      .select("title slug category conductingBody recruitmentYear officialWebsiteUrl eligibilitySummary ageLimitSummary importantDates verification cmsSources")
      .sort({ title: 1 }).lean()
      .then((items) => items.map((item) => ({ type: "GovernmentNotification", ...item, sources: item.cmsSources }))));
  }
  if (!type || type === "EXAM" || type === "CERTIFICATION") {
    const examType = type && type !== "GovernmentJob" && type !== "GovernmentNotification" ? type : null;
    const exams = await ExamCertification.find({
      ...examFilter,
      ...(examType ? { catalogType: examType } : {}),
    }).select("catalogType title slug category organizer summary eligibility officialUrl sources verification")
      .sort({ title: 1 }).lean();
    requests.push(Promise.resolve(exams.map((item) => ({ type: item.catalogType, ...item }))));
  }

  const resultSets = await Promise.all(requests);
  const records = resultSets.flat();
  res.status(200).json(new ApiResponse(200, records, records.length ? "Verified catalog entries retrieved" : "No verified catalog entries are published yet"));
});
