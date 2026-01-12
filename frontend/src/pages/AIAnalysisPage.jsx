import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Checkbox } from '../components/ui/checkbox';
import { 
  Camera, 
  Upload, 
  Sparkles, 
  Loader2, 
  X,
  Clock,
  Users,
  Euro,
  Building2,
  CheckCircle2,
  ArrowLeft,
  FileText
} from 'lucide-react';
import { formatCurrency, fileToBase64 } from '../lib/utils';
import { toast } from 'sonner';
import axios from 'axios';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const cleaningTasks = [
  'Bodenreinigung',
  'Fensterreinigung',
  'Sanitärreinigung',
  'Küchenpflege',
  'Staubwischen',
  'Müllentsorgung',
  'Desinfektion',
  'Teppichreinigung',
  'Polsterreinigung'
];

export default function AIAnalysisPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [images, setImages] = useState([]);
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [frequency, setFrequency] = useState('1x_weekly');
  const [selectedTasks, setSelectedTasks] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    
    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        toast.error('Nur Bilder erlaubt');
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error('Bild zu groß (max 10MB)');
        continue;
      }
      
      const base64 = await fileToBase64(file);
      setImages(prev => [...prev, { file, base64, name: file.name }]);
    }
  };

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const toggleTask = (task) => {
    setSelectedTasks(prev => 
      prev.includes(task) 
        ? prev.filter(t => t !== task)
        : [...prev, task]
    );
  };

  const handleAnalyze = async () => {
    if (images.length === 0) {
      toast.error('Bitte mindestens ein Foto hochladen');
      return;
    }

    setAnalyzing(true);
    setResult(null);

    try {
      const response = await axios.post(`${API}/ai/analyze-cleaning`, {
        images: images.map(img => img.base64),
        additional_info: additionalInfo,
        cleaning_frequency: frequency,
        cleaning_tasks: selectedTasks.length > 0 ? selectedTasks : null
      });

      setResult(response.data);
      toast.success('Analyse erfolgreich!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Analyse fehlgeschlagen');
    } finally {
      setAnalyzing(false);
    }
  };

  const getRoomTypeLabel = (type) => {
    const labels = {
      office: 'Büro',
      medical: 'Arztpraxis',
      restaurant: 'Gastronomie',
      staircase: 'Treppenhaus',
      residential: 'Wohnung',
      retail: 'Einzelhandel',
      industrial: 'Industrie',
      other: 'Sonstiges'
    };
    return labels[type] || type;
  };

  const getDirtLevelLabel = (level) => {
    const labels = {
      light: 'Leicht',
      medium: 'Mittel',
      heavy: 'Stark'
    };
    return labels[level] || level;
  };

  const getFrequencyLabel = (freq) => {
    const labels = {
      daily: 'Täglich',
      '3x_weekly': '3x Wöchentlich',
      '2x_weekly': '2x Wöchentlich',
      '1x_weekly': '1x Wöchentlich',
      monthly: 'Monatlich'
    };
    return labels[freq] || freq;
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      
      <main className="flex-1 lg:ml-64">
        <div className="p-6 lg:p-8 safe-bottom" data-testid="ai-analysis-page">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-['Outfit']">
                  KI-Reinigungsanalyse
                </h1>
                <p className="text-slate-600">Fotos hochladen → Sofort Angebot erhalten</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Upload Section */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Camera className="w-5 h-5" />
                    Fotos hochladen
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Image Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {images.map((img, index) => (
                      <div key={index} className="relative aspect-square rounded-lg overflow-hidden border">
                        <img 
                          src={img.base64} 
                          alt={img.name}
                          className="w-full h-full object-cover"
                        />
                        <button
                          onClick={() => removeImage(index)}
                          className="absolute top-1 right-1 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    
                    {/* Upload Button */}
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="aspect-square rounded-lg border-2 border-dashed border-slate-300 flex flex-col items-center justify-center gap-2 hover:border-blue-500 hover:bg-blue-50 transition-colors"
                      data-testid="upload-btn"
                    >
                      <Upload className="w-8 h-8 text-slate-400" />
                      <span className="text-sm text-slate-500">Hinzufügen</span>
                    </button>
                  </div>
                  
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                  
                  <p className="text-sm text-slate-500">
                    Laden Sie Fotos von allen Räumen hoch. Je mehr Bilder, desto genauer die Analyse.
                  </p>
                </CardContent>
              </Card>

              {/* Options */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Optionen</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Reinigungsfrequenz</Label>
                    <Select value={frequency} onValueChange={setFrequency}>
                      <SelectTrigger data-testid="frequency-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="daily">Täglich</SelectItem>
                        <SelectItem value="3x_weekly">3x Wöchentlich</SelectItem>
                        <SelectItem value="2x_weekly">2x Wöchentlich</SelectItem>
                        <SelectItem value="1x_weekly">1x Wöchentlich</SelectItem>
                        <SelectItem value="monthly">Monatlich</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Gewünschte Leistungen</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {cleaningTasks.map(task => (
                        <div key={task} className="flex items-center gap-2">
                          <Checkbox
                            id={task}
                            checked={selectedTasks.includes(task)}
                            onCheckedChange={() => toggleTask(task)}
                          />
                          <label htmlFor={task} className="text-sm">{task}</label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Zusätzliche Informationen</Label>
                    <Textarea
                      placeholder="Besondere Anforderungen, Zugangsinformationen, etc."
                      value={additionalInfo}
                      onChange={(e) => setAdditionalInfo(e.target.value)}
                      data-testid="additional-info"
                    />
                  </div>
                </CardContent>
              </Card>

              <Button
                className="w-full py-6 text-lg"
                onClick={handleAnalyze}
                disabled={analyzing || images.length === 0}
                data-testid="analyze-btn"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Analysiere...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 mr-2" />
                    Jetzt analysieren
                  </>
                )}
              </Button>
            </div>

            {/* Results Section */}
            <div>
              {result ? (
                <Card className="border-green-200 bg-green-50/50">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2 text-green-700">
                      <CheckCircle2 className="w-5 h-5" />
                      Analyse-Ergebnis
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Key Metrics */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white rounded-lg p-4 border">
                        <div className="flex items-center gap-2 text-slate-600 mb-1">
                          <Building2 className="w-4 h-4" />
                          <span className="text-sm">Objekttyp</span>
                        </div>
                        <p className="text-lg font-semibold">{getRoomTypeLabel(result.room_type)}</p>
                      </div>
                      <div className="bg-white rounded-lg p-4 border">
                        <div className="flex items-center gap-2 text-slate-600 mb-1">
                          <span className="text-sm">Fläche</span>
                        </div>
                        <p className="text-lg font-semibold">{result.area_sqm} m²</p>
                      </div>
                      <div className="bg-white rounded-lg p-4 border">
                        <div className="flex items-center gap-2 text-slate-600 mb-1">
                          <Clock className="w-4 h-4" />
                          <span className="text-sm">Geschätzte Zeit</span>
                        </div>
                        <p className="text-lg font-semibold">{result.estimated_time_hours} Std.</p>
                      </div>
                      <div className="bg-white rounded-lg p-4 border">
                        <div className="flex items-center gap-2 text-slate-600 mb-1">
                          <Users className="w-4 h-4" />
                          <span className="text-sm">Mitarbeiter</span>
                        </div>
                        <p className="text-lg font-semibold">{result.workers_needed} Person(en)</p>
                      </div>
                    </div>

                    {/* Price Card */}
                    <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-6 text-white">
                      <p className="text-blue-100 mb-2">Ihr Angebot</p>
                      <div className="flex items-baseline gap-2 mb-4">
                        <span className="text-4xl font-bold">{formatCurrency(result.monthly_price)}</span>
                        <span className="text-blue-200">/ Monat</span>
                      </div>
                      <div className="flex items-center justify-between text-sm text-blue-100">
                        <span>Pro Reinigung:</span>
                        <span className="font-medium text-white">{formatCurrency(result.price_per_cleaning)}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm text-blue-100 mt-1">
                        <span>Frequenz:</span>
                        <span className="font-medium text-white">{getFrequencyLabel(result.recommended_frequency)}</span>
                      </div>
                    </div>

                    {/* Details */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Verschmutzungsgrad</span>
                        <Badge variant="secondary">{getDirtLevelLabel(result.dirt_level)}</Badge>
                      </div>
                      {result.room_description && (
                        <div>
                          <p className="text-sm text-slate-600 mb-1">Beschreibung</p>
                          <p className="text-slate-900">{result.room_description}</p>
                        </div>
                      )}
                      {result.special_requirements?.length > 0 && (
                        <div>
                          <p className="text-sm text-slate-600 mb-2">Besondere Anforderungen</p>
                          <div className="flex flex-wrap gap-2">
                            {result.special_requirements.map((req, i) => (
                              <Badge key={i} variant="outline">{req}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 pt-4 border-t">
                      <Button className="flex-1" data-testid="create-quote-btn">
                        <FileText className="w-4 h-4 mr-2" />
                        Angebot erstellen
                      </Button>
                      <Button variant="outline" onClick={() => setResult(null)}>
                        Neue Analyse
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="h-full flex items-center justify-center min-h-[400px]">
                  <div className="text-center p-8">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Sparkles className="w-8 h-8 text-slate-400" />
                    </div>
                    <h3 className="text-lg font-medium text-slate-900 mb-2">
                      KI-Analyse bereit
                    </h3>
                    <p className="text-slate-600 max-w-xs mx-auto">
                      Laden Sie Fotos hoch und die KI analysiert automatisch Fläche, Objekttyp und erstellt ein Angebot.
                    </p>
                  </div>
                </Card>
              )}
            </div>
          </div>
        </div>
      </main>

      <MobileNav />
    </div>
  );
}
