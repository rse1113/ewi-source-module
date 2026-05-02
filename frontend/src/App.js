import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Home from "@/pages/Home";
import SourcePage from "@/pages/SourcePage";
import GuidesPage from "@/pages/GuidesPage";
import GuideDetailPage from "@/pages/GuideDetailPage";
import SavedPage from "@/pages/SavedPage";
import PricingPage from "@/pages/PricingPage";

function App() {
    return (
        <div className="App dark" data-testid="ewi-app">
            <BrowserRouter>
                <Navbar />
                <main className="min-h-[calc(100vh-160px)]">
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/source" element={<SourcePage />} />
                        <Route path="/guides" element={<GuidesPage />} />
                        <Route path="/guides/:guideId" element={<GuideDetailPage />} />
                        <Route path="/saved" element={<SavedPage />} />
                        <Route path="/pricing" element={<PricingPage />} />
                    </Routes>
                </main>
                <Footer />
                <Toaster theme="dark" position="bottom-right" />
            </BrowserRouter>
        </div>
    );
}

export default App;
