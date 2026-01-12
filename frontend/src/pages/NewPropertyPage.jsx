import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { propertiesAPI, customersAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { 
  ArrowLeft, 
  Loader2,
  Save,
  Plus,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';

const defaultRooms = ['WC', 'Büro', 'Küche', 'Flur', 'Eingang', 'Konferenzraum', 'Teeküche'];

export default function NewPropertyPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(true);
  
  // Form state
  const [customerId, setCustomerId] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [rooms, setRooms] = useState([]);
  const [newRoom, setNewRoom] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    try {
      const response = await customersAPI.getAll();
      setCustomers(response.data);
    } catch (error) {
      toast.error('Fehler beim Laden der Kunden');
    } finally {
      setCustomersLoading(false);
    }
  };

  const handleAddRoom = () => {
    if (newRoom.trim() && !rooms.includes(newRoom.trim())) {
      setRooms([...rooms, newRoom.trim()]);
      setNewRoom('');
    }
  };

  const handleAddDefaultRoom = (room) => {
    if (!rooms.includes(room)) {
      setRooms([...rooms, room]);
    }
  };

  const handleRemoveRoom = (roomToRemove) => {
    setRooms(rooms.filter(room => room !== roomToRemove));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!customerId || !name.trim() || !address.trim()) {
      toast.error('Bitte füllen Sie alle Pflichtfelder aus');
      return;
    }

    setLoading(true);
    try {
      await propertiesAPI.create({
        customer_id: customerId,
        name: name.trim(),
        address: address.trim(),
        rooms,
        notes: notes.trim() || null
      });
      
      toast.success('Objekt erfolgreich angelegt');
      navigate('/objekte');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Fehler beim Anlegen');
    } finally {
      setLoading(false);
    }
  };

  if (customersLoading) {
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
        <div className="p-6 lg:p-8 safe-bottom" data-testid="new-property-page">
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
              <h1 className="text-2xl font-bold text-slate-900 font-['Outfit']">Neues Objekt</h1>
              <p className="text-slate-600">Legen Sie ein neues Reinigungsobjekt an</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid gap-6 max-w-2xl">
              {/* Customer Selection */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Kunde</CardTitle>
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
                            {customer.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {customers.length === 0 && (
                      <p className="text-sm text-slate-500">
                        Keine Kunden vorhanden. 
                        <Button 
                          variant="link" 
                          className="px-1"
                          onClick={() => navigate('/kunden/neu')}
                        >
                          Kunde anlegen
                        </Button>
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Property Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Objektinformationen</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Objektname *</Label>
                    <Input
                      id="name"
                      placeholder="z.B. Hauptsitz, Filiale Nord"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      data-testid="name-input"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">Adresse *</Label>
                    <Input
                      id="address"
                      placeholder="Straße, PLZ Ort"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      data-testid="address-input"
                      required
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Rooms */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Räume für Checkliste</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Quick add default rooms */}
                  <div>
                    <Label className="mb-2 block">Schnellauswahl</Label>
                    <div className="flex flex-wrap gap-2">
                      {defaultRooms.map(room => (
                        <Button
                          key={room}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleAddDefaultRoom(room)}
                          disabled={rooms.includes(room)}
                          data-testid={`quick-add-${room}`}
                        >
                          <Plus className="w-3 h-3 mr-1" />
                          {room}
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Custom room input */}
                  <div className="space-y-2">
                    <Label>Eigenen Raum hinzufügen</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Raumname eingeben"
                        value={newRoom}
                        onChange={(e) => setNewRoom(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddRoom())}
                        data-testid="custom-room-input"
                      />
                      <Button type="button" onClick={handleAddRoom} data-testid="add-room-btn">
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Selected rooms */}
                  {rooms.length > 0 && (
                    <div className="space-y-2">
                      <Label>Ausgewählte Räume ({rooms.length})</Label>
                      <div className="flex flex-wrap gap-2">
                        {rooms.map(room => (
                          <Badge 
                            key={room} 
                            variant="secondary"
                            className="px-3 py-1"
                          >
                            {room}
                            <button
                              type="button"
                              onClick={() => handleRemoveRoom(room)}
                              className="ml-2 hover:text-red-600"
                              data-testid={`remove-room-${room}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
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
                    placeholder="Besondere Hinweise zum Objekt..."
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
                      Objekt anlegen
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
