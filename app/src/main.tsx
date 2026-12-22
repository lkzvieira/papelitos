import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import App from "./App"
import { ClayDefs } from "./ui/clay"
import "./styles.css"
import "./clay.css"

// The single-file demo build opens straight into the demo.
if (import.meta.env.MODE === "demo" && !location.hash) location.hash = "#/demo"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ClayDefs />
    <App />
  </StrictMode>
)
