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
import { ScrollArea } from '../components/ui/scroll-area';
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
  FileText,
  Download,
  Copy,
  Printer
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
  const [showQuote, setShowQuote] = useState(false);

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
    setShowQuote(false);

    try {
      const response = await axios.post(`${API}/ai/analyze-cleaning`, {
        images: images.map(img => img.base64),
        additional_info: additionalInfo,
        cleaning_frequency: frequency,
        cleaning_tasks: selectedTasks.length > 0 ? selectedTasks : null
      });

      setResult(response.data);
      toast.success('Analyse erfolgreich! Angebot wurde erstellt.');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Analyse fehlgeschlagen');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCopyQuote = () => {
    if (result?.quote_document) {
      navigator.clipboard.writeText(result.quote_document);
      toast.success('Angebot in Zwischenablage kopiert');
    }
  };

  const handleDownloadQuote = () => {
    if (result?.quote_document) {
      const blob = new Blob([result.quote_document], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Angebot_${result.quote_number}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Angebot heruntergeladen');
    }
  };

  const handlePrintQuote = () => {
    if (result?.quote_document) {
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <html>
          <head>
            <title>Angebot ${result.quote_number}</title>
            <style>
              body { font-family: 'Courier New', monospace; white-space: pre-wrap; padding: 20px; }
            </style>
          </head>
          <body>${result.quote_document}</body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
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
                <p className="text-slate-600">Fotos hochladen → Automatisches Angebot erhalten</p>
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
                    Analysiere & erstelle Angebot...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 mr-2" />
                    Analysieren & Angebot erstellen
                  </>
                )}
              </Button>
            </div>

            {/* Results Section */}
            <div>
              {result ? (
                <div className="space-y-4">
                  {/* Quick Stats Card */}
                  <Card className="border-green-200 bg-green-50/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2 text-green-700">
                        <CheckCircle2 className="w-5 h-5" />
                        Analyse-Ergebnis
                        <Badge variant="secondary" className="ml-auto">
                          #{result.quote_number}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Key Metrics */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-white rounded-lg p-3 border">
                          <div className="flex items-center gap-2 text-slate-600 mb-1">
                            <Building2 className="w-4 h-4" />
                            <span className="text-xs">Objekttyp</span>
                          </div>
                          <p className="font-semibold">{getRoomTypeLabel(result.room_type)}</p>
                        </div>
                        <div className="bg-white rounded-lg p-3 border">
                          <span className="text-xs text-slate-600">Fläche</span>
                          <p className="font-semibold">{result.area_sqm} m²</p>
                        </div>
                        <div className="bg-white rounded-lg p-3 border">
                          <div className="flex items-center gap-2 text-slate-600 mb-1">
                            <Clock className="w-4 h-4" />
                            <span className="text-xs">Zeit</span>
                          </div>
                          <p className="font-semibold">{result.estimated_time_hours} Std.</p>
                        </div>
                        <div className="bg-white rounded-lg p-3 border">
                          <div className="flex items-center gap-2 text-slate-600 mb-1">
                            <Users className="w-4 h-4" />
                            <span className="text-xs">Mitarbeiter</span>
                          </div>
                          <p className="font-semibold">{result.workers_needed} Pers.</p>
                        </div>
                      </div>

                      {/* Price Card */}
                      <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-4 text-white">
                        <div className="flex items-baseline gap-2 mb-2">
                          <span className="text-3xl font-bold">{formatCurrency(result.monthly_price)}</span>
                          <span className="text-blue-200">/ Monat</span>
                        </div>
                        <div className="text-sm text-blue-100">
                          Pro Reinigung: {formatCurrency(result.price_per_cleaning)} • {getFrequencyLabel(result.recommended_frequency)}
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2">
                        <Button 
                          className="flex-1" 
                          onClick={() => setShowQuote(!showQuote)}
                          variant={showQuote ? "secondary" : "default"}
                          data-testid="toggle-quote-btn"
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          {showQuote ? 'Ausblenden' : 'Angebot anzeigen'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Full Quote Document */}
                  {showQuote && result.quote_document && (
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-lg">Automatisches Angebot</CardTitle>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={handleCopyQuote}>
                            <Copy className="w-4 h-4" />
                          </Button>
                          <Button variant="outline" size="sm" onClick={handleDownloadQuote}>
                            <Download className="w-4 h-4" />
                          </Button>
                          <Button variant="outline" size="sm" onClick={handlePrintQuote}>
                            <Printer className="w-4 h-4" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <ScrollArea className="h-[400px] rounded-lg border bg-slate-900 p-4">
                          <pre className="text-green-400 text-xs font-mono whitespace-pre-wrap">
                            {result.quote_document}
                          </pre>
                        </ScrollArea>
                      </CardContent>
                    </Card>
                  )}

                  {/* New Analysis Button */}
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => {
                      setResult(null);
                      setShowQuote(false);
                      setImages([]);
                    }}
                  >
                    Neue Analyse starten
                  </Button>
                </div>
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
                      Laden Sie Fotos hoch und die KI erstellt automatisch ein professionelles Angebot mit Preiskalkulation.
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
