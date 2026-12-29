import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import { AuditStudio } from "./audit-studio";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuditStudio />
  </StrictMode>
);
