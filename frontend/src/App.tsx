import { Dashboard } from "./pages/Dashboard";
import { LanguageProvider, LanguageSelector } from "./components/LanguageSelector";
import "./App.css";
import "./styles/responsive.css";
import "./styles/glass.css";

export default function App() {
  return <LanguageProvider><LanguageSelector /><Dashboard /></LanguageProvider>;
}
