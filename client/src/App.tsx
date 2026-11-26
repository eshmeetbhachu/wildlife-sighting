import { lazy } from 'react';
import { Route, Routes } from 'react-router';
import { GuestOnly, RequireAuth } from './auth/route-guards';
import { Layout } from './components/Layout';
import { AboutPage } from './pages/AboutPage';
import { AdminReportsPage } from './pages/AdminReportsPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { PublicProfilePage } from './pages/PublicProfilePage';
import { SightingsPage } from './pages/SightingsPage';
import { SignupPage } from './pages/SignupPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';

// these pages pull in leaflet (and exif reading), so they are split out of the main bundle
const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })));
const SightingDetailPage = lazy(() =>
  import('./pages/SightingDetailPage').then((m) => ({ default: m.SightingDetailPage })),
);
const NewSightingPage = lazy(() =>
  import('./pages/NewSightingPage').then((m) => ({ default: m.NewSightingPage })),
);
const ChallengePage = lazy(() =>
  import('./pages/ChallengePage').then((m) => ({ default: m.ChallengePage })),
);

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<MapPage />} />
        <Route path="sightings" element={<SightingsPage />} />
        <Route path="sightings/:id" element={<SightingDetailPage />} />
        <Route path="u/:username" element={<PublicProfilePage />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="challenges/:slug" element={<ChallengePage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />

        <Route element={<GuestOnly />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="signup" element={<SignupPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route path="profile" element={<ProfilePage />} />
          <Route path="sightings/new" element={<NewSightingPage />} />
          <Route path="admin/reports" element={<AdminReportsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
