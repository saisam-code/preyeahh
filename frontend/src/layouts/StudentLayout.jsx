import {
  FaCompass,
  FaBookOpen,
  FaHouse,
  FaUser,
  FaSliders,
} from "react-icons/fa6";
import WorkspaceLayout from "./WorkspaceLayout.jsx";

const STUDENT_NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: FaHouse, end: true },
  { to: "/discovery", label: "Explore careers", icon: FaCompass, groupLabel: "DISCOVER" },
  { to: "/discovery/government", label: "Government careers", icon: FaBookOpen },
  { to: "/discovery/exams", label: "Exams & certifications", icon: FaBookOpen },
  { to: "/study", label: "Study", icon: FaBookOpen, groupLabel: "LEARN" },
  { to: "/profile", label: "Profile", icon: FaUser },
  { to: "/experience-settings", label: "Experience", icon: FaSliders },
];

export default function StudentLayout() {
  return (
    <WorkspaceLayout
      roleLabel="STUDENT"
      homePath="/dashboard"
      navItems={STUDENT_NAV_ITEMS}
    />
  );
}
