import App from "./App";
import { initialMode } from "./theme-mode";
import { createRoot } from "react-dom/client";

import "./index.css";

document.documentElement.classList.toggle("dark", initialMode === "dark");
createRoot(document.getElementById("root")!).render(<App />);
