import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { 
  Camera, 
  Upload, 
  Sparkles, 
  Loader2, 
  X,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowLeft,
  ThumbsUp,
  ThumbsDown
} from 'lucide-react';
import { fileToBase64 } from '../lib/utils';
import { toast } from 'sonner';
import axios from 'axios';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function QualityControlPage() {
  const navigate = useNavigate();
  const beforeInputRef = useRef(null);
  const afterInputRef = useRef(null);
  const [beforeImages, setBeforeImages] = useState([]);
  const [afterImages, setAfterImages] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);

  const handleFileSelect = async (e, type) => {
    const files = Array.from(e.target.files || []);
    const setImages = type === 'before' ? setBeforeImages : setAfterImages;
    
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      if (file.size > 10 * 1024 * 1024) continue;
      
      const base64 = await fileToBase64(file);
      setImages(prev => [...prev, { file, base64, name: file.name }]);
    }
  };

  const removeImage = (type, index) => {
    const setImages = type === 'before' ? setBeforeImages : setAfterImages;
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleAnalyze = async () => {
    if (beforeImages.length === 0 || afterImages.length === 0) {
      toast.error('Bitte Vorher- UND Nachher-Fotos hochladen');
      return;
    }

    setAnalyzing(true);
    setResult(null);

    try {
      const token = localStorage.getItem('cleanflow_token');
      const response = await axios.post(`${API}/ai/quality-control`, {
        before_images: beforeImages.map(img => img.base64),
        after_images: afterImages.map(img => img.base64)
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setResult(response.data);
      toast.success('Qualitätsprüfung abgeschlossen!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Analyse fehlgeschlagen');
    } finally {
      setAnalyzing(false);
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high': return 'text-red-600 bg-red-50 border-red-200';
      case 'medium': return 'text-amber-600 bg-amber-50 border-amber-200';
      default: return 'text-blue-600 bg-blue-50 border-blue-200';
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      
      <main className="flex-1 lg:ml-64">
        <div className="p-6 lg:p-8 safe-bottom" data-testid="quality-control-page">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-['Outfit']">
                  KI-Qualitätskontrolle
                </h1>
                <p className="text-slate-600">Vorher/Nachher Vergleich durch KI</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Upload Section */}
            <div className="space-y-6">
              {/* Before Images */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Camera className="w-5 h-5 text-red-500" />
                    Vorher-Fotos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-2">
                    {beforeImages.map((img, index) => (
                      <div key={index} className="relative aspect-square rounded-lg overflow-hidden border-2 border-red-200">
                        <img src={img.base64} alt="" className="w-full h-full object-cover" />
                        <button
                          onClick={() => removeImage('before', index)}
                          className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => beforeInputRef.current?.click()}
                      className="aspect-square rounded-lg border-2 border-dashed border-red-300 flex flex-col items-center justify-center gap-1 hover:border-red-500 hover:bg-red-50 transition-colors"
                    >
                      <Upload className="w-6 h-6 text-red-400" />
                      <span className="text-xs text-red-500">Vorher</span>
                    </button>
                  </div>
                  <input
                    ref={beforeInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileSelect(e, 'before')}
                  />
                </CardContent>
              </Card>

              {/* After Images */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Camera className="w-5 h-5 text-green-500" />
                    Nachher-Fotos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-2">
                    {afterImages.map((img, index) => (
                      <div key={index} className="relative aspect-square rounded-lg overflow-hidden border-2 border-green-200">
                        <img src={img.base64} alt="" className="w-full h-full object-cover" />
                        <button
                          onClick={() => removeImage('after', index)}
                          className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => afterInputRef.current?.click()}
                      className="aspect-square rounded-lg border-2 border-dashed border-green-300 flex flex-col items-center justify-center gap-1 hover:border-green-500 hover:bg-green-50 transition-colors"
                    >
                      <Upload className="w-6 h-6 text-green-400" />
                      <span className="text-xs text-green-500">Nachher</span>
                    </button>
                  </div>
                  <input
                    ref={afterInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileSelect(e, 'after')}
                  />
                </CardContent>
              </Card>

              <Button
                className="w-full py-6 text-lg"
                onClick={handleAnalyze}
                disabled={analyzing || beforeImages.length === 0 || afterImages.length === 0}
                data-testid="analyze-qc-btn"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Prüfe Qualität...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 mr-2" />
                    Qualität prüfen
                  </>
                )}
              </Button>
            </div>

            {/* Results Section */}
            <div>
              {result ? (
                <Card className={result.approved ? 'border-green-200 bg-green-50/50' : 'border-red-200 bg-red-50/50'}>
                  <CardHeader>
                    <CardTitle className={`text-lg flex items-center gap-2 ${result.approved ? 'text-green-700' : 'text-red-700'}`}>
                      {result.approved ? (
                        <>
                          <ThumbsUp className="w-5 h-5" />
                          Reinigung bestanden
                        </>
                      ) : (
                        <>
                          <ThumbsDown className="w-5 h-5" />
                          Nacharbeit erforderlich
                        </>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Score */}
                    <div className="bg-white rounded-xl p-6 border">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-slate-600">Gesamtbewertung</span>
                        <span className="text-3xl font-bold">{result.overall_score}/10</span>
                      </div>
                      <Progress value={result.overall_score * 10} className="h-3" />
                    </div>

                    {/* Summary */}
                    <div className="bg-white rounded-lg p-4 border">
                      <p className="text-slate-900">{result.summary}</p>
                    </div>

                    {/* Issues */}
                    {result.issues_found?.length > 0 && (
                      <div>
                        <h4 className="font-medium text-slate-900 mb-3 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-500" />
                          Gefundene Probleme
                        </h4>
                        <div className="space-y-2">
                          {result.issues_found.map((issue, i) => (
                            <div 
                              key={i} 
                              className={`p-3 rounded-lg border ${getSeverityColor(issue.severity)}`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-medium">{issue.area}</span>
                                <Badge variant="outline" className="text-xs">
                                  {issue.severity === 'high' ? 'Kritisch' : issue.severity === 'medium' ? 'Mittel' : 'Gering'}
                                </Badge>
                              </div>
                              <p className="text-sm">{issue.issue}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Positives */}
                    {result.positive_aspects?.length > 0 && (
                      <div>
                        <h4 className="font-medium text-slate-900 mb-3 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                          Positive Aspekte
                        </h4>
                        <ul className="space-y-1">
                          {result.positive_aspects.map((pos, i) => (
                            <li key={i} className="flex items-center gap-2 text-green-700">
                              <CheckCircle2 className="w-4 h-4" />
                              {pos}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Recommendations */}
                    {result.recommendations?.length > 0 && (
                      <div>
                        <h4 className="font-medium text-slate-900 mb-3">Empfehlungen</h4>
                        <ul className="space-y-1 text-slate-600">
                          {result.recommendations.map((rec, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-blue-500">•</span>
                              {rec}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <Button 
                      variant="outline" 
                      className="w-full"
                      onClick={() => {
                        setResult(null);
                        setBeforeImages([]);
                        setAfterImages([]);
                      }}
                    >
                      Neue Prüfung
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Card className="h-full flex items-center justify-center min-h-[400px]">
                  <div className="text-center p-8">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="w-8 h-8 text-slate-400" />
                    </div>
                    <h3 className="text-lg font-medium text-slate-900 mb-2">
                      Qualitätskontrolle
                    </h3>
                    <p className="text-slate-600 max-w-xs mx-auto">
                      Laden Sie Vorher- und Nachher-Fotos hoch. Die KI prüft automatisch die Reinigungsqualität.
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
