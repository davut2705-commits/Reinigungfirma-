import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { dashboardAPI, ordersAPI, invoicesAPI } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { ScrollArea } from '../components/ui/scroll-area';
import { 
  ClipboardList, 
  Users, 
  FileText, 
  CheckCircle2, 
  Clock, 
  MapPin,
  ArrowRight,
  Plus,
  Loader2
} from 'lucide-react';
import { formatDate, formatTime, getStatusLabel, getStatusClass, formatCurrency } from '../lib/utils';
import { toast } from 'sonner';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [todaysOrders, setTodaysOrders] = useState([]);
  const [pendingInvoices, setPendingInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [statsRes, ordersRes, invoicesRes] = await Promise.all([
        dashboardAPI.getStats(),
        ordersAPI.getToday(),
        invoicesAPI.getAll({ status: 'pending' })
      ]);
      
      setStats(statsRes.data);
      setTodaysOrders(ordersRes.data);
      setPendingInvoices(invoicesRes.data.slice(0, 5));
    } catch (error) {
      toast.error('Fehler beim Laden der Dashboard-Daten');
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Heutige Aufträge',
      value: stats?.todays_orders || 0,
      icon: ClipboardList,
      color: 'bg-blue-50 text-blue-600',
      onClick: () => navigate('/auftraege')
    },
    {
      title: 'Mitarbeiter aktiv',
      value: stats?.employees_active || 0,
      icon: Users,
      color: 'bg-green-50 text-green-600',
      onClick: () => navigate('/mitarbeiter-verwaltung')
    },
    {
      title: 'Offene Rechnungen',
      value: stats?.open_invoices || 0,
      icon: FileText,
      color: 'bg-amber-50 text-amber-600',
      onClick: () => navigate('/rechnungen')
    },
    {
      title: 'Heute erledigt',
      value: stats?.completed_today || 0,
      icon: CheckCircle2,
      color: 'bg-emerald-50 text-emerald-600',
      onClick: () => navigate('/auftraege')
    }
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      
      <main className="flex-1 lg:ml-64">
        <div className="p-6 lg:p-8 safe-bottom" data-testid="admin-dashboard">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900 font-['Outfit']">
              Guten Tag, {user?.name?.split(' ')[0]}
            </h1>
            <p className="text-slate-600 mt-1">
              Hier ist Ihre Übersicht für heute
            </p>
          </div>

          {/* Stats Grid */}
          <div className="dashboard-grid mb-8">
            {statCards.map((stat, index) => (
              <Card 
                key={index}
                className="stat-card cursor-pointer"
                onClick={stat.onClick}
                data-testid={`stat-card-${index}`}
              >
                <div className={`stat-icon ${stat.color}`}>
                  <stat.icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">{stat.title}</p>
                  <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
                </div>
              </Card>
            ))}
          </div>

          {/* Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Today's Orders */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-semibold">Heutige Aufträge</CardTitle>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => navigate('/auftraege')}
                  data-testid="view-all-orders-btn"
                >
                  Alle anzeigen
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  {todaysOrders.length === 0 ? (
                    <div className="empty-state py-8">
                      <ClipboardList className="empty-state-icon" />
                      <p className="text-slate-600">Keine Aufträge für heute</p>
                      <Button 
                        className="mt-4" 
                        onClick={() => navigate('/auftraege/neu')}
                        data-testid="create-order-btn"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Auftrag erstellen
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {todaysOrders.map((order) => (
                        <div 
                          key={order.id}
                          className={`task-card task-border-${order.status.replace('_', '-')} cursor-pointer`}
                          onClick={() => navigate(`/auftraege/${order.id}`)}
                          data-testid={`order-card-${order.id}`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="font-medium text-slate-900">{order.property_name}</h3>
                            <Badge className={`${getStatusClass(order.status)} status-badge`}>
                              {getStatusLabel(order.status)}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-slate-600">
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {order.scheduled_time || '09:00'}
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-4 h-4" />
                              {order.property_address?.split(',')[0]}
                            </span>
                          </div>
                          {order.assigned_to_name && (
                            <p className="text-sm text-slate-500 mt-2">
                              Zugewiesen: {order.assigned_to_name}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Pending Invoices */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-semibold">Offene Rechnungen</CardTitle>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => navigate('/rechnungen')}
                  data-testid="view-all-invoices-btn"
                >
                  Alle anzeigen
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  {pendingInvoices.length === 0 ? (
                    <div className="empty-state py-8">
                      <FileText className="empty-state-icon" />
                      <p className="text-slate-600">Keine offenen Rechnungen</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {pendingInvoices.map((invoice) => (
                        <div 
                          key={invoice.id}
                          className="task-card task-border-open"
                          data-testid={`invoice-card-${invoice.id}`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="font-medium text-slate-900">{invoice.customer_name}</h3>
                            <span className="font-semibold text-slate-900">
                              {formatCurrency(invoice.amount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm text-slate-600">
                            <span>Fällig: {formatDate(invoice.due_date)}</span>
                            <Badge className={`${getStatusClass(invoice.status)} status-badge`}>
                              {getStatusLabel(invoice.status)}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div className="mt-8">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Schnellaktionen</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Button 
                variant="outline" 
                className="h-auto py-4 flex flex-col gap-2"
                onClick={() => navigate('/auftraege/neu')}
                data-testid="quick-new-order-btn"
              >
                <ClipboardList className="w-5 h-5" />
                <span>Neuer Auftrag</span>
              </Button>
              <Button 
                variant="outline" 
                className="h-auto py-4 flex flex-col gap-2"
                onClick={() => navigate('/kunden/neu')}
                data-testid="quick-new-customer-btn"
              >
                <Users className="w-5 h-5" />
                <span>Neuer Kunde</span>
              </Button>
              <Button 
                variant="outline" 
                className="h-auto py-4 flex flex-col gap-2"
                onClick={() => navigate('/objekte/neu')}
                data-testid="quick-new-property-btn"
              >
                <MapPin className="w-5 h-5" />
                <span>Neues Objekt</span>
              </Button>
              <Button 
                variant="outline" 
                className="h-auto py-4 flex flex-col gap-2"
                onClick={() => navigate('/rechnungen/neu')}
                data-testid="quick-new-invoice-btn"
              >
                <FileText className="w-5 h-5" />
                <span>Neue Rechnung</span>
              </Button>
            </div>
          </div>
        </div>
      </main>

      <MobileNav />
    </div>
  );
}
