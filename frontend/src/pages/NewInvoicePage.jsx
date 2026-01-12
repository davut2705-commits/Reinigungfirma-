import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoicesAPI, customersAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Calendar } from '../components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { 
  ArrowLeft, 
  CalendarIcon,
  Loader2,
  Save,
  Plus,
  Trash2
} from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';

export default function NewInvoicePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);
  
  // Form state
  const [customerId, setCustomerId] = useState('');
  const [dueDate, setDueDate] = useState(null);
  const [serviceDate, setServiceDate] = useState(null);
  const [servicePeriodStart, setServicePeriodStart] = useState(null);
  const [servicePeriodEnd, setServicePeriodEnd] = useState(null);
  const [notes, setNotes] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('Zahlbar innerhalb von 14 Tagen ohne Abzug');
  
  // Line items
  const [lineItems, setLineItems] = useState([
    { description: '', quantity: 1, unit: 'Std', unit_price: 0 }
  ]);

  useEffect(() => {
    loadData();
    // Set default due date to 14 days from now
    const defaultDue = new Date();
    defaultDue.setDate(defaultDue.getDate() + 14);
    setDueDate(defaultDue);
    setServiceDate(new Date());
  }, []);

  const loadData = async () => {
    try {
      const response = await customersAPI.getAll();
      setCustomers(response.data);
    } catch (error) {
      toast.error('Fehler beim Laden der Daten');
    } finally {
      setDataLoading(false);
    }
  };

  const addLineItem = () => {
    setLineItems([...lineItems, { description: '', quantity: 1, unit: 'Std', unit_price: 0 }]);
  };

  const removeLineItem = (index) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter((_, i) => i !== index));
    }
  };

  const updateLineItem = (index, field, value) => {
    const updated = [...lineItems];
    updated[index][field] = field === 'quantity' || field === 'unit_price' 
      ? parseFloat(value) || 0 
      : value;
    setLineItems(updated);
  };

  const calculateSubtotal = () => {
    return lineItems.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
  };

  const calculateTax = () => {
    return calculateSubtotal() * 0.19;
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTax();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!customerId || !dueDate) {
      toast.error('Bitte füllen Sie alle Pflichtfelder aus');
      return;
    }

    const validLineItems = lineItems.filter(item => item.description && item.unit_price > 0);
    if (validLineItems.length === 0) {
      toast.error('Bitte fügen Sie mindestens eine Position hinzu');
      return;
    }

    setLoading(true);
    try {
      await invoicesAPI.create({
        customer_id: customerId,
        line_items: validLineItems,
        due_date: format(dueDate, 'dd.MM.yyyy'),
        service_date: serviceDate ? format(serviceDate, 'dd.MM.yyyy') : null,
        service_period_start: servicePeriodStart ? format(servicePeriodStart, 'dd.MM.yyyy') : null,
        service_period_end: servicePeriodEnd ? format(servicePeriodEnd, 'dd.MM.yyyy') : null,
        notes: notes || null,
        payment_terms: paymentTerms
      });
      
      toast.success('Rechnung erfolgreich erstellt');
      navigate('/rechnungen');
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
        <div className="p-6 lg:p-8 safe-bottom" data-testid="new-invoice-page">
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
              <h1 className="text-2xl font-bold text-slate-900 font-['Outfit']">Neue Rechnung</h1>
              <p className="text-slate-600">Erstellen Sie eine vollständige Rechnung</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid gap-6 max-w-4xl">
              {/* Customer Selection */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Rechnungsempfänger</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="customer">Kunde auswählen *</Label>
                    <Select value={customerId} onValueChange={setCustomerId}>
                      <SelectTrigger data-testid="customer-select">
                        <SelectValue placeholder="Kunde auswählen" />
                      </SelectTrigger>
                      <SelectContent>
                        {customers.map(customer => (
                          <SelectItem key={customer.id} value={customer.id}>
                            {customer.name} {customer.address ? `- ${customer.address}` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>

              {/* Dates */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Rechnungsdaten</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label>Fälligkeitsdatum *</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !dueDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {dueDate ? format(dueDate, 'dd.MM.yyyy', { locale: de }) : 'Wählen'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={dueDate}
                            onSelect={setDueDate}
                            locale={de}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    <div className="space-y-2">
                      <Label>Leistungsdatum</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !serviceDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {serviceDate ? format(serviceDate, 'dd.MM.yyyy', { locale: de }) : 'Wählen'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={serviceDate}
                            onSelect={setServiceDate}
                            locale={de}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    <div className="space-y-2">
                      <Label>Zeitraum von</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !servicePeriodStart && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {servicePeriodStart ? format(servicePeriodStart, 'dd.MM.yyyy', { locale: de }) : 'Optional'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={servicePeriodStart}
                            onSelect={setServicePeriodStart}
                            locale={de}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    <div className="space-y-2">
                      <Label>Zeitraum bis</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !servicePeriodEnd && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {servicePeriodEnd ? format(servicePeriodEnd, 'dd.MM.yyyy', { locale: de }) : 'Optional'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={servicePeriodEnd}
                            onSelect={setServicePeriodEnd}
                            locale={de}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Line Items */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-lg">Rechnungspositionen</CardTitle>
                  <Button type="button" variant="outline" size="sm" onClick={addLineItem}>
                    <Plus className="w-4 h-4 mr-1" />
                    Position
                  </Button>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="grid grid-cols-12 gap-2 text-sm font-medium text-slate-600 pb-2 border-b">
                      <div className="col-span-5">Beschreibung</div>
                      <div className="col-span-2">Menge</div>
                      <div className="col-span-1">Einheit</div>
                      <div className="col-span-2">Einzelpreis</div>
                      <div className="col-span-1">Gesamt</div>
                      <div className="col-span-1"></div>
                    </div>

                    {/* Items */}
                    {lineItems.map((item, index) => (
                      <div key={index} className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-5">
                          <Input
                            placeholder="Leistungsbeschreibung"
                            value={item.description}
                            onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            min="0"
                            step="0.5"
                            value={item.quantity}
                            onChange={(e) => updateLineItem(index, 'quantity', e.target.value)}
                          />
                        </div>
                        <div className="col-span-1">
                          <Select value={item.unit} onValueChange={(v) => updateLineItem(index, 'unit', v)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Std">Std</SelectItem>
                              <SelectItem value="Stk">Stk</SelectItem>
                              <SelectItem value="qm">qm</SelectItem>
                              <SelectItem value="Pausch.">Pausch.</SelectItem>
                              <SelectItem value="Monat">Monat</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            value={item.unit_price || ''}
                            onChange={(e) => updateLineItem(index, 'unit_price', e.target.value)}
                          />
                        </div>
                        <div className="col-span-1 text-right font-medium">
                          {formatCurrency(item.quantity * item.unit_price)}
                        </div>
                        <div className="col-span-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeLineItem(index)}
                            disabled={lineItems.length === 1}
                          >
                            <Trash2 className="w-4 h-4 text-slate-400" />
                          </Button>
                        </div>
                      </div>
                    ))}

                    {/* Totals */}
                    <div className="border-t pt-4 space-y-2">
                      <div className="flex justify-end gap-8">
                        <span className="text-slate-600">Nettobetrag:</span>
                        <span className="font-medium w-24 text-right">{formatCurrency(calculateSubtotal())}</span>
                      </div>
                      <div className="flex justify-end gap-8">
                        <span className="text-slate-600">MwSt. (19%):</span>
                        <span className="font-medium w-24 text-right">{formatCurrency(calculateTax())}</span>
                      </div>
                      <div className="flex justify-end gap-8 text-lg">
                        <span className="font-semibold">Gesamtbetrag:</span>
                        <span className="font-bold w-24 text-right">{formatCurrency(calculateTotal())}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Additional Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Zusätzliche Angaben</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Zahlungsbedingungen</Label>
                    <Input
                      value={paymentTerms}
                      onChange={(e) => setPaymentTerms(e.target.value)}
                      placeholder="z.B. Zahlbar innerhalb von 14 Tagen ohne Abzug"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Bemerkungen</Label>
                    <Textarea
                      placeholder="Zusätzliche Hinweise für den Kunden..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="min-h-[80px]"
                    />
                  </div>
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
                      Rechnung erstellen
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
