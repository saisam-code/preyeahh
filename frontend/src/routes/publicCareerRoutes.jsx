import { lazy } from "react";
import { Route } from "react-router-dom";

const CareerWheelPage = lazy(() => import("../pages/CareerWheelPage.jsx"));

export const publicCareerWheelRoutes = [
  <Route key="career-wheel" path="/career-wheel" element={<CareerWheelPage />} />,
  <Route key="legacy-career-wheel" path="/explore-careers" element={<CareerWheelPage />} />,
];
