import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ordersAPI, timeEntriesAPI } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { ScrollArea } from '../components/ui/scroll-area';
import { 
  Clock, 
  MapPin, 
  Play, 
  Square,
  CheckCircle2,
  ClipboardList,
  Loader2
} from 'lucide-react';
import { formatDate, formatTime, getStatusLabel, getStatusClass, formatDuration } from '../lib/utils';
import { toast } from 'sonner';
import MobileNav from '../components/MobileNav';

export default function EmployeeDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [todaysOrders, setTodaysOrders] = useState([]);
  const [activeTimeEntry, setActiveTimeEntry] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [ordersRes, activeRes] = await Promise.all([
        ordersAPI.getToday(),
        timeEntriesAPI.getActive()
      ]);
      
      setTodaysOrders(ordersRes.data);
      setActiveTimeEntry(activeRes.data);
    } catch (error) {
      toast.error('Fehler beim Laden der Daten');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Timer effect
  useEffect(() => {
    let interval;
    if (activeTimeEntry) {
      const startTime = new Date(activeTimeEntry.start_time);
      
      const updateElapsed = () => {
        const now = new Date();
        const diff = Math.floor((now - startTime) / 1000);
        setElapsedTime(diff);
      };
      
      updateElapsed();
      interval = setInterval(updateElapsed, 1000);
    } else {
      setElapsedTime(0);
    }
    
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [activeTimeEntry]);

  const formatElapsedTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStartWork = async (orderId) => {
    setActionLoading(true);
    try {
      const response = await timeEntriesAPI.start(orderId);
      setActiveTimeEntry(response.data);
      toast.success('Arbeitszeit gestartet');
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Fehler beim Starten');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStopWork = async () => {
    setActionLoading(true);
    try {
      await timeEntriesAPI.stop();
      setActiveTimeEntry(null);
      toast.success('Arbeitszeit gestoppt');
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Fehler beim Stoppen');
    } finally {
      setActionLoading(false);
    }
  };

  const getActiveOrder = () => {
    if (!activeTimeEntry) return null;
    return todaysOrders.find(o => o.id === activeTimeEntry.order_id);
  };

  const activeOrder = getActiveOrder();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50" data-testid="employee-dashboard">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-4 py-4">
        <div className="max-w-md mx-auto">
          <h1 className="text-xl font-bold text-slate-900 font-['Outfit']">
            Hallo, {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-600">
            {formatDate(new Date().toISOString())}
          </p>
        </div>
      </header>

      <main className="max-w-md mx-auto p-4 safe-bottom">
        {/* Active Time Tracking */}
        {activeTimeEntry && (
          <Card className="mb-6 border-green-200 bg-green-50">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse-dot" />
                  <span className="text-sm font-medium text-green-700">Arbeitszeit läuft</span>
                </div>
                <span className="text-2xl font-mono font-bold text-green-700" data-testid="elapsed-time">
                  {formatElapsedTime(elapsedTime)}
                </span>
              </div>
              {activeOrder && (
                <div className="mb-4 p-3 bg-white rounded-lg">
                  <p className="font-medium text-slate-900">{activeOrder.property_name}</p>
                  <p className="text-sm text-slate-600 flex items-center gap-1 mt-1">
                    <MapPin className="w-4 h-4" />
                    {activeOrder.property_address}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Button 
                  variant="outline"
                  className="time-button bg-white"
                  onClick={() => navigate(`/checkliste/${activeOrder?.id}`)}
                  data-testid="open-checklist-btn"
                >
                  <ClipboardList className="w-5 h-5 mr-2" />
                  Checkliste
                </Button>
                <Button 
                  variant="destructive"
                  className="time-button"
                  onClick={handleStopWork}
                  disabled={actionLoading}
                  data-testid="stop-work-btn"
                >
                  {actionLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <Square className="w-5 h-5 mr-2" />
                      Stoppen
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Today's Tasks */}
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Heutige Aufgaben</h2>
        
        {todaysOrders.length === 0 ? (
          <div className="empty-state bg-white rounded-xl p-8">
            <ClipboardList className="empty-state-icon" />
            <p className="text-slate-600 mb-2">Keine Aufgaben für heute</p>
            <p className="text-sm text-slate-500">Genießen Sie Ihren freien Tag!</p>
          </div>
        ) : (
          <ScrollArea className="h-[calc(100vh-350px)]">
            <div className="space-y-3">
              {todaysOrders.map((order) => {
                const isActive = activeTimeEntry?.order_id === order.id;
                const canStart = !activeTimeEntry && order.status !== 'completed';
                
                return (
                  <Card 
                    key={order.id}
                    className={`overflow-hidden ${isActive ? 'ring-2 ring-green-500' : ''}`}
                    data-testid={`task-card-${order.id}`}
                  >
                    <CardContent className="p-0">
                      <div 
                        className={`task-card task-border-${order.status.replace('_', '-')} m-0 rounded-none border-0`}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="font-medium text-slate-900">{order.property_name}</h3>
                            <p className="text-sm text-slate-600">{order.customer_name}</p>
                          </div>
                          <Badge className={`${getStatusClass(order.status)} status-badge`}>
                            {getStatusLabel(order.status)}
                          </Badge>
                        </div>
                        
                        <div className="flex items-center gap-4 text-sm text-slate-600 mb-4">
                          <span className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {order.scheduled_time || '09:00'}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-4 h-4" />
                            {order.property_address?.split(',')[0]}
                          </span>
                        </div>

                        {order.status === 'completed' ? (
                          <div className="flex items-center gap-2 text-green-600">
                            <CheckCircle2 className="w-5 h-5" />
                            <span className="font-medium">Erledigt</span>
                          </div>
                        ) : canStart ? (
                          <Button 
                            className="w-full time-button bg-blue-600 hover:bg-blue-700"
                            onClick={() => handleStartWork(order.id)}
                            disabled={actionLoading}
                            data-testid={`start-work-btn-${order.id}`}
                          >
                            {actionLoading ? (
                              <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                              <>
                                <Play className="w-5 h-5 mr-2" />
                                Arbeitszeit starten
                              </>
                            )}
                          </Button>
                        ) : isActive ? (
                          <Button 
                            variant="outline"
                            className="w-full time-button"
                            onClick={() => navigate(`/checkliste/${order.id}`)}
                            data-testid={`goto-checklist-btn-${order.id}`}
                          >
                            <ClipboardList className="w-5 h-5 mr-2" />
                            Zur Checkliste
                          </Button>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </main>

      <MobileNav />
    </div>
  );
}
