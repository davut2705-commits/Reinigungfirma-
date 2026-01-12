import { useAuth } from '../lib/auth';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { 
  UserCircle, 
  Mail, 
  Phone,
  LogOut,
  ArrowLeft
} from 'lucide-react';
import { getRoleLabel } from '../lib/utils';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, logout, isCleaner } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {!isCleaner && <Sidebar />}
      
      <main className={`flex-1 ${!isCleaner ? 'lg:ml-64' : ''}`}>
        <div className="p-6 lg:p-8 safe-bottom max-w-2xl mx-auto" data-testid="profile-page">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            {isCleaner && (
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => navigate(-1)}
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
            )}
            <div>
              <h1 className="text-2xl font-bold text-slate-900 font-['Outfit']">Mein Profil</h1>
              <p className="text-slate-600">Ihre Kontoinformationen</p>
            </div>
          </div>

          <div className="space-y-6">
            {/* Profile Card */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col items-center text-center">
                  <div className="w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                    <UserCircle className="w-16 h-16 text-blue-600" />
                  </div>
                  <h2 className="text-xl font-semibold text-slate-900">{user?.name}</h2>
                  <Badge className="mt-2" variant="secondary">
                    {getRoleLabel(user?.role)}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Contact Info */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Kontaktdaten</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center">
                    <Mail className="w-5 h-5 text-slate-600" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">E-Mail</p>
                    <p className="font-medium text-slate-900">{user?.email}</p>
                  </div>
                </div>
                {user?.phone && (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center">
                      <Phone className="w-5 h-5 text-slate-600" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Telefon</p>
                      <p className="font-medium text-slate-900">{user?.phone}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Logout Button */}
            <Button
              variant="outline"
              className="w-full text-red-600 hover:text-red-700 hover:bg-red-50"
              onClick={handleLogout}
              data-testid="logout-btn"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Abmelden
            </Button>
          </div>
        </div>
      </main>

      <MobileNav />
    </div>
  );
}
