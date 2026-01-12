import { useState, useEffect } from 'react';
import { ordersAPI, usersAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Calendar } from '../components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { ScrollArea } from '../components/ui/scroll-area';
import { 
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  User,
  Loader2
} from 'lucide-react';
import { formatDate, getStatusLabel, getStatusClass } from '../lib/utils';
import { toast } from 'sonner';
import { format, addDays, startOfWeek, addWeeks, subWeeks } from 'date-fns';
import { de } from 'date-fns/locale';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';

export default function PlanningPage() {
  const [orders, setOrders] = useState([]);
  const [cleaners, setCleaners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentWeek, setCurrentWeek] = useState(startOfWeek(new Date(), { locale: de }));
  const [selectedDate, setSelectedDate] = useState(new Date());

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [ordersRes, cleanersRes] = await Promise.all([
        ordersAPI.getAll(),
        usersAPI.getCleaners()
      ]);
      setOrders(ordersRes.data);
      setCleaners(cleanersRes.data);
    } catch (error) {
      toast.error('Fehler beim Laden der Daten');
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async (orderId, cleanerId) => {
    try {
      await ordersAPI.update(orderId, { assigned_to: cleanerId || null });
      setOrders(prev => prev.map(o => 
        o.id === orderId 
          ? { 
              ...o, 
              assigned_to: cleanerId || null,
              assigned_to_name: cleaners.find(c => c.id === cleanerId)?.name || null
            }
          : o
      ));
      toast.success('Zuweisung aktualisiert');
    } catch (error) {
      toast.error('Fehler beim Zuweisen');
    }
  };

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentWeek, i));

  const getOrdersForDate = (date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return orders.filter(o => o.scheduled_date === dateStr);
  };

  const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
  const selectedOrders = orders.filter(o => o.scheduled_date === selectedDateStr);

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
        <div className="p-6 lg:p-8 safe-bottom" data-testid="planning-page">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900 font-['Outfit']">Planung</h1>
            <p className="text-slate-600">Übersicht und Zuweisung von Aufträgen</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Week Overview */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg">Wochenübersicht</CardTitle>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setCurrentWeek(subWeeks(currentWeek, 1))}
                    data-testid="prev-week-btn"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm font-medium min-w-[140px] text-center">
                    {format(currentWeek, 'dd.MM.', { locale: de })} - {format(addDays(currentWeek, 6), 'dd.MM.yyyy', { locale: de })}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setCurrentWeek(addWeeks(currentWeek, 1))}
                    data-testid="next-week-btn"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-2">
                  {weekDays.map((day, index) => {
                    const dayOrders = getOrdersForDate(day);
                    const isSelected = format(day, 'yyyy-MM-dd') === selectedDateStr;
                    const isToday = format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
                    
                    return (
                      <div
                        key={index}
                        className={`
                          p-2 rounded-lg cursor-pointer transition-all text-center
                          ${isSelected ? 'bg-blue-100 ring-2 ring-blue-500' : 'hover:bg-slate-100'}
                          ${isToday && !isSelected ? 'bg-green-50' : ''}
                        `}
                        onClick={() => setSelectedDate(day)}
                        data-testid={`day-${format(day, 'yyyy-MM-dd')}`}
                      >
                        <p className="text-xs text-slate-500 uppercase">
                          {format(day, 'EEE', { locale: de })}
                        </p>
                        <p className={`text-lg font-semibold ${isToday ? 'text-green-600' : 'text-slate-900'}`}>
                          {format(day, 'd')}
                        </p>
                        {dayOrders.length > 0 && (
                          <div className="mt-1 flex justify-center gap-1 flex-wrap">
                            <Badge 
                              variant="secondary" 
                              className="text-xs px-1.5 py-0"
                            >
                              {dayOrders.length}
                            </Badge>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Calendar */}
            <Card className="hidden lg:block">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Kalender</CardTitle>
              </CardHeader>
              <CardContent>
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => date && setSelectedDate(date)}
                  locale={de}
                  className="rounded-md"
                />
              </CardContent>
            </Card>
          </div>

          {/* Selected Date Orders */}
          <Card className="mt-6">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg">
                Aufträge am {format(selectedDate, 'dd. MMMM yyyy', { locale: de })}
              </CardTitle>
              <Badge variant="secondary">{selectedOrders.length} Aufträge</Badge>
            </CardHeader>
            <CardContent>
              {selectedOrders.length === 0 ? (
                <p className="text-center text-slate-500 py-8">
                  Keine Aufträge für diesen Tag
                </p>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3">
                    {selectedOrders.map(order => (
                      <div
                        key={order.id}
                        className="p-4 bg-slate-50 rounded-lg"
                        data-testid={`planning-order-${order.id}`}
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
                        
                        <div className="flex items-center gap-4 text-sm text-slate-600 mb-3">
                          <span className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {order.scheduled_time || '09:00'}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-4 h-4" />
                            {order.property_address?.split(',')[0]}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-slate-400" />
                          <Select 
                            value={order.assigned_to || 'none'} 
                            onValueChange={(value) => handleAssign(order.id, value === 'none' ? null : value)}
                          >
                            <SelectTrigger 
                              className="flex-1"
                              data-testid={`assign-select-${order.id}`}
                            >
                              <SelectValue placeholder="Mitarbeiter zuweisen" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Nicht zugewiesen</SelectItem>
                              {cleaners.map(cleaner => (
                                <SelectItem key={cleaner.id} value={cleaner.id}>
                                  {cleaner.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <MobileNav />
    </div>
  );
}
