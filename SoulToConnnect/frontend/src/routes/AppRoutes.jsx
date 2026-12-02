import { Route, Routes } from 'react-router-dom';

import AdminRoute from '../contexts/AdminRoute';
import ProtectedRoute from '../contexts/protectRoute';
import ProviderRoute from '../contexts/ProviderRoute';
import About from '../pages/AboutUs';
import AdminBlog from '../pages/AdminBlog';
import AdminFinance from '../pages/AdminFinance';
import AdminProviders from '../pages/AdminProviders';
import AdminServices from '../pages/AdminServices';
import ArticleDetailPage from '../pages/ArticleDetailPage';
import BlogPage from '../pages/BlogPage';
import BookingVideoCall from '../pages/BookingVideoCall';
import CatalogServiceDetail from '../pages/CatalogServiceDetail';
import Contact from '../pages/Contact';
import GenericPage from '../pages/GenericPage';
import Home from '../pages/Home';
import HoroscopePage from '../pages/Horoscopepage';
import Kundli from '../pages/Kundli';
import KundliMatch from '../pages/KundliMatch';
import KundliResult from '../pages/KundliResult';
import MatchResult from '../pages/MatchResult';
import Notifications from '../pages/Notifications';
import PaymentHistory from '../pages/PaymentHistory';
import Pooja from '../pages/Pooja';
import PrivacyPolicy from '../pages/PrivacyPolicy';
import ProviderDeliveries from '../pages/ProviderDeliveries';
import ProviderDetails from '../pages/ProviderDetails';
import ProviderFinance from '../pages/ProviderFinance';
import ProviderWorkspace from '../pages/ProviderWorkspace';
import ServiceBookings from '../pages/ServiceBookings';
import ServicesCatalog from '../pages/ServicesCatalog';
import TermsOfUse from '../pages/TermsOfUse';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/services" element={<ServicesCatalog />} />
      <Route path="/catalog/services/:id" element={<CatalogServiceDetail />} />
      <Route path="/provider/:id" element={<ProviderDetails />} />
      <Route path="/pooja" element={<Pooja />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/terms" element={<TermsOfUse />} />
      <Route path="/privacy" element={<PrivacyPolicy />} />
      <Route path="/blog" element={<BlogPage />} />
      <Route path="/blog/:id" element={<ArticleDetailPage />} />

      <Route path="/kundli" element={<ProtectedRoute><Kundli /></ProtectedRoute>} />
      <Route path="/kundli-result" element={<ProtectedRoute><KundliResult /></ProtectedRoute>} />
      <Route path="/kundli-matching" element={<ProtectedRoute><KundliMatch /></ProtectedRoute>} />
      <Route path="/match-result" element={<ProtectedRoute><MatchResult /></ProtectedRoute>} />
      <Route path="/horoscopepage" element={<ProtectedRoute><HoroscopePage /></ProtectedRoute>} />
      <Route path="/profile/service-bookings" element={<ProtectedRoute><ServiceBookings /></ProtectedRoute>} />
      <Route path="/profile/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
      <Route path="/profile/payments" element={<ProtectedRoute><PaymentHistory /></ProtectedRoute>} />
      <Route path="/bookings/:bookingId/video" element={<ProtectedRoute><BookingVideoCall /></ProtectedRoute>} />

      <Route path="/provider/workspace" element={<ProviderRoute><ProviderWorkspace /></ProviderRoute>} />
      <Route path="/provider/deliveries" element={<ProviderRoute><ProviderDeliveries /></ProviderRoute>} />
      <Route path="/provider/finance" element={<ProviderRoute><ProviderFinance /></ProviderRoute>} />

      <Route path="/admin/providers" element={<AdminRoute><AdminProviders /></AdminRoute>} />
      <Route path="/admin/services" element={<AdminRoute><AdminServices /></AdminRoute>} />
      <Route path="/admin/finance" element={<AdminRoute><AdminFinance /></AdminRoute>} />
      <Route path="/admin/blog" element={<AdminRoute><AdminBlog /></AdminRoute>} />

      <Route path="*" element={<GenericPage />} />
    </Routes>
  );
}
