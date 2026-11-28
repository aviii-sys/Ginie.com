import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { installGlobalErrorHandlers } from "@/lib/monitoring";
import "./index.css";

installGlobalErrorHandlers();

createRoot(document.getElementById("root")!).render(<App />);
