import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { RequirePersona } from "./components/require-persona";
import { Navbar } from "./components/navbar";
import { PersonaSessionProvider } from "./context/persona-session";
import { AdminPage } from "./pages/admin";
import { CambioPage } from "./pages/cambio";
import { DashboardPage } from "./pages/dashboard";
import { EntrarPage } from "./pages/entrar";
import { HistorialPage } from "./pages/historial";
import { RankingPage } from "./pages/ranking";
import { RegistroPage } from "./pages/registro";
import { DenunciaPage } from "./pages/denuncia";
import { PerfilPage } from "./pages/perfil";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <PersonaSessionProvider>
        <Navbar />
        <main className="mx-auto max-w-5xl px-4 py-6">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/entrar" element={<EntrarPage />} />
            <Route path="/registro" element={<RegistroPage />} />
            <Route path="/denuncia" element={<DenunciaPage />} />
            <Route path="/perfil" element={<PerfilPage />} />
            <Route path="/perfil/:id" element={<PerfilPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route element={<RequirePersona />}>
              <Route path="/cambio" element={<CambioPage />} />
              <Route path="/ranking" element={<RankingPage />} />
              <Route path="/historial" element={<HistorialPage />} />
            </Route>
          </Routes>
        </main>
      </PersonaSessionProvider>
    </BrowserRouter>
  </StrictMode>
);
