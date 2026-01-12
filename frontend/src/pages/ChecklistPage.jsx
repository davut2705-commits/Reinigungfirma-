import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ordersAPI, checklistsAPI, timeEntriesAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { 
  ArrowLeft, 
  Check, 
  Camera, 
  MessageSquare,
  MapPin,
  Clock,
  Loader2,
  CheckCircle2,
  X
} from 'lucide-react';
import { getStatusLabel, getStatusClass, fileToBase64 } from '../lib/utils';
import { toast } from 'sonner';

export default function ChecklistPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [checklist, setChecklist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [completionNotes, setCompletionNotes] = useState('');
  const [expandedRoom, setExpandedRoom] = useState(null);
  const fileInputRefs = useRef({});

  const loadData = useCallback(async () => {
    try {
      const [orderRes, checklistRes] = await Promise.all([
        ordersAPI.getOne(orderId),
        checklistsAPI.getByOrder(orderId)
      ]);
      
      setOrder(orderRes.data);
      setChecklist(checklistRes.data);
      setCompletionNotes(checklistRes.data.completion_notes || '');
    } catch (error) {
      toast.error('Fehler beim Laden der Checkliste');
      navigate(-1);
    } finally {
      setLoading(false);
    }
  }, [orderId, navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleRoom = async (roomIndex) => {
    if (!checklist) return;
    
    const updatedRooms = [...checklist.rooms];
    const room = updatedRooms[roomIndex];
    room.is_checked = !room.is_checked;
    room.checked_at = room.is_checked ? new Date().toISOString() : null;
    
    try {
      const response = await checklistsAPI.update(checklist.id, {
        rooms: updatedRooms,
        status: 'in_progress'
      });
      setChecklist(response.data);
    } catch (error) {
      toast.error('Fehler beim Speichern');
      loadData();
    }
  };

  const handlePhotoUpload = async (roomIndex, event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Bitte nur Bilder hochladen');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Bild ist zu groß (max. 5MB)');
      return;
    }

    try {
      const base64 = await fileToBase64(file);
      
      const updatedRooms = [...checklist.rooms];
      updatedRooms[roomIndex].photo = base64;
      
      const response = await checklistsAPI.update(checklist.id, {
        rooms: updatedRooms
      });
      setChecklist(response.data);
      toast.success('Foto hochgeladen');
    } catch (error) {
      toast.error('Fehler beim Hochladen');
    }
  };

  const handleRemovePhoto = async (roomIndex) => {
    const updatedRooms = [...checklist.rooms];
    updatedRooms[roomIndex].photo = null;
    
    try {
      const response = await checklistsAPI.update(checklist.id, {
        rooms: updatedRooms
      });
      setChecklist(response.data);
      toast.success('Foto entfernt');
    } catch (error) {
      toast.error('Fehler beim Entfernen');
    }
  };

  const handleCommentChange = async (roomIndex, comment) => {
    const updatedRooms = [...checklist.rooms];
    updatedRooms[roomIndex].comment = comment;
    
    // Debounce the save
    setChecklist(prev => ({
      ...prev,
      rooms: updatedRooms
    }));
  };

  const handleSaveComment = async (roomIndex) => {
    try {
      await checklistsAPI.update(checklist.id, {
        rooms: checklist.rooms
      });
      toast.success('Kommentar gespeichert');
    } catch (error) {
      toast.error('Fehler beim Speichern');
    }
  };

  const handleComplete = async () => {
    const uncheckedRooms = checklist.rooms.filter(r => !r.is_checked);
    
    if (uncheckedRooms.length > 0) {
      const confirmed = window.confirm(
        `${uncheckedRooms.length} Räume sind noch nicht abgehakt. Trotzdem abschließen?`
      );
      if (!confirmed) return;
    }

    setSaving(true);
    try {
      await checklistsAPI.update(checklist.id, {
        status: 'completed',
        completion_notes: completionNotes
      });
      
      // Stop time tracking if active
      try {
        await timeEntriesAPI.stop();
      } catch {
        // Ignore if no active time entry
      }
      
      toast.success('Auftrag erfolgreich abgeschlossen!');
      navigate('/mitarbeiter');
    } catch (error) {
      toast.error('Fehler beim Abschließen');
    } finally {
      setSaving(false);
    }
  };

  const checkedCount = checklist?.rooms.filter(r => r.is_checked).length || 0;
  const totalCount = checklist?.rooms.length || 0;
  const progress = totalCount > 0 ? (checkedCount / totalCount) * 100 : 0;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50" data-testid="checklist-page">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-4 py-4 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-4 mb-3">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigate(-1)}
              data-testid="back-btn"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex-1">
              <h1 className="text-lg font-bold text-slate-900 font-['Outfit']">
                {order?.property_name}
              </h1>
              <p className="text-sm text-slate-600 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {order?.property_address}
              </p>
            </div>
            <Badge className={`${getStatusClass(checklist?.status)} status-badge`}>
              {getStatusLabel(checklist?.status)}
            </Badge>
          </div>
          
          {/* Progress bar */}
          <div className="bg-slate-200 rounded-full h-2 overflow-hidden">
            <div 
              className="bg-green-500 h-full transition-all duration-300"
              style={{ width: `${progress}%` }}
              data-testid="progress-bar"
            />
          </div>
          <p className="text-xs text-slate-500 mt-1 text-center">
            {checkedCount} von {totalCount} erledigt
          </p>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 pb-32">
        {/* Rooms Checklist */}
        <div className="space-y-3">
          {checklist?.rooms.map((room, index) => (
            <Card 
              key={index}
              className={`overflow-hidden transition-all ${room.is_checked ? 'bg-green-50 border-green-200' : ''}`}
              data-testid={`room-card-${index}`}
            >
              <CardContent className="p-0">
                {/* Main Row */}
                <div 
                  className="flex items-center gap-4 p-4 cursor-pointer"
                  onClick={() => handleToggleRoom(index)}
                >
                  <button
                    className={`checklist-checkbox ${room.is_checked ? 'checked' : ''}`}
                    data-testid={`room-checkbox-${index}`}
                  >
                    {room.is_checked && (
                      <Check className="w-5 h-5 text-white animate-checkmark" />
                    )}
                  </button>
                  <div className="flex-1">
                    <p className={`font-medium ${room.is_checked ? 'text-green-700' : 'text-slate-900'}`}>
                      {room.room_name}
                    </p>
                    {room.is_checked && room.checked_at && (
                      <p className="text-xs text-green-600 flex items-center gap-1 mt-1">
                        <Clock className="w-3 h-3" />
                        Erledigt um {new Date(room.checked_at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {room.photo && (
                      <div className="w-8 h-8 rounded bg-green-100 flex items-center justify-center">
                        <Camera className="w-4 h-4 text-green-600" />
                      </div>
                    )}
                    {room.comment && (
                      <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center">
                        <MessageSquare className="w-4 h-4 text-blue-600" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Expanded Section */}
                <div 
                  className={`border-t border-slate-100 bg-slate-50 transition-all ${
                    expandedRoom === index ? 'block' : 'hidden'
                  }`}
                >
                  <div className="p-4 space-y-4">
                    {/* Photo Upload */}
                    <div>
                      <p className="text-sm font-medium text-slate-700 mb-2">Foto</p>
                      {room.photo ? (
                        <div className="relative">
                          <img 
                            src={room.photo} 
                            alt={room.room_name}
                            className="w-full h-48 object-cover rounded-lg"
                          />
                          <Button
                            variant="destructive"
                            size="icon"
                            className="absolute top-2 right-2"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemovePhoto(index);
                            }}
                            data-testid={`remove-photo-btn-${index}`}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ) : (
                        <div 
                          className="photo-upload"
                          onClick={(e) => {
                            e.stopPropagation();
                            fileInputRefs.current[index]?.click();
                          }}
                          data-testid={`photo-upload-${index}`}
                        >
                          <Camera className="w-8 h-8 text-slate-400 mb-2" />
                          <span className="text-sm text-slate-500">Foto hinzufügen</span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        ref={el => fileInputRefs.current[index] = el}
                        onChange={(e) => handlePhotoUpload(index, e)}
                      />
                    </div>

                    {/* Comment */}
                    <div>
                      <p className="text-sm font-medium text-slate-700 mb-2">Kommentar</p>
                      <Textarea
                        placeholder="Anmerkung hinzufügen..."
                        value={room.comment || ''}
                        onChange={(e) => handleCommentChange(index, e.target.value)}
                        onBlur={() => handleSaveComment(index)}
                        onClick={(e) => e.stopPropagation()}
                        className="min-h-[80px]"
                        data-testid={`room-comment-${index}`}
                      />
                    </div>
                  </div>
                </div>

                {/* Expand/Collapse Button */}
                <button
                  className="w-full py-2 text-sm text-slate-500 hover:bg-slate-100 border-t border-slate-100"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedRoom(expandedRoom === index ? null : index);
                  }}
                  data-testid={`expand-room-btn-${index}`}
                >
                  {expandedRoom === index ? 'Weniger anzeigen' : 'Foto & Kommentar hinzufügen'}
                </button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Completion Notes */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-lg">Abschlussnotizen</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Allgemeine Anmerkungen zum Auftrag..."
              value={completionNotes}
              onChange={(e) => setCompletionNotes(e.target.value)}
              className="min-h-[100px]"
              data-testid="completion-notes"
            />
          </CardContent>
        </Card>
      </main>

      {/* Fixed Bottom Button */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-slate-200 safe-area-bottom">
        <div className="max-w-2xl mx-auto">
          <Button
            className="w-full time-button bg-green-600 hover:bg-green-700"
            onClick={handleComplete}
            disabled={saving}
            data-testid="complete-order-btn"
          >
            {saving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="w-5 h-5 mr-2" />
                Auftrag abschließen
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
