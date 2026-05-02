import "@/App.css";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Home from "@/pages/Home";
import SourcePage from "@/pages/SourcePage";
import GuidesPage from "@/pages/GuidesPage";
import GuideDetailPage from "@/pages/GuideDetailPage";
import SavedPage from "@/pages/SavedPage";
import PricingPage from "@/pages/PricingPage";
import Login from "@/pages/Login";
import AuthCallback from "@/pages/AuthCallback";
import PaymentSuccess from "@/pages/PaymentSuccess";
import AccountPage from "@/pages/AccountPage";

// Renders AuthCallback synchronously during render when URL hash contains session_id=,
// which prevents race conditions with AuthProvider's /auth/me check.
function AppRouter() {
    const location = useLocation();
    if (location.hash?.includes("session_id=")) {
        return <AuthCallback />;
    }
    return (
        <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/source" element={<SourcePage />} />
            <Route path="/guides" element={<GuidesPage />} />
            <Route path="/guides/:guideId" element={<GuideDetailPage />} />
            <Route path="/saved" element={<SavedPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/payment/success" element={<PaymentSuccess />} />
            <Route path="/account" element={<AccountPage />} />
        </Routes>
    );
}

function App() {
    return (
        <div className="App dark" data-testid="ewi-app">
            <BrowserRouter>
                <AuthProvider>
                    <Navbar />
                    <main className="min-h-[calc(100vh-160px)]">
                        <AppRouter />
                    </main>
                    <Footer />
                    <Toaster theme="dark" position="bottom-right" />
                </AuthProvider>
            </BrowserRouter>
        </div>
    );
}

export default App;
