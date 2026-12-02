import {
  FaBookmark,
  FaBullseye,
  FaCommentDots,
  FaCompass,
  FaPeopleGroup,
  FaHouse,
} from "react-icons/fa6";
import WorkspaceLayout from "./WorkspaceLayout.jsx";

const GUIDE_NAV_ITEMS = [
  { to: "/guide/overview", label: "Overview", icon: FaHouse, end: true },
  { to: "/chat?mode=mentor", label: "Mentor chat", icon: FaCommentDots },
  { to: "/guide/students", label: "Students", icon: FaPeopleGroup },
  { to: "/guide/mentorship", label: "Mentorship", icon: FaCompass },
  { to: "/guide/sessions", label: "Sessions", icon: FaBullseye },
  { groupLabel: "CONTENT" },
  { to: "/guide/content", label: "Content", icon: FaBookmark },
  { to: "/guide/requests", label: "Requests", icon: FaBookmark },
  { to: "/guide/profile", label: "Profile", icon: FaHouse },
  { to: "/guide/settings", label: "Settings", icon: FaBullseye },
];

export default function GuideLayout() {
  return (
    <WorkspaceLayout
      roleLabel="GUIDE"
      homePath="/guide/overview"
      navItems={GUIDE_NAV_ITEMS}
    />
  );
}
