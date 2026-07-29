import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import AppLayout from './layouts/AppLayout.jsx';
import AuthLayout from './layouts/AuthLayout.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import AdminRoute from './routes/AdminRoute.jsx';
import LoadingSkeleton from './components/common/LoadingSkeleton.jsx';

const Landing = lazy(() => import('./pages/Landing.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'));
const Home = lazy(() => import('./pages/Home.jsx'));
const PublicChat = lazy(() => import('./pages/PublicChat.jsx'));
const PrivateChat = lazy(() => import('./pages/PrivateChat.jsx'));
const Friends = lazy(() => import('./pages/Friends.jsx'));
const Notifications = lazy(() => import('./pages/Notifications.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const EditProfile = lazy(() => import('./pages/EditProfile.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Rooms = lazy(() => import('./pages/Rooms.jsx'));
const CreateRoom = lazy(() => import('./pages/CreateRoom.jsx'));
const RoomSettings = lazy(() => import('./pages/RoomSettings.jsx'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const UserManagement = lazy(() => import('./pages/admin/UserManagement.jsx'));
const Reports = lazy(() => import('./pages/admin/Reports.jsx'));
const MutedUsers = lazy(() => import('./pages/admin/MutedUsers.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

function Page({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18 }}
      className="min-h-full"
    >
      {children}
    </motion.div>
  );
}

export default function App() {
  const location = useLocation();

  return (
    <Suspense fallback={<LoadingSkeleton variant="page" />}>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<Page><Landing /></Page>} />
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Page><Login /></Page>} />
            <Route path="/register" element={<Page><Register /></Page>} />
            <Route path="/forgot-password" element={<Page><ForgotPassword /></Page>} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/app" element={<Navigate to="/app/chat/main" replace />} />
              <Route path="/app/home" element={<Page><Home /></Page>} />
              <Route path="/app/chat/:roomId?" element={<Page><PublicChat /></Page>} />
              <Route path="/app/private/:chatId?" element={<Page><PrivateChat /></Page>} />
              <Route path="/app/friends" element={<Page><Friends /></Page>} />
              <Route path="/app/notifications" element={<Page><Notifications /></Page>} />
              <Route path="/app/profile/:uid?" element={<Page><Profile /></Page>} />
              <Route path="/app/profile/edit" element={<Page><EditProfile /></Page>} />
              <Route path="/app/settings" element={<Page><Settings /></Page>} />
              <Route path="/app/rooms" element={<Page><Rooms /></Page>} />
              <Route element={<AdminRoute />}>
                <Route path="/app/rooms/new" element={<Page><CreateRoom /></Page>} />
                <Route path="/app/rooms/:roomId/settings" element={<Page><RoomSettings /></Page>} />
                <Route path="/app/admin" element={<Page><AdminDashboard /></Page>} />
                <Route path="/app/admin/users" element={<Page><UserManagement /></Page>} />
                <Route path="/app/admin/reports" element={<Page><Reports /></Page>} />
                <Route path="/app/admin/muted" element={<Page><MutedUsers /></Page>} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Page><NotFound /></Page>} />
        </Routes>
      </AnimatePresence>
    </Suspense>
  );
}
