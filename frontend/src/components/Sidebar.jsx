import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { 
  LayoutDashboard, 
  ClipboardList, 
  Users, 
  Building2, 
  FileText,
  Calendar,
  Settings,
  LogOut,
  Sparkles,
  UserCircle,
  Brain,
  CheckCircle2,
  Store
} from 'lucide-react';
import { Button } from './ui/button';
import { cn } from '../lib/utils';

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'office'] },
  { path: '/auftraege', label: 'Aufträge', icon: ClipboardList, roles: ['admin', 'office'] },
  { path: '/kunden', label: 'Kunden', icon: Users, roles: ['admin', 'office'] },
  { path: '/objekte', label: 'Objekte', icon: Building2, roles: ['admin', 'office'] },
  { path: '/mitarbeiter-verwaltung', label: 'Mitarbeiter', icon: UserCircle, roles: ['admin'] },
  { path: '/planung', label: 'Planung', icon: Calendar, roles: ['admin', 'office'] },
  { path: '/rechnungen', label: 'Rechnungen', icon: FileText, roles: ['admin', 'office'] },
  { type: 'divider', roles: ['admin', 'office'] },
  { path: '/ki-analyse', label: 'KI-Analyse', icon: Brain, roles: ['admin', 'office'] },
  { path: '/qualitaetskontrolle', label: 'Qualitätskontrolle', icon: CheckCircle2, roles: ['admin', 'office', 'cleaner'] },
  { path: '/marktplatz', label: 'Marktplatz', icon: Store, roles: ['admin', 'office'] },
];

export default function Sidebar() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const filteredNavItems = navItems.filter(item => 
    item.roles.includes(user?.role)
  );

  return (
    <aside className="sidebar hidden lg:flex" data-testid="sidebar">
      {/* Logo */}
      <div className="p-6 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold font-['Outfit'] text-slate-900">CleanFlow</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1">
        {filteredNavItems.map((item, index) => (
          item.type === 'divider' ? (
            <div key={`divider-${index}`} className="h-px bg-slate-100 my-3" />
          ) : (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                )
              }
              data-testid={`nav-${item.path.slice(1)}`}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </NavLink>
          )
        ))}
      </nav>

      {/* User Section */}
      <div className="p-4 border-t border-slate-100">
        <div className="flex items-center gap-3 px-4 py-3 mb-2">
          <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center">
            <UserCircle className="w-6 h-6 text-slate-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">{user?.name}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          className="w-full justify-start text-slate-600 hover:text-red-600 hover:bg-red-50"
          onClick={handleLogout}
          data-testid="logout-btn"
        >
          <LogOut className="w-5 h-5 mr-3" />
          Abmelden
        </Button>
      </div>
    </aside>
  );
}
