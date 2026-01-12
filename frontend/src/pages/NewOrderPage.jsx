import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ordersAPI, propertiesAPI, usersAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Switch } from '../components/ui/switch';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { 
  ArrowLeft, 
  CalendarIcon,
  Loader2,
  Save
} from 'lucide-react';
import { cn, formatDate } from '../lib/utils';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';

export default function NewOrderPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [properties, setProperties] = useState([]);
  const [cleaners, setCleaners] = useState([]);
  
  // Form state
  const [propertyId, setPropertyId] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [scheduledDate, setScheduledDate] = useState(null);
  const [scheduledTime, setScheduledTime] = useState('09:00');
  const [notes, setNotes] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [recurringInterval, setRecurringInterval] = useState('weekly');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [propertiesRes, cleanersRes] = await Promise.all([
        propertiesAPI.getAll(),
        usersAPI.getCleaners()
      ]);
      setProperties(propertiesRes.data);
      setCleaners(cleanersRes.data);
    } catch (error) {
      toast.error('Fehler beim Laden der Daten');
    } finally {
      setDataLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!propertyId || !scheduledDate) {
      toast.error('Bitte füllen Sie alle Pflichtfelder aus');
      return;
    }

    setLoading(true);
    try {
      await ordersAPI.create({
        property_id: propertyId,
        assigned_to: assignedTo || null,
        scheduled_date: format(scheduledDate, 'yyyy-MM-dd'),
        scheduled_time: scheduledTime,
        notes: notes || null,
        recurring,
        recurring_interval: recurring ? recurringInterval : null
      });
      
      toast.success('Auftrag erfolgreich erstellt');
      navigate('/auftraege');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Fehler beim Erstellen');
    } finally {
      setLoading(false);
    }
  };

  if (dataLoading) {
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
        <div className="p-6 lg:p-8 safe-bottom" data-testid="new-order-page">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigate(-1)}
              data-testid="back-btn"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 font-['Outfit']">Neuer Auftrag</h1>
              <p className="text-slate-600">Erstellen Sie einen neuen Reinigungsauftrag</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid gap-6 max-w-2xl">
              {/* Property Selection */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Objekt auswählen</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="property">Objekt *</Label>
                    <Select value={propertyId} onValueChange={setPropertyId}>
                      <SelectTrigger data-testid="property-select">
                        <SelectValue placeholder="Objekt auswählen" />
                      </SelectTrigger>
                      <SelectContent>
                        {properties.map(prop => (
                          <SelectItem key={prop.id} value={prop.id}>
                            {prop.name} - {prop.customer_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {properties.length === 0 && (
                      <p className="text-sm text-slate-500">
                        Keine Objekte vorhanden. 
                        <Button 
                          variant="link" 
                          className="px-1"
                          onClick={() => navigate('/objekte/neu')}
                        >
                          Objekt erstellen
                        </Button>
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Assignment */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Zuweisung</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="cleaner">Mitarbeiter zuweisen</Label>
                    <Select value={assignedTo} onValueChange={setAssignedTo}>
                      <SelectTrigger data-testid="cleaner-select">
                        <SelectValue placeholder="Mitarbeiter auswählen (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Nicht zugewiesen</SelectItem>
                        {cleaners.map(cleaner => (
                          <SelectItem key={cleaner.id} value={cleaner.id}>
                            {cleaner.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>

              {/* Scheduling */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Termin</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Datum *</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !scheduledDate && "text-muted-foreground"
                            )}
                            data-testid="date-picker-btn"
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {scheduledDate ? format(scheduledDate, 'dd.MM.yyyy', { locale: de }) : 'Datum wählen'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={scheduledDate}
                            onSelect={setScheduledDate}
                            locale={de}
                            data-testid="calendar"
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="time">Uhrzeit</Label>
                      <Input
                        id="time"
                        type="time"
                        value={scheduledTime}
                        onChange={(e) => setScheduledTime(e.target.value)}
                        data-testid="time-input"
                      />
                    </div>
                  </div>

                  {/* Recurring */}
                  <div className="flex items-center justify-between pt-4 border-t">
                    <div className="space-y-0.5">
                      <Label>Wiederkehrend</Label>
                      <p className="text-sm text-slate-500">
                        Automatisch wiederholende Aufträge erstellen
                      </p>
                    </div>
                    <Switch
                      checked={recurring}
                      onCheckedChange={setRecurring}
                      data-testid="recurring-switch"
                    />
                  </div>

                  {recurring && (
                    <div className="space-y-2">
                      <Label>Wiederholungsintervall</Label>
                      <Select value={recurringInterval} onValueChange={setRecurringInterval}>
                        <SelectTrigger data-testid="interval-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="daily">Täglich</SelectItem>
                          <SelectItem value="weekly">Wöchentlich</SelectItem>
                          <SelectItem value="biweekly">Alle 2 Wochen</SelectItem>
                          <SelectItem value="monthly">Monatlich</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Notes */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Notizen</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder="Besondere Anweisungen oder Hinweise..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="min-h-[100px]"
                    data-testid="notes-textarea"
                  />
                </CardContent>
              </Card>

              {/* Submit */}
              <div className="flex gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate(-1)}
                  className="flex-1"
                >
                  Abbrechen
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="flex-1"
                  data-testid="submit-btn"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Auftrag erstellen
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </main>

      <MobileNav />
    </div>
  );
}
