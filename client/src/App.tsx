import { Route, Routes } from 'react-router';
import { GuestOnly, RequireAuth } from './auth/route-guards';
import { Layout } from './components/Layout';
import { AdminReportsPage } from './pages/AdminReportsPage';
import { ChallengePage } from './pages/ChallengePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LoginPage } from './pages/LoginPage';
import { MapPage } from './pages/MapPage';
import { NewSightingPage } from './pages/NewSightingPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { PublicProfilePage } from './pages/PublicProfilePage';
import { SightingDetailPage } from './pages/SightingDetailPage';
import { SightingsPage } from './pages/SightingsPage';
import { SignupPage } from './pages/SignupPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<MapPage />} />
        <Route path="sightings" element={<SightingsPage />} />
        <Route path="sightings/:id" element={<SightingDetailPage />} />
        <Route path="u/:username" element={<PublicProfilePage />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="challenges/:slug" element={<ChallengePage />} />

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
