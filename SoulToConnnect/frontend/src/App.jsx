import { useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { ToastContainer, cssTransition } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './styles/toast.css';

import AIChatWidget from './components/chat/AIChatWidget';
import Footer from './components/layout/Footer';
import Navbar from './components/layout/Navbar';
import { AuthProvider } from './contexts/AuthContext';
import { PaymentProvider } from './contexts/PaymentContext';
import { SocketProvider } from './contexts/SocketContext';
import ExpertForm from './pages/ExpertForm';
import ProfileModal from './pages/ProfileModel';
import ScrollToTop from './pages/ScrollToTop';
import AppRoutes from './routes/AppRoutes';

const SoulToastTransition = cssTransition({
  enter: 'soul-toast-enter',
  exit: 'soul-toast-exit',
  appendPosition: false,
  collapse: true,
  collapseDuration: 220,
});

function App() {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [addExpert, setAddExpert] = useState(false);

  return (
    <AuthProvider>
      <SocketProvider>
        <PaymentProvider>
          <BrowserRouter>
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
              style={{ top: '88px', zIndex: 10000 }}
            />

            <div className="flex min-h-screen flex-col bg-[var(--bg)] font-sans">
              <Navbar
                onProfileClick={() => setIsProfileOpen(true)}
                onAddExpertClick={() => setAddExpert(true)}
              />

              <main className="flex-grow pt-16">
                <ScrollToTop />
                <AppRoutes />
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
          </BrowserRouter>
        </PaymentProvider>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
