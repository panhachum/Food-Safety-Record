import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App.jsx"   // <- include .jsx is fine
import "./index.css"          // <- MUST be present

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)