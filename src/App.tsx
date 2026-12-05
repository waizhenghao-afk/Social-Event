import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { MainLayout } from './layouts/MainLayout';
import { DashboardLayout } from './layouts/DashboardLayout';
import { HomePage } from './pages/HomePage';
import { DiscoverPage } from './pages/DiscoverPage';
import { EventDetailsPage } from './pages/EventDetailsPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { BecomeOrganiserPage } from './pages/BecomeOrganiserPage';
import { MyRegistrationsPage } from './pages/MyRegistrationsPage';
import { FavouritesPage } from './pages/FavouritesPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OrganiserDashboardPage } from './pages/organiser/OrganiserDashboardPage';
import { CreateEventPage } from './pages/organiser/CreateEventPage';
import { EditEventPage } from './pages/organiser/EditEventPage';
import { ManageEventsPage } from './pages/organiser/ManageEventsPage';
import { EventRegistrationsPage } from './pages/organiser/EventRegistrationsPage';
import { ProtectedStudentRoute } from './components/common/ProtectedStudentRoute';
import { ProtectedOrganiserRoute } from './components/common/ProtectedOrganiserRoute';
import { ProtectedAdminRoute } from './components/common/ProtectedAdminRoute';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { OrganiserReviewPage } from './pages/admin/OrganiserReviewPage';
import { UserManagementPage } from './pages/admin/UserManagementPage';
import { AdminEventsPage } from './pages/admin/AdminEventsPage';
import { AdminActivityLogPage } from './pages/admin/AdminActivityLogPage';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public & Student Discovery Experience */}
              <Route element={<MainLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/discover" element={<DiscoverPage />} />
                <Route path="/events/:eventId" element={<EventDetailsPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route
                  path="/become-organiser"
                  element={
                    <ProtectedStudentRoute pageDescription="Please sign in with your Universiti Malaya account to apply as an event organiser.">
                      <BecomeOrganiserPage />
                    </ProtectedStudentRoute>
                  }
                />
                <Route
                  path="/my-registrations"
                  element={
                    <ProtectedStudentRoute pageDescription="Please sign in with your Universiti Malaya account to view your registrations and pass wallet.">
                      <MyRegistrationsPage />
                    </ProtectedStudentRoute>
                  }
                />
                <Route
                  path="/favourites"
                  element={
                    <ProtectedStudentRoute pageDescription="Please sign in with your Universiti Malaya account to view your saved favourite events.">
                      <FavouritesPage />
                    </ProtectedStudentRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedStudentRoute pageDescription="Please sign in with your Universiti Malaya account to manage your profile settings.">
                      <ProfileSettingsPage />
                    </ProtectedStudentRoute>
                  }
                />
              </Route>

              {/* Approved Organiser Portal (Protected) */}
              <Route
                path="/organiser"
                element={
                  <ProtectedOrganiserRoute>
                    <DashboardLayout portalType="organiser" />
                  </ProtectedOrganiserRoute>
                }
              >
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<OrganiserDashboardPage />} />
                <Route path="events" element={<ManageEventsPage />} />
                <Route path="events/new" element={<CreateEventPage />} />
                <Route path="events/:eventId/edit" element={<EditEventPage />} />
                <Route
                  path="events/:eventId/participants"
                  element={<EventRegistrationsPage />}
                />
                <Route path="registrations" element={<EventRegistrationsPage />} />
              </Route>

              {/* Platform Administration Console (Protected - ADMIN Role Only) */}
              <Route
                path="/admin"
                element={
                  <ProtectedAdminRoute>
                    <DashboardLayout portalType="admin" />
                  </ProtectedAdminRoute>
                }
              >
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboardPage />} />
                <Route path="organiser-applications" element={<OrganiserReviewPage />} />
                <Route path="users" element={<UserManagementPage />} />
                <Route path="events" element={<AdminEventsPage />} />
                <Route path="activity" element={<AdminActivityLogPage />} />
              </Route>

              {/* 404 Not Found for Unknown Routes */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
