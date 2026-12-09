import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const languages = { en: "English", es: "Español", fr: "Français", pt: "Português" } as const;
type Language = keyof typeof languages;
const messages: Record<string, [string, string, string]> = {
  "Language": ["Idioma", "Langue", "Idioma"],
  "Your journey starts here.": ["Tu viaje comienza aquí.", "Votre voyage commence ici.", "Sua viagem começa aqui."],
  "Welcome back.": ["Bienvenido de nuevo.", "Bon retour.", "Bem-vindo de volta."],
  "Create your driver account to get started.": ["Crea tu cuenta de conductor para comenzar.", "Créez votre compte conducteur pour commencer.", "Crie sua conta de motorista para começar."],
  "Sign in to continue your journey.": ["Inicia sesión para continuar tu viaje.", "Connectez-vous pour poursuivre votre voyage.", "Entre para continuar sua viagem."],
  "Continue with Google": ["Continuar con Google", "Continuer avec Google", "Continuar com o Google"],
  "Full name": ["Nombre completo", "Nom complet", "Nome completo"],
  "Email": ["Correo electrónico", "Adresse e-mail", "E-mail"],
  "Password": ["Contraseña", "Mot de passe", "Senha"],
  "Create account": ["Crear cuenta", "Créer un compte", "Criar conta"],
  "Sign in": ["Iniciar sesión", "Se connecter", "Entrar"],
  "Already registered? Sign in": ["¿Ya tienes cuenta? Inicia sesión", "Déjà inscrit ? Connectez-vous", "Já tem conta? Entre"],
  "Create an account": ["Crear una cuenta", "Créer un compte", "Criar uma conta"],
  "or continue with email": ["o continuar con correo", "ou continuer par e-mail", "ou continuar com e-mail"],
  "I acknowledge this development preview and the draft legal documents.": ["Acepto esta versión preliminar y los borradores legales.", "Je reconnais cette version de développement et les documents juridiques provisoires.", "Reconheço esta versão de desenvolvimento e os documentos legais preliminares."],
  "Please tick the checkbox above before continuing with Google or email.": ["Marca la casilla antes de continuar con Google o correo.", "Cochez la case avant de continuer avec Google ou par e-mail.", "Marque a caixa antes de continuar com Google ou e-mail."],
  "Pause trip": ["Pausar viaje", "Mettre en pause", "Pausar viagem"],
  "Resume trip": ["Reanudar viaje", "Reprendre le trajet", "Retomar viagem"],
  "Cancel trip": ["Cancelar viaje", "Annuler le trajet", "Cancelar viagem"],
  "Congratulations!": ["¡Felicidades!", "Félicitations !", "Parabéns!"],
  "You have completed your trip. Your journey has been saved to history.": ["Has completado tu viaje. Se ha guardado en el historial.", "Vous avez terminé votre trajet. Il a été enregistré dans votre historique.", "Você concluiu sua viagem. Ela foi salva no histórico."],
  "Continue": ["Continuar", "Continuer", "Continuar"],
  "Journey Planner": ["Planificador de viajes", "Planificateur de trajets", "Planejador de viagens"],
  "Analyze route": ["Analizar ruta", "Analyser l’itinéraire", "Analisar rota"],
  "Analyze Route": ["Analizar ruta", "Analyser l’itinéraire", "Analisar rota"],
  "Journey Safety Alerts": ["Alertas de seguridad del viaje", "Alertes de sécurité du trajet", "Alertas de segurança da viagem"],
  "View recommended route": ["Ver ruta recomendada", "Voir l’itinéraire recommandé", "Ver rota recomendada"],
  "Check live weather": ["Consultar el tiempo", "Consulter la météo", "Consultar o clima"],
  "Plan": ["Planificar", "Planifier", "Planejar"],
  "History": ["Historial", "Historique", "Histórico"],
  "Profile": ["Perfil", "Profil", "Perfil"],
  "My profile": ["Mi perfil", "Mon profil", "Meu perfil"],
  "Sign out": ["Cerrar sesión", "Se déconnecter", "Sair"],
  "Journey Vault": ["Historial de viajes", "Historique des trajets", "Histórico de viagens"],
  "Terms of Service": ["Términos del servicio", "Conditions d’utilisation", "Termos de serviço"],
  "Privacy Policy": ["Política de privacidad", "Politique de confidentialité", "Política de privacidade"],
};
const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void }>({ language: "en", setLanguage: () => undefined });
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem("gotru-language");
    return saved && Object.hasOwn(languages, saved) ? saved as Language : "en";
  });
  useEffect(() => { localStorage.setItem("gotru-language", language); document.documentElement.lang = language; }, [language]);
  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}
export function useTranslation() {
  const { language } = useContext(LanguageContext);
  return (message: string) => language === "en" ? message : messages[message]?.[language === "es" ? 0 : language === "fr" ? 1 : 2] ?? message;
}
export function LanguageSelector() {
  const { language, setLanguage } = useContext(LanguageContext);
  const t = useTranslation();
  return <label style={{ position: "fixed", top: 8, right: 12, zIndex: 100, display: "flex", alignItems: "center", gap: 6, background: "#101923", color: "#e2e8f0", padding: "6px 9px", borderRadius: 8, fontSize: 12 }}>{t("Language")} <select aria-label={t("Language")} value={language} onChange={event => setLanguage(event.target.value as Language)} style={{ background: "#101923", color: "#e2e8f0", border: "1px solid #425364", borderRadius: 4 }}>{Object.entries(languages).map(([code, name]) => <option value={code} key={code}>{name}</option>)}</select></label>;
}
