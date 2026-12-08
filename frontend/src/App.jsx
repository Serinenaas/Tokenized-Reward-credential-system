import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";
import { homeFor, useAuth } from "./context/AuthContext";
import { Loader } from "./components/ui";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import VerifyCredential from "./pages/public/VerifyCredential";
import NotFound from "./pages/public/NotFound";

import AdminOverview from "./pages/admin/AdminOverview";
import ManageStudents from "./pages/admin/ManageStudents";
import StudentDetail from "./pages/admin/StudentDetail";
import ManageOrganizers from "./pages/admin/ManageOrganizers";
import ManageEvents from "./pages/admin/ManageEvents";
import ManageBadges from "./pages/admin/ManageBadges";
import ManageRewards from "./pages/admin/ManageRewards";
import Redemptions from "./pages/admin/Redemptions";
import Credentials from "./pages/admin/Credentials";
import Transactions from "./pages/admin/Transactions";
import TransactionDetail from "./pages/admin/TransactionDetail";
import Settings from "./pages/admin/Settings";

import OrganizerOverview from "./pages/organizer/OrganizerOverview";
import MyEvents from "./pages/organizer/MyEvents";
import Participants from "./pages/organizer/Participants";
import VerificationHistory from "./pages/organizer/VerificationHistory";

import StudentOverview from "./pages/student/StudentOverview";
import StudentEvents from "./pages/student/StudentEvents";
import Achievements from "./pages/student/Achievements";
import Badges from "./pages/student/Badges";
import RewardsStore from "./pages/student/RewardsStore";
import MyCredentials from "./pages/student/MyCredentials";
import PointsHistory from "./pages/student/PointsHistory";
import Profile from "./pages/shared/Profile";
import EventDetail from "./pages/shared/EventDetail";

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <Loader className="min-h-screen" />;
  return <Navigate to={user ? homeFor(user.role) : "/login"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/verify/:credentialId" element={<VerifyCredential />} />
      <Route path="/verify" element={<VerifyCredential />} />

      <Route element={<ProtectedRoute roles={["ADMIN"]} />}>
        <Route path="/admin" element={<DashboardLayout />}>
          <Route index element={<AdminOverview />} />
          <Route path="students" element={<ManageStudents />} />
          <Route path="students/:id" element={<StudentDetail />} />
          <Route path="organizers" element={<ManageOrganizers />} />
          <Route path="events" element={<ManageEvents />} />
          <Route path="events/:id" element={<EventDetail />} />
          <Route path="verification" element={<Participants admin />} />
          <Route path="badges" element={<ManageBadges />} />
          <Route path="rewards" element={<ManageRewards />} />
          <Route path="redemptions" element={<Redemptions />} />
          <Route path="credentials" element={<Credentials />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="transactions/:id" element={<TransactionDetail />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["ORGANIZER"]} />}>
        <Route path="/organizer" element={<DashboardLayout />}>
          <Route index element={<OrganizerOverview />} />
          <Route path="events" element={<MyEvents />} />
          <Route path="events/:id" element={<EventDetail />} />
          <Route path="participants" element={<Participants />} />
          <Route path="history" element={<VerificationHistory />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["STUDENT"]} />}>
        <Route path="/student" element={<DashboardLayout />}>
          <Route index element={<StudentOverview />} />
          <Route path="events" element={<StudentEvents />} />
          <Route path="achievements" element={<Achievements />} />
          <Route path="badges" element={<Badges />} />
          <Route path="rewards" element={<RewardsStore />} />
          <Route path="credentials" element={<MyCredentials />} />
          <Route path="points" element={<PointsHistory />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
