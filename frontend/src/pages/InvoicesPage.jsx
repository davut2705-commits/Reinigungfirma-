import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoicesAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { ScrollArea } from '../components/ui/scroll-area';
import { 
  Plus, 
  Search, 
  Filter,
  FileText,
  Loader2,
  CheckCircle2,
  Eye,
  Download,
  Printer,
  Copy,
  X
} from 'lucide-react';
import { formatDate, formatCurrency, getStatusLabel, getStatusClass } from '../lib/utils';
import { toast } from 'sonner';
import Sidebar from '../components/Sidebar';
import MobileNav from '../components/MobileNav';

export default function InvoicesPage() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [viewingDocument, setViewingDocument] = useState(false);

  useEffect(() => {
    loadInvoices();
  }, []);

  const loadInvoices = async () => {
    try {
      const response = await invoicesAPI.getAll();
      setInvoices(response.data);
    } catch (error) {
      toast.error('Fehler beim Laden der Rechnungen');
    } finally {
      setLoading(false);
    }
  };

  const loadInvoiceDetail = async (invoiceId) => {
    try {
      const token = localStorage.getItem('cleanflow_token');
      const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/invoices/${invoiceId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      setSelectedInvoice(data);
      setViewingDocument(true);
    } catch (error) {
      toast.error('Fehler beim Laden der Rechnung');
    }
  };

  const handleMarkPaid = async (id) => {
    try {
      await invoicesAPI.markPaid(id);
      setInvoices(prev => prev.map(inv => 
        inv.id === id ? { ...inv, status: 'paid', paid_at: new Date().toISOString() } : inv
      ));
      toast.success('Rechnung als bezahlt markiert');
    } catch (error) {
      toast.error('Fehler beim Aktualisieren');
    }
  };

  const handleCopyDocument = () => {
    if (selectedInvoice?.invoice_document) {
      navigator.clipboard.writeText(selectedInvoice.invoice_document);
      toast.success('Rechnung in Zwischenablage kopiert');
    }
  };

  const handleDownloadDocument = () => {
    if (selectedInvoice?.invoice_document) {
      const blob = new Blob([selectedInvoice.invoice_document], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${selectedInvoice.invoice_number}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Rechnung heruntergeladen');
    }
  };

  const handlePrintDocument = () => {
    if (selectedInvoice?.invoice_document) {
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <html>
          <head>
            <title>${selectedInvoice.invoice_number}</title>
            <style>
              body { font-family: 'Courier New', monospace; white-space: pre-wrap; padding: 20px; font-size: 11px; }
              @media print { body { font-size: 10px; } }
            </style>
          </head>
          <body>${selectedInvoice.invoice_document}</body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const filteredInvoices = invoices.filter(invoice => {
    const matchesSearch = 
      invoice.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || invoice.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  // Calculate totals
  const totalAmount = invoices.reduce((sum, inv) => sum + inv.amount, 0);
  const paidAmount = invoices.filter(inv => inv.status === 'paid').reduce((sum, inv) => sum + inv.amount, 0);
  const pendingAmount = invoices.filter(inv => inv.status === 'pending').reduce((sum, inv) => sum + inv.amount, 0);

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
        <div className="p-6 lg:p-8 safe-bottom" data-testid="invoices-page">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 font-['Outfit']">Rechnungen</h1>
              <p className="text-slate-600">{invoices.length} Rechnungen insgesamt</p>
            </div>
            <Button 
              onClick={() => navigate('/rechnungen/neu')}
              data-testid="new-invoice-btn"
            >
              <Plus className="w-4 h-4 mr-2" />
              Neue Rechnung
            </Button>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-slate-600">Gesamt</p>
                <p className="text-2xl font-bold text-slate-900">{formatCurrency(totalAmount)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-slate-600">Bezahlt</p>
                <p className="text-2xl font-bold text-green-600">{formatCurrency(paidAmount)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-slate-600">Offen</p>
                <p className="text-2xl font-bold text-amber-600">{formatCurrency(pendingAmount)}</p>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <Card className="mb-6">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    placeholder="Suchen nach Kunde oder Rechnungsnr..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                    data-testid="search-input"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-[180px]" data-testid="status-filter">
                    <Filter className="w-4 h-4 mr-2" />
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle Status</SelectItem>
                    <SelectItem value="pending">Offen</SelectItem>
                    <SelectItem value="paid">Bezahlt</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Invoices List */}
          {filteredInvoices.length === 0 ? (
            <div className="empty-state bg-white rounded-xl p-12">
              <FileText className="empty-state-icon" />
              <h3 className="text-lg font-medium text-slate-900 mb-2">Keine Rechnungen gefunden</h3>
              <p className="text-slate-600 mb-4">
                {searchTerm || statusFilter !== 'all' 
                  ? 'Versuchen Sie andere Suchkriterien'
                  : 'Erstellen Sie Ihre erste Rechnung'}
              </p>
              {!searchTerm && statusFilter === 'all' && (
                <Button onClick={() => navigate('/rechnungen/neu')}>
                  <Plus className="w-4 h-4 mr-2" />
                  Rechnung erstellen
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredInvoices.map(invoice => (
                <Card 
                  key={invoice.id}
                  className="hover:shadow-md transition-shadow"
                  data-testid={`invoice-card-${invoice.id}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-medium text-slate-900">{invoice.customer_name}</h3>
                              <Badge variant="outline" className="text-xs">
                                {invoice.invoice_number || `RE-${invoice.id?.slice(0,8).toUpperCase()}`}
                              </Badge>
                            </div>
                            <p className="text-sm text-slate-600">
                              Fällig: {formatDate(invoice.due_date)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xl font-bold text-slate-900">
                              {formatCurrency(invoice.amount)}
                            </p>
                            <Badge className={`${getStatusClass(invoice.status)} status-badge mt-1`}>
                              {getStatusLabel(invoice.status)}
                            </Badge>
                          </div>
                        </div>
                        {invoice.notes && (
                          <p className="text-sm text-slate-500">{invoice.notes}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => loadInvoiceDetail(invoice.id)}
                          data-testid={`view-invoice-${invoice.id}`}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        {invoice.status === 'pending' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleMarkPaid(invoice.id)}
                            data-testid={`mark-paid-${invoice.id}`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>

      <MobileNav />

      {/* Invoice Document Modal */}
      {viewingDocument && selectedInvoice && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-4xl max-h-[90vh] flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between pb-2 border-b">
              <CardTitle className="text-lg">
                Rechnung {selectedInvoice.invoice_number}
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleCopyDocument}>
                  <Copy className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownloadDocument}>
                  <Download className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="sm" onClick={handlePrintDocument}>
                  <Printer className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setViewingDocument(false)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden p-0">
              <ScrollArea className="h-[calc(90vh-120px)]">
                <div className="p-4">
                  <pre className="bg-slate-900 text-green-400 p-4 rounded-lg text-xs font-mono whitespace-pre-wrap overflow-x-auto">
                    {selectedInvoice.invoice_document || 'Kein Rechnungsdokument verfügbar'}
                  </pre>
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
