import React, { useState } from "react";
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import ProtectedRoute from "./contexts/protectRoute";
import AdminRoute from "./contexts/AdminRoute";
import ProviderRoute from "./contexts/ProviderRoute";
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import Home from './pages/Home';
import Chat from './pages/Chat';
import Call from './pages/Call';
import Kundli from './pages/Kundli';
import Pooja from './pages/Pooja';
import AddPuja from "./pages/AddPuja";
import GenericPage from './pages/GenericPage';
import { AuthProvider } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';
import AIChatWidget from './components/chat/AIChatWidget';
import { ToastContainer, cssTransition } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./styles/toast.css";
import ProfileModal from './pages/ProfileModel';
import ExpertForm from "./pages/ExpertForm";
import CategoryPage from "./pages/Categorypage";


import About from "./pages/AboutUs";
import ScrollToTop from "./pages/ScrollToTop";
import Contact from "./pages/Contact";
import KundliResult from "./pages/KundliResult";
import KundliMatch from "./pages/KundliMatch";
import MatchResult from "./pages/MatchResult";
import LoveCalculator from "./pages/LoveCalculator";
import MoonSign from "./pages/MoonSign";
import AstrologerDetails from "./pages/AstrologerDetails";
import AstrologyGuide from "./pages/AstrologyGuide";
import AstrologerList from "./pages/AstrologerList";
import ServiceDetail from "./pages/ServiceDetail";
import HoroscopePage from "./pages/Horoscopepage";
import BlogPage from "./pages/BlogPage";
import ArticleDetailPage from "./pages/ArticleDetailPage";
import TermsOfUse from "./pages/TermsOfUse";
import PrivacyPolicy from "./pages/PrivacyPolicy";


import { PaymentProvider } from "./contexts/PaymentContext";
import BookingPage from "./pages/BookingPage";
import MyBookings from "./pages/MyBookings";
import AdminProviders from "./pages/AdminProviders";
import AdminServices from "./pages/AdminServices";
import ProviderWorkspace from "./pages/ProviderWorkspace";
import ServicesCatalog from "./pages/ServicesCatalog";
import CatalogServiceDetail from "./pages/CatalogServiceDetail";
import ServiceBookings from "./pages/ServiceBookings";
import ProviderDeliveries from "./pages/ProviderDeliveries";
import Notifications from "./pages/Notifications";
import BookingVideoCall from "./pages/BookingVideoCall";
import PaymentHistory from "./pages/PaymentHistory";
import ProviderFinance from "./pages/ProviderFinance";
import AdminFinance from "./pages/AdminFinance";
import AdminBlog from "./pages/AdminBlog";

const SoulToastTransition = cssTransition({
  enter: "soul-toast-enter",
  exit: "soul-toast-exit",
  appendPosition: false,
  collapse: true,
  collapseDuration: 220,
});

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Home />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/astrologer/:id" element={<AstrologerDetails />} />
        <Route path="/call" element={<Call />} />
        <Route path="/admin/providers" element={<AdminRoute><AdminProviders /></AdminRoute>} />
        <Route path="/admin/services" element={<AdminRoute><AdminServices /></AdminRoute>} />
        <Route path="/admin/finance" element={<AdminRoute><AdminFinance /></AdminRoute>} />
        <Route path="/admin/blog" element={<AdminRoute><AdminBlog /></AdminRoute>} />
        <Route path="/provider/workspace" element={<ProviderRoute><ProviderWorkspace /></ProviderRoute>} />
        <Route path="/provider/deliveries" element={<ProviderRoute><ProviderDeliveries /></ProviderRoute>} />
        <Route path="/provider/finance" element={<ProviderRoute><ProviderFinance /></ProviderRoute>} />
        <Route path="/services" element={<ServicesCatalog />} />
        <Route path="/catalog/services/:id" element={<CatalogServiceDetail />} />
        <Route path="/pooja" element={<Pooja />} />
        <Route path="/addpuja" element={<ProtectedRoute><AddPuja/></ProtectedRoute>} />
        <Route path="/terms" element={<TermsOfUse />} />
        <Route path="/about" element={<About />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/astrology-guide" element={<AstrologyGuide />} />
        <Route path="/kundli" element={<ProtectedRoute><Kundli /></ProtectedRoute>} />
        <Route path="/kundli-result" element={<ProtectedRoute><KundliResult /></ProtectedRoute>} />
        <Route path="/kundli-matching" element={<ProtectedRoute><KundliMatch /></ProtectedRoute>} />
        <Route path="/match-result" element={<ProtectedRoute><MatchResult /></ProtectedRoute>} />
        <Route path="/love-calculator" element={<ProtectedRoute><LoveCalculator /></ProtectedRoute>} />
        <Route path="/moon-sign" element={<ProtectedRoute><MoonSign /></ProtectedRoute>} />
        <Route path="/horoscopepage" element={<ProtectedRoute><HoroscopePage /></ProtectedRoute>} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:id" element={<ArticleDetailPage />} />
        <Route path="/book/:id" element={<ProtectedRoute><BookingPage /></ProtectedRoute>} />
        <Route path="/profile/bookings"  element={<MyBookings  />} />
        <Route path="/profile/service-bookings" element={<ProtectedRoute><ServiceBookings /></ProtectedRoute>} />
        <Route path="/profile/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/profile/payments" element={<ProtectedRoute><PaymentHistory /></ProtectedRoute>} />
        <Route path="/bookings/:bookingId/video" element={<ProtectedRoute><BookingVideoCall /></ProtectedRoute>} />
        <Route path="/category/:slug" element={<CategoryPage />} />



        <Route path="/astrologerList" element={<ProtectedRoute><AstrologerList /></ProtectedRoute>} />
        <Route path="/service/:id" element={<ProtectedRoute><ServiceDetail /></ProtectedRoute>} />

        <Route path="*" element={<GenericPage />} />
      </Routes>
    </AnimatePresence>
  );
}

function App() {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [addExpert, setAddExpert] = useState(false);

  return (
    <AuthProvider>
      <SocketProvider>
          <PaymentProvider>
              <Router>
                <ToastContainer
                  position="top-center"
                  autoClose={3500}
                  hideProgressBar={false}
                  newestOnTop
                  closeOnClick
                  pauseOnHover
                  draggable
                  theme="light"
                  className="soul-toast-container"
                  toastClassName={({ type }) => `soul-toast soul-toast--${type || 'default'}`}
                  bodyClassName="soul-toast-body"
                  progressClassName="soul-toast-progress"
                  transition={SoulToastTransition}
                  style={{ top: "88px", zIndex: 10000 }}
                />

                <div className="flex flex-col min-h-screen bg-[var(--bg)] font-sans">
                  <Navbar
                    onProfileClick={() => setIsProfileOpen(true)}
                    onAddExpertClick={() => setAddExpert(true)}
                  />

                  <main className="flex-grow pt-16">
                    <ScrollToTop />
                    <AnimatedRoutes />
                  </main>

                  <ProfileModal
                    isOpen={isProfileOpen}
                    onClose={() => setIsProfileOpen(false)}
                  />

                  <ExpertForm
                    isOpen={addExpert}
                    isClose={() => setAddExpert(false)}
                  />

                  <AIChatWidget />
                  <Footer />
                </div>
              </Router>
          </PaymentProvider>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
