/* ============================================================
   앱 진입점 — 데이터(window.DATA) 주입 후 React 마운트
   ============================================================ */
import { createRoot } from "react-dom/client";
import "./data.js"; // window.DATA 전역 노출 (다른 모듈이 참조)
import "./styles.css";
import App from "./app.jsx";

createRoot(document.getElementById("root")).render(<App />);
