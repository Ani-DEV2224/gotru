import { Dashboard } from "./pages/Dashboard";
import { LanguageProvider } from "./components/LanguageSelector";
import "./App.css";
import "./styles/responsive.css";
import "./styles/glass.css";

export default function App() {
  return <LanguageProvider><Dashboard /></LanguageProvider>;
}
