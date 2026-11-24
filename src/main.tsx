import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

const currentYear = String(new Date().getFullYear());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App currentYear={currentYear} />
  </StrictMode>,
);
