import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { 
  LayoutDashboard, 
  ClipboardList, 
  Bell,
  UserCircle,
  LogOut
} from 'lucide-react';
import { cn } from '../lib/utils';

export default function MobileNav() {
  const navigate = useNavigate();
  const { user, logout, isCleaner, canManage } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Different nav items based on role
  const cleanerNavItems = [
    { path: '/mitarbeiter', label: 'Aufgaben', icon: ClipboardList },
    { path: '/benachrichtigungen', label: 'Meldungen', icon: Bell },
    { path: '/profil', label: 'Profil', icon: UserCircle },
  ];

  const adminNavItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/auftraege', label: 'Aufträge', icon: ClipboardList },
    { path: '/benachrichtigungen', label: 'Meldungen', icon: Bell },
    { path: '/profil', label: 'Profil', icon: UserCircle },
  ];

  const navItems = isCleaner ? cleanerNavItems : adminNavItems;

  return (
    <nav className="mobile-nav lg:hidden" data-testid="mobile-nav">
      <div className="flex items-center justify-around py-2">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-colors min-w-[60px]',
                isActive
                  ? 'text-blue-600'
                  : 'text-slate-500'
              )
            }
            data-testid={`mobile-nav-${item.path.slice(1)}`}
          >
            <item.icon className="w-6 h-6" />
            <span className="text-xs font-medium">{item.label}</span>
          </NavLink>
        ))}
        <button
          onClick={handleLogout}
          className="flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-colors min-w-[60px] text-slate-500"
          data-testid="mobile-logout-btn"
        >
          <LogOut className="w-6 h-6" />
          <span className="text-xs font-medium">Abmelden</span>
        </button>
      </div>
    </nav>
  );
}
