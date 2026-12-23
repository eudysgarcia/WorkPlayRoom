import { MotionConfig } from 'motion/react';
import { HashRouter, Route, Routes } from 'react-router';
import { LinkButton, Message } from '../components/ui';
import { DailyPage } from '../features/daily/DailyPage';
import { ProfilePage } from '../features/guest/ProfilePage';
import { SettingsPage } from '../features/guest/SettingsPage';
import { HomePage } from '../features/home/HomePage';
import { CreateRoomPage } from '../features/multiplayer/CreateRoomPage';
import { JoinPage } from '../features/multiplayer/JoinPage';
import { RoomPage } from '../features/multiplayer/RoomPage';
import { SoloGamePage } from '../features/single-player/SoloGamePage';
import { SoloResultPage } from '../features/single-player/SoloResultPage';
import { SoloSetupPage } from '../features/single-player/SoloSetupPage';
import { StatsPage } from '../features/statistics/StatsPage';
import { ErrorBoundary } from './ErrorBoundary';
import { Shell } from './Shell';

export function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        {/* Rutas con #: GitHub Pages solo sirve archivos y no puede reescribir direcciones. */}
        <HashRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<HomePage />} />
              <Route path="perfil" element={<ProfilePage />} />
              <Route path="ajustes" element={<SettingsPage />} />
              <Route path="solo" element={<SoloSetupPage />} />
              <Route path="solo/jugar" element={<SoloGamePage />} />
              <Route path="solo/resultado" element={<SoloResultPage />} />
              <Route path="crear" element={<CreateRoomPage />} />
              <Route path="unirse" element={<JoinPage />} />
              <Route path="room/:code" element={<RoomPage />} />
              <Route path="estadisticas" element={<StatsPage />} />
              <Route path="diario" element={<DailyPage />} />
              <Route path="*" element={<Message title="Aquí no hay nada" action={<LinkButton to="/">Volver al inicio</LinkButton>}>Esa dirección no existe en Sopa Boba.</Message>} />
            </Route>
          </Routes>
        </HashRouter>
      </MotionConfig>
    </ErrorBoundary>
  );
}
