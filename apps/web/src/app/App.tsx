import { MotionConfig } from 'motion/react';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { LinkButton, Message } from '../components/ui';
import { BingoHome } from '../features/bingo/BingoHome';
import { CruzaoDailyPage } from '../features/cruzao/CruzaoDailyPage';
import { CruzaoHome } from '../features/cruzao/CruzaoHome';
import { CruzaoGamePage, CruzaoResultPage, CruzaoSetupPage } from '../features/cruzao/CruzaoSoloPages';
import { DailyPage } from '../features/daily/DailyPage';
import { DominoHome } from '../features/domino/DominoHome';
import { DominoGamePage, DominoResultPage, DominoSetupPage } from '../features/domino/DominoSoloPages';
import { ProfilePage } from '../features/guest/ProfilePage';
import { SettingsPage } from '../features/guest/SettingsPage';
import { HomePage } from '../features/home/HomePage';
import { CreateRoomPage } from '../features/multiplayer/CreateRoomPage';
import { JoinPage } from '../features/multiplayer/JoinPage';
import { RoomPage } from '../features/multiplayer/RoomPage';
import { SoloGamePage } from '../features/single-player/SoloGamePage';
import { SoloResultPage } from '../features/single-player/SoloResultPage';
import { SoloSetupPage } from '../features/single-player/SoloSetupPage';
import { PanelPage } from '../features/panel/PanelPage';
import { QuinceHome } from '../features/quince/QuinceHome';
import { QuinceGamePage, QuinceResultPage, QuinceSetupPage } from '../features/quince/QuinceSoloPages';
import { StatsPage } from '../features/statistics/StatsPage';
import { SuquikaHome } from '../features/suquika/SuquikaHome';
import { SuquikaGamePage, SuquikaResultPage, SuquikaSetupPage } from '../features/suquika/SuquikaSoloPages';
import { TermineDailyPage } from '../features/termine/TermineDailyPage';
import { TermineHome } from '../features/termine/TermineHome';
import { TermineGamePage, TermineResultPage, TermineSetupPage } from '../features/termine/TermineSoloPages';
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
              <Route index element={<PanelPage />} />
              <Route path="sopa-boba" element={<HomePage />} />
              <Route path="suquika" element={<SuquikaHome />} />
              <Route path="suquika/solo" element={<SuquikaSetupPage />} />
              <Route path="suquika/solo/jugar" element={<SuquikaGamePage />} />
              <Route path="suquika/solo/resultado" element={<SuquikaResultPage />} />
              <Route path="cruzao" element={<CruzaoHome />} />
              <Route path="cruzao/solo" element={<CruzaoSetupPage />} />
              <Route path="cruzao/solo/jugar" element={<CruzaoGamePage />} />
              <Route path="cruzao/solo/resultado" element={<CruzaoResultPage />} />
              <Route path="cruzao/diario" element={<CruzaoDailyPage />} />
              <Route path="termine" element={<TermineHome />} />
              <Route path="termine/solo" element={<TermineSetupPage />} />
              <Route path="termine/solo/jugar" element={<TermineGamePage />} />
              <Route path="termine/solo/resultado" element={<TermineResultPage />} />
              <Route path="termine/diario" element={<TermineDailyPage />} />
              <Route path="bingo" element={<BingoHome />} />
              <Route path="quince" element={<QuinceHome />} />
              <Route path="quince/solo" element={<QuinceSetupPage />} />
              <Route path="quince/solo/jugar" element={<QuinceGamePage />} />
              <Route path="quince/solo/resultado" element={<QuinceResultPage />} />
              <Route path="domino" element={<DominoHome />} />
              <Route path="domino/solo" element={<DominoSetupPage />} />
              <Route path="domino/solo/jugar" element={<DominoGamePage />} />
              <Route path="domino/solo/resultado" element={<DominoResultPage />} />
              <Route path="perfil" element={<ProfilePage />} />
              <Route path="ajustes" element={<SettingsPage />} />
              <Route path="sopa-boba/solo" element={<SoloSetupPage />} />
              <Route path="sopa-boba/solo/jugar" element={<SoloGamePage />} />
              <Route path="sopa-boba/solo/resultado" element={<SoloResultPage />} />
              <Route path="crear/:game?" element={<CreateRoomPage />} />
              <Route path="unirse" element={<JoinPage />} />
              <Route path="room/:code" element={<RoomPage />} />
              <Route path="estadisticas/:game?" element={<StatsPage />} />
              <Route path="sopa-boba/diario" element={<DailyPage />} />
              {/* Direcciones de cuando Sopa Boba era el único juego. */}
              <Route path="solo/*" element={<Navigate to="/sopa-boba/solo" replace />} />
              <Route path="diario" element={<Navigate to="/sopa-boba/diario" replace />} />
              <Route path="*" element={<Message title="Aquí no hay nada" action={<LinkButton to="/">Volver al inicio</LinkButton>}>Esa dirección no existe en WorkPlayRoom.</Message>} />
            </Route>
          </Routes>
        </HashRouter>
      </MotionConfig>
    </ErrorBoundary>
  );
}
