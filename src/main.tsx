import "@fontsource-variable/space-grotesk";
import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { listenForInstall } from "./pwa/install";
import { App } from "./ui/App";

listenForInstall();

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
