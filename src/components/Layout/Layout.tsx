import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useGuardianEvolution } from '../../hooks/useGuardianEvolution';
import { useStreakMilestone } from '../../hooks/useStreakMilestone';
import Sidebar from './Sidebar';
import Header from './Header';
import Footer from './Footer';
import VersionHistoryModal from './VersionHistoryModal';
import AdrenalineBoxFixed from '../AdrenalineBoxFixed';
import NotificationPanel from '../NotificationPanel';
import GuardianEvolutionModal from '../GuardianEvolutionModal';

const Layout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const { isEstudiante } = useAuth();

  // Guardian evolution + streak milestones (only meaningful for students)
  const { evolutionEvent, clearEvolution } = useGuardianEvolution();
  useStreakMilestone();

  return (
    <div className="flex h-dvh min-h-[100svh] overflow-hidden bg-gradient-soft">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          onMenuClick={() => setSidebarOpen(true)}
          isMenuOpen={sidebarOpen}
          onNotificationClick={() => setNotificationOpen(true)}
        />
        
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>

        {/* Footer with Copyright and Version */}
        <Footer onVersionClick={() => setVersionModalOpen(true)} />
      </div>

      {/* Notification Panel */}
      <NotificationPanel 
        isOpen={notificationOpen}
        onClose={() => setNotificationOpen(false)}
      />

      {/* Version History Modal */}
      <VersionHistoryModal 
        isOpen={versionModalOpen}
        onClose={() => setVersionModalOpen(false)}
      />

      {/* Adrenaline Box for Students */}
      {isEstudiante && <AdrenalineBoxFixed />}

      {/* Guardian Evolution Modal */}
      {evolutionEvent && (
        <GuardianEvolutionModal event={evolutionEvent} onClose={clearEvolution} />
      )}
    </div>
  );
};

export default Layout;
