import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { 
  Search, 
  Star,
  MapPin,
  Phone,
  Building2,
  CheckCircle2,
  Loader2,
  Plus
} from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function MarketplacePage() {
  const navigate = useNavigate();
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [locationFilter, setLocationFilter] = useState('');

  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    try {
      const params = new URLSearchParams();
      if (locationFilter) params.append('location', locationFilter);
      
      const response = await axios.get(`${API}/marketplace/companies?${params}`);
      setCompanies(response.data);
    } catch (error) {
      toast.error('Fehler beim Laden der Firmen');
    } finally {
      setLoading(false);
    }
  };

  const filteredCompanies = companies.filter(company =>
    company.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    company.service_areas?.some(area => area.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const renderStars = (rating) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star 
        key={i} 
        className={`w-4 h-4 ${i < Math.round(rating) ? 'text-amber-400 fill-amber-400' : 'text-slate-300'}`} 
      />
    ));
  };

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
        <div className="p-6 lg:p-8 safe-bottom" data-testid="marketplace-page">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 font-['Outfit']">Marktplatz</h1>
              <p className="text-slate-600">Reinigungsfirmen finden und beauftragen</p>
            </div>
            <Button onClick={() => navigate('/marktplatz/registrieren')}>
              <Plus className="w-4 h-4 mr-2" />
              Firma registrieren
            </Button>
          </div>

          {/* Search */}
          <Card className="mb-6">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    placeholder="Suchen nach Firma oder Standort..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    placeholder="Ort filtern..."
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                    className="pl-10 w-full sm:w-[200px]"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Companies Grid */}
          {filteredCompanies.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl">
              <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-2">
                Keine Firmen gefunden
              </h3>
              <p className="text-slate-600 mb-4">
                {searchTerm ? 'Versuchen Sie andere Suchbegriffe' : 'Noch keine Firmen im Marktplatz'}
              </p>
              <Button onClick={() => navigate('/marktplatz/registrieren')}>
                Erste Firma registrieren
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCompanies.map(company => (
                <Card 
                  key={company.id}
                  className="hover:shadow-md transition-shadow"
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                        {company.logo_base64 ? (
                          <img 
                            src={company.logo_base64} 
                            alt={company.company_name}
                            className="w-full h-full object-cover rounded-xl"
                          />
                        ) : (
                          <Building2 className="w-7 h-7 text-blue-600" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-slate-900 truncate">
                            {company.company_name}
                          </h3>
                          {company.verified && (
                            <CheckCircle2 className="w-4 h-4 text-blue-500 flex-shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          {renderStars(company.rating)}
                          <span className="text-sm text-slate-600 ml-1">
                            ({company.review_count})
                          </span>
                        </div>
                      </div>
                    </div>

                    {company.description && (
                      <p className="text-sm text-slate-600 mb-3 line-clamp-2">
                        {company.description}
                      </p>
                    )}

                    <div className="flex items-center gap-2 text-sm text-slate-600 mb-3">
                      <MapPin className="w-4 h-4" />
                      <span className="truncate">
                        {company.service_areas?.slice(0, 3).join(', ')}
                        {company.service_areas?.length > 3 && ` +${company.service_areas.length - 3}`}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1 mb-4">
                      {company.services?.slice(0, 4).map((service, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">
                          {service}
                        </Badge>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" className="flex-1" size="sm">
                        Details
                      </Button>
                      <Button className="flex-1" size="sm">
                        Anfragen
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>

      <MobileNav />
    </div>
  );
}
