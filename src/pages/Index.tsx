import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Header } from '@/components/Header';
import { PatientForm } from '@/components/PatientForm';
import { DiagnosticResults } from '@/components/DiagnosticResults';
import { ReferenceTable } from '@/components/ReferenceTable';
import { PatientData, HealthIndex, runDiagnostics } from '@/lib/diagnosticEngine';
import { saveExam, StoredExam } from '@/lib/examDatabase';
import { Button } from '@/components/ui/button';
import { BarChart3, Loader2, LogIn, Shield } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';

const Index = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading, isAdmin, isApproved, signOut } = useAuth();
  const { toast } = useToast();
  
  const [patientData, setPatientData] = useState<PatientData | null>(null);
  const [healthIndex, setHealthIndex] = useState<HealthIndex | null>(null);
  const [storedExam, setStoredExam] = useState<StoredExam | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (data: PatientData) => {
    if (!user) {
      toast({
        title: 'Autenticação necessária',
        description: 'Faça login para salvar exames.',
        variant: 'destructive',
      });
      navigate('/auth');
      return;
    }
    if (!isApproved) {
      toast({
        title: 'Conta pendente',
        description: 'Sua conta ainda não foi aprovada pelo administrador.',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      const results = runDiagnostics(data);
      // Save exam to database with auto-generated number
      const exam = await saveExam(data, results);
      
      if (exam) {
        setPatientData(exam.patientData);
        setHealthIndex(results);
        setStoredExam(exam);
        
        toast({
          title: 'Exame salvo com sucesso!',
          description: `Exame Nº ${exam.patientData.examNumber} registrado.`,
        });
      } else {
        toast({
          title: 'Erro ao salvar',
          description: 'Não foi possível salvar o exame. Tente novamente.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('Error saving exam:', error);
      toast({
        title: 'Erro ao salvar',
        description: 'Ocorreu um erro ao salvar o exame.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
      // Scroll to top after submission
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBack = () => {
    setPatientData(null);
    setHealthIndex(null);
    setStoredExam(null);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center h-[calc(100vh-200px)]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 py-8">
        {healthIndex && patientData ? (
          <DiagnosticResults
            healthIndex={healthIndex}
            patientData={patientData}
            storedExam={storedExam}
            onBack={handleBack}
          />
        ) : (
          <div className="max-w-5xl mx-auto space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div className="text-center md:text-left">
                <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
                  Avaliação Física Funcional
                </h2>
                <p className="text-muted-foreground max-w-2xl">
                  Preencha os dados do paciente e as medidas obtidas nos testes funcionais 
                  para gerar o diagnóstico automático baseado na CIF/OMS.
                </p>
              </div>
              <div className="flex gap-2">
                {user ? (
                  <>
                    {isAdmin && (
                      <Link to="/admin">
                        <Button variant="outline" className="gap-2">
                          <Shield className="h-4 w-4" />
                          Admin
                        </Button>
                      </Link>
                    )}
                    <Link to="/dashboard">
                      <Button variant="outline" className="gap-2">
                        <BarChart3 className="h-4 w-4" />
                        Gestão Executiva
                      </Button>
                    </Link>
                  </>
                ) : (
                  <Link to="/auth">
                    <Button variant="default" className="gap-2">
                      <LogIn className="h-4 w-4" />
                      Entrar
                    </Button>
                  </Link>
                )}
              </div>
            </div>
            
            {!user && (
              <div className="bg-muted/50 border rounded-lg p-4 text-center">
                <p className="text-muted-foreground">
                  <LogIn className="h-4 w-4 inline mr-2" />
                  <Link to="/auth" className="text-primary hover:underline font-medium">
                    Faça login
                  </Link>{' '}
                  para salvar exames e acessar a Gestão Executiva.
                </p>
              </div>
            )}

            {user && !isApproved && (
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 text-center">
                <p className="text-yellow-800 dark:text-yellow-200">
                  ⏳ Sua conta está aguardando aprovação do administrador. Você poderá registrar exames após a aprovação.
                </p>
              </div>
            )}
            
            <ReferenceTable />
            
            <PatientForm onSubmit={handleSubmit} />
            
            {saving && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                <div className="bg-background rounded-lg p-6 flex items-center gap-4">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <span>Salvando exame...</span>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      
      {/* Footer */}
      <footer className="border-t mt-12">
        <div className="container mx-auto px-4 py-6">
          <p className="text-center text-sm text-muted-foreground">
            Sistema de Fisioterapia Diagnóstica • Baseado na Classificação Internacional de Funcionalidade (CIF/OMS)
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
