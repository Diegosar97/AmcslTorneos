import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import RequireAuth from "./components/RequireAuth.jsx";

import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ActivatePage from "./pages/ActivatePage.jsx";
import ForgotPasswordPage from "./pages/ForgotPasswordPage.jsx";
import ResetPasswordPage from "./pages/ResetPasswordPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import MiCuentaPage from "./pages/MiCuentaPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

import TorneosPage from "./pages/TorneosPage.jsx";
import TorneoNuevoPage from "./pages/TorneoNuevoPage.jsx";
import TorneoEditarPage from "./pages/TorneoEditarPage.jsx";
import TorneoDetailPage from "./pages/TorneoDetailPage.jsx";

import EquiposPage from "./pages/EquiposPage.jsx";
import EquipoDetailPage from "./pages/EquipoDetailPage.jsx";
import JugadoresPage from "./pages/JugadoresPage.jsx";
import EntrenadoresPage from "./pages/EntrenadoresPage.jsx";
import InvitacionesPage from "./pages/InvitacionesPage.jsx";
import InscripcionesPage from "./pages/InscripcionesPage.jsx";
import ConvocatoriasPage from "./pages/ConvocatoriasPage.jsx";
import InvitacionesEntrenadorPage from "./pages/InvitacionesEntrenadorPage.jsx";
import PerfilEntrenadorPage from "./pages/PerfilEntrenadorPage.jsx";
import EntrenadorPublicoPage from "./pages/EntrenadorPublicoPage.jsx";
import ConfiguracionPage from "./pages/ConfiguracionPage.jsx";

import CatalogosPage from "./pages/CatalogosPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/activar/:token" element={<ActivatePage />} />
      <Route path="/recuperar" element={<ForgotPasswordPage />} />
      <Route path="/reset/:token" element={<ResetPasswordPage />} />
      <Route path="/entrenadores/:id" element={<EntrenadorPublicoPage />} />

      <Route
        path="/"
        element={
          <RequireAuth>
            <Layout>
              <HomePage />
            </Layout>
          </RequireAuth>
        }
      />

      <Route
        path="/cuenta"
        element={
          <RequireAuth>
            <Layout>
              <MiCuentaPage />
            </Layout>
          </RequireAuth>
        }
      />

      <Route
        path="/catalogos"
        element={
          <RequireAuth role="ADMIN">
            <Layout>
              <CatalogosPage />
            </Layout>
          </RequireAuth>
        }
      />

      <Route
        path="/configuracion"
        element={
          <RequireAuth role="ADMIN">
            <Layout>
              <ConfiguracionPage />
            </Layout>
          </RequireAuth>
        }
      />

      <Route
        path="/torneos"
        element={
          <RequireAuth role="ORGANIZADOR">
            <Layout>
              <TorneosPage />
            </Layout>
          </RequireAuth>
        }
      />
      <Route
        path="/torneos/nuevo"
        element={
          <RequireAuth role="ORGANIZADOR">
            <Layout>
              <TorneoNuevoPage />
            </Layout>
          </RequireAuth>
        }
      />
      <Route
        path="/torneos/:id"
        element={
          <RequireAuth role="ORGANIZADOR">
            <Layout>
              <TorneoDetailPage />
            </Layout>
          </RequireAuth>
        }
      />
      <Route
        path="/torneos/:id/editar"
        element={
          <RequireAuth role="ORGANIZADOR">
            <Layout>
              <TorneoEditarPage />
            </Layout>
          </RequireAuth>
        }
      />

      <Route
        path="/equipos"
        element={
          <RequireAuth role="DUENO">
            <Layout>
              <EquiposPage />
            </Layout>
          </RequireAuth>
        }
      />
      <Route
        path="/equipos/:id"
        element={
          <RequireAuth role="DUENO">
            <Layout>
              <EquipoDetailPage />
            </Layout>
          </RequireAuth>
        }
      />
      <Route
        path="/jugadores"
        element={
          <RequireAuth anyRole={["DUENO", "ENTRENADOR"]}>
            <Layout>
              <JugadoresPage />
            </Layout>
          </RequireAuth>
        }
      />
      <Route
        path="/entrenadores"
        element={
          <RequireAuth role="DUENO">
            <Layout>
              <EntrenadoresPage />
            </Layout>
          </RequireAuth>
        }
      />
      <Route
        path="/invitaciones"
        element={
          <RequireAuth role="JUGADOR">
            <Layout>
              <InvitacionesPage />
            </Layout>
          </RequireAuth>
        }
      />

      <Route
        path="/inscripciones"
        element={
          <RequireAuth role="DUENO">
            <Layout>
              <InscripcionesPage />
            </Layout>
          </RequireAuth>
        }
      />

      <Route
        path="/convocatorias"
        element={
          <RequireAuth anyRole={["ENTRENADOR", "JUGADOR"]}>
            <Layout>
              <ConvocatoriasPage />
            </Layout>
          </RequireAuth>
        }
      />

      <Route
        path="/invitaciones-entrenador"
        element={
          <RequireAuth role="ENTRENADOR">
            <Layout>
              <InvitacionesEntrenadorPage />
            </Layout>
          </RequireAuth>
        }
      />

      <Route
        path="/perfil-entrenador"
        element={
          <RequireAuth role="ENTRENADOR">
            <Layout>
              <PerfilEntrenadorPage />
            </Layout>
          </RequireAuth>
        }
      />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
