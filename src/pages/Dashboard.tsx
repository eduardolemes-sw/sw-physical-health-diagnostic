import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Header } from '@/components/Header';
import { DashboardCharts } from '@/components/DashboardCharts';
import { ExamReportDialog } from '@/components/ExamReportDialog';
import {
  getAllExams,
  getUniqueSectors,
  getUniquePositions,
  getUniquePatients,
  getStatsBySector,
  getStatsByPosition,
  getStatsByExamType,
  getPatientsWithEvolution,
  getExamsByCpf,
  deleteExam,
  StoredExam,
} from '@/lib/examDatabase';
import {
  hasLocalExams,
  getLocalExamsCount,
  migrateLocalExamsToDatabase,
  clearLocalExamsAfterMigration,
} from '@/lib/dataMigration';
import { EXAM_TYPE_LABELS, ExamType } from '@/lib/diagnosticEngine';
import { useAuth } from '@/hooks/useAuth';
import { calculateBMI, formatHeightMeters, getBMIClassification, exportExamsToExcel } from '@/lib/excelExport';
import { useToast } from '@/hooks/use-toast';
import {
  BarChart3,
  Users,
  Building2,
  Briefcase,
  TrendingUp,
  TrendingDown,
  ArrowLeft,
  FileText,
  Activity,
  ClipboardCheck,
  Download,
  LogOut,
  Trash2,
  Eye,
  Loader2,
  DatabaseBackup,
  AlertCircle,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
} from 'recharts';

type ViewMode = 'overview' | 'sector' | 'patient';

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading, signOut } = useAuth();
  const { toast } = useToast();
  
  const [viewMode, setViewMode] = useState<ViewMode>('overview');
  const [selectedSector, setSelectedSector] = useState<string>('all');
  const [selectedPosition, setSelectedPosition] = useState<string>('all');
  const [selectedPatient, setSelectedPatient] = useState<string>('');
  const [chartSector, setChartSector] = useState<string>('all');
  const [chartPosition, setChartPosition] = useState<string>('all');
  const [chartExamType, setChartExamType] = useState<string>('all');
  const [deletingExamId, setDeletingExamId] = useState<string | null>(null);
  const [viewingExam, setViewingExam] = useState<StoredExam | null>(null);
  
  // Data states
  const [allExams, setAllExams] = useState<StoredExam[]>([]);
  const [sectors, setSectors] = useState<string[]>([]);
  const [positions, setPositions] = useState<string[]>([]);
  const [patients, setPatients] = useState<{ cpf: string; name: string }[]>([]);
  const [statsBySector, setStatsBySector] = useState<{ sector: string; count: number; avgHealthIndex: number }[]>([]);
  const [statsByPosition, setStatsByPosition] = useState<{ position: string; count: number; avgHealthIndex: number }[]>([]);
  const [statsByExamType, setStatsByExamType] = useState<{ examType: string; count: number; avgHealthIndex: number }[]>([]);
  const [patientsWithEvolution, setPatientsWithEvolution] = useState<any[]>([]);
  const [patientHistory, setPatientHistory] = useState<StoredExam[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  
  // Migration states
  const [showMigrationBanner, setShowMigrationBanner] = useState(false);
  const [localExamsCount, setLocalExamsCount] = useState(0);
  const [isMigrating, setIsMigrating] = useState(false);
  const [showMigrationDialog, setShowMigrationDialog] = useState(false);

  // Check for local exams on mount
  useEffect(() => {
    const count = getLocalExamsCount();
    if (count > 0) {
      setLocalExamsCount(count);
      setShowMigrationBanner(true);
    }
  }, []);

  // Redirect to auth if not logged in
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [authLoading, user, navigate]);

  // Load data from database
  const loadData = useCallback(async () => {
    if (!user) return;
    
    setLoadingData(true);
    try {
      const [exams, sectorsList, positionsList, patientsList, sectorStats, positionStats, examTypeStats, evolutionData] = await Promise.all([
        getAllExams(),
        getUniqueSectors(),
        getUniquePositions(),
        getUniquePatients(),
        getStatsBySector(),
        getStatsByPosition(),
        getStatsByExamType(),
        getPatientsWithEvolution(),
      ]);
      
      setAllExams(exams);
      setSectors(sectorsList);
      setPositions(positionsList);
      setPatients(patientsList);
      setStatsBySector(sectorStats);
      setStatsByPosition(positionStats);
      setStatsByExamType(examTypeStats);
      setPatientsWithEvolution(evolutionData);
    } catch (error) {
      console.error('Error loading data:', error);
      toast({
        title: 'Erro ao carregar dados',
        description: 'Não foi possível carregar os exames do banco de dados.',
        variant: 'destructive',
      });
    } finally {
      setLoadingData(false);
    }
  }, [user, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Load patient history when selected
  useEffect(() => {
    const loadPatientHistory = async () => {
      if (selectedPatient) {
        const history = await getExamsByCpf(selectedPatient);
        setPatientHistory(history);
      } else {
        setPatientHistory([]);
      }
    };
    loadPatientHistory();
  }, [selectedPatient]);

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  // Handle exam deletion
  const handleDeleteExam = (examId: string) => {
    setDeletingExamId(examId);
  };

  const confirmDeleteExam = async () => {
    if (deletingExamId) {
      const success = await deleteExam(deletingExamId);
      if (success) {
        toast({
          title: 'Exame excluído',
          description: 'O exame foi excluído com sucesso.',
        });
        await loadData();
      } else {
        toast({
          title: 'Erro ao excluir',
          description: 'Não foi possível excluir o exame. Você só pode excluir exames que você criou.',
          variant: 'destructive',
        });
      }
      setDeletingExamId(null);
    }
  };

  // Handle migration
  const handleMigration = async () => {
    setIsMigrating(true);
    setShowMigrationDialog(false);
    
    try {
      const result = await migrateLocalExamsToDatabase();
      
      if (result.migrated > 0) {
        toast({
          title: 'Migração concluída!',
          description: `${result.migrated} exame(s) migrado(s) com sucesso.${result.skipped > 0 ? ` ${result.skipped} já existiam no banco.` : ''}`,
        });
        
        // Clear local data after successful migration
        clearLocalExamsAfterMigration();
        setShowMigrationBanner(false);
        
        // Reload data
        await loadData();
      } else if (result.skipped > 0) {
        toast({
          title: 'Nenhum exame novo',
          description: `Todos os ${result.skipped} exame(s) já existem no banco de dados.`,
        });
        clearLocalExamsAfterMigration();
        setShowMigrationBanner(false);
      }
      
      if (result.errors.length > 0) {
        toast({
          title: 'Alguns erros ocorreram',
          description: result.errors[0],
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Erro na migração',
        description: 'Não foi possível migrar os dados. Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setIsMigrating(false);
    }
  };

  // Filter exams based on selection
  const filteredExams = (() => {
    let exams = allExams;
    if (selectedSector && selectedSector !== 'all') {
      exams = exams.filter(e => e.patientData.sector === selectedSector);
    }
    if (selectedPosition && selectedPosition !== 'all') {
      exams = exams.filter(e => e.patientData.position === selectedPosition);
    }
    return exams.sort((a, b) => new Date(b.examDate).getTime() - new Date(a.examDate).getTime());
  })();

  // Evolution data for chart
  const evolutionData = patientHistory.map((exam, index) => ({
    examNumber: index + 1,
    date: new Date(exam.examDate).toLocaleDateString('pt-BR'),
    healthIndex: exam.healthIndex.physicalHealthIndex,
    strength: 100 - (exam.healthIndex.diagnostics.find(d => d.id === 'strength')?.deficiencyPercent || 0),
    mobility: 100 - (exam.healthIndex.diagnostics.find(d => d.id === 'mobility')?.deficiencyPercent || 0),
  }));

  if (authLoading || loadingData) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center h-[calc(100vh-200px)]">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-muted-foreground">Carregando dados...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const renderOverview = () => (
    <div className="space-y-6">
      {/* Migration Banner */}
      {showMigrationBanner && (
        <Card className="border-amber-500 bg-amber-50 dark:bg-amber-950/30">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-amber-100 dark:bg-amber-900">
                  <DatabaseBackup className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <p className="font-medium text-amber-800 dark:text-amber-200">
                    Dados locais encontrados!
                  </p>
                  <p className="text-sm text-amber-600 dark:text-amber-400">
                    Foram encontrados {localExamsCount} exame(s) salvos localmente neste navegador. 
                    Deseja migrá-los para o banco de dados central?
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowMigrationBanner(false)}
                >
                  Depois
                </Button>
                <Button
                  size="sm"
                  onClick={() => setShowMigrationDialog(true)}
                  disabled={isMigrating}
                  className="gap-2"
                >
                  {isMigrating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Migrando...
                    </>
                  ) : (
                    <>
                      <DatabaseBackup className="h-4 w-4" />
                      Migrar Agora
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-primary/10">
                <FileText className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total de Exames</p>
                <p className="text-2xl font-bold">{allExams.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-primary/10">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Examinados</p>
                <p className="text-2xl font-bold">{patients.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-primary/10">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Setores</p>
                <p className="text-2xl font-bold">{sectors.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-primary/10">
                <Activity className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Índice Médio</p>
                <p className="text-2xl font-bold">
                  {allExams.length > 0
                    ? Math.round(
                        (allExams.reduce((sum, e) => sum + e.healthIndex.physicalHealthIndex, 0) /
                          allExams.length) *
                          10
                      ) / 10
                    : '-'}
                  %
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Exams by Type */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5" />
            Exames por Tipo
          </CardTitle>
        </CardHeader>
        <CardContent>
          {statsByExamType.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {statsByExamType.map(stat => (
                <div key={stat.examType} className="p-4 rounded-lg bg-muted/50 text-center">
                  <p className="text-2xl font-bold text-primary">{stat.count}</p>
                  <p className="text-sm text-muted-foreground">
                    {EXAM_TYPE_LABELS[stat.examType as ExamType] || stat.examType}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Média: {stat.avgHealthIndex}%
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">
              Nenhum exame registrado ainda
            </p>
          )}
        </CardContent>
      </Card>

      {/* Patients with Evolution */}
      {patientsWithEvolution.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Análise de Evolução dos Examinados
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Examinados com 2 ou mais exames realizados - comparativo entre primeiro e último exame.
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead className="text-center">Nº Exames</TableHead>
                  <TableHead className="text-center">1º Exame</TableHead>
                  <TableHead className="text-center">Último Exame</TableHead>
                  <TableHead className="text-center">Evolução</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patientsWithEvolution.slice(0, 10).map(patient => (
                  <TableRow key={patient.cpf}>
                    <TableCell className="font-medium">{patient.name}</TableCell>
                    <TableCell className="text-center">{patient.examCount}</TableCell>
                    <TableCell className="text-center">
                      <div className="text-sm">
                        <span className="font-medium">{patient.firstExam.healthIndex.physicalHealthIndex}%</span>
                        <span className="text-muted-foreground text-xs block">
                          {new Date(patient.firstExam.examDate).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="text-sm">
                        <span className="font-medium">{patient.lastExam.healthIndex.physicalHealthIndex}%</span>
                        <span className="text-muted-foreground text-xs block">
                          {new Date(patient.lastExam.examDate).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className={`flex items-center justify-center gap-1 font-medium ${
                        patient.evolutionPercent > 0 ? 'text-green-600' : 
                        patient.evolutionPercent < 0 ? 'text-red-600' : 'text-muted-foreground'
                      }`}>
                        {patient.evolutionPercent > 0 ? (
                          <TrendingUp className="h-4 w-4" />
                        ) : patient.evolutionPercent < 0 ? (
                          <TrendingDown className="h-4 w-4" />
                        ) : null}
                        {patient.evolutionPercent > 0 ? '+' : ''}{patient.evolutionPercent}%
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Distribution Charts with Filters */}
      <DashboardCharts
        exams={allExams}
        sectors={sectors}
        positions={positions}
        selectedSector={chartSector}
        selectedPosition={chartPosition}
        selectedExamType={chartExamType}
        onSectorChange={setChartSector}
        onPositionChange={setChartPosition}
        onExamTypeChange={setChartExamType}
      />

      {/* Health Index Summary Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-5 w-5" />
              Índice de Saúde por Setor
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsBySector.length > 0 ? (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Setor</TableHead>
                      <TableHead className="text-center">Qtd</TableHead>
                      <TableHead className="text-center">Índice Médio</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {statsBySector.map(s => (
                      <TableRow key={s.sector}>
                        <TableCell>{s.sector}</TableCell>
                        <TableCell className="text-center font-mono">{s.count}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant={s.avgHealthIndex >= 70 ? 'secondary' : s.avgHealthIndex >= 40 ? 'outline' : 'destructive'}>
                            {s.avgHealthIndex}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">Nenhum dado disponível</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Briefcase className="h-5 w-5" />
              Índice de Saúde por Cargo
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsByPosition.length > 0 ? (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cargo</TableHead>
                      <TableHead className="text-center">Qtd</TableHead>
                      <TableHead className="text-center">Índice Médio</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {statsByPosition.map(s => (
                      <TableRow key={s.position}>
                        <TableCell>{s.position}</TableCell>
                        <TableCell className="text-center font-mono">{s.count}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant={s.avgHealthIndex >= 70 ? 'secondary' : s.avgHealthIndex >= 40 ? 'outline' : 'destructive'}>
                            {s.avgHealthIndex}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">Nenhum dado disponível</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* All Exams Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Todos os Exames Realizados ({allExams.length})</CardTitle>
          <Button variant="outline" size="sm" onClick={() => exportExamsToExcel(allExams)} className="gap-2">
            <Download className="h-4 w-4" />
            Exportar Excel
          </Button>
        </CardHeader>
        <CardContent>
          {allExams.length > 0 ? (
            <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="w-24">Ações</TableHead>
                    <TableHead>Nº Exame</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Nome</TableHead>
                    <TableHead>Setor</TableHead>
                    <TableHead>Cargo</TableHead>
                    <TableHead className="text-center">Estatura</TableHead>
                    <TableHead className="text-center">Peso</TableHead>
                    <TableHead className="text-center">IMC</TableHead>
                    <TableHead className="text-center">% Def. Força</TableHead>
                    <TableHead className="text-center">% Def. Mob.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allExams.map(exam => {
                    const strength = exam.healthIndex.diagnostics.find(d => d.id === 'strength');
                    const mobility = exam.healthIndex.diagnostics.find(d => d.id === 'mobility');
                    const bmi = calculateBMI(exam.patientData.weight, exam.patientData.height);
                    return (
                      <TableRow key={exam.id}>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/10"
                              onClick={() => setViewingExam(exam)}
                              title="Ver relatório"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => handleDeleteExam(exam.id)}
                              title="Excluir exame"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{exam.patientData.examNumber}</TableCell>
                        <TableCell>{new Date(exam.examDate).toLocaleDateString('pt-BR')}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {EXAM_TYPE_LABELS[exam.patientData.examType as ExamType] || exam.patientData.examType || '-'}
                          </Badge>
                        </TableCell>
                        <TableCell>{exam.patientData.name}</TableCell>
                        <TableCell>{exam.patientData.sector || '-'}</TableCell>
                        <TableCell>{exam.patientData.position || '-'}</TableCell>
                        <TableCell className="text-center font-mono text-sm">
                          {formatHeightMeters(exam.patientData.height)}
                        </TableCell>
                        <TableCell className="text-center font-mono text-sm">
                          {exam.patientData.weight} kg
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex flex-col items-center">
                            <span className="font-mono text-sm">{bmi}</span>
                            <span className="text-xs text-muted-foreground">{getBMIClassification(bmi)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-center font-mono text-sm">
                          {strength?.deficiencyPercent?.toFixed(1)}%
                        </TableCell>
                        <TableCell className="text-center font-mono text-sm">
                          {mobility?.deficiencyPercent?.toFixed(1)}%
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">
              Nenhum exame registrado ainda. Realize exames para ver os dados aqui.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      {deletingExamId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle className="text-destructive flex items-center gap-2">
                <Trash2 className="h-5 w-5" />
                Confirmar Exclusão
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-6">
                Tem certeza que deseja excluir este exame? Esta ação não pode ser desfeita.
              </p>
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setDeletingExamId(null)}>
                  Cancelar
                </Button>
                <Button variant="destructive" onClick={confirmDeleteExam}>
                  Excluir
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Exam Report Dialog */}
      <ExamReportDialog
        exam={viewingExam}
        open={viewingExam !== null}
        onClose={() => setViewingExam(null)}
      />
    </div>
  );

  const renderPatientEvolution = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Evolução do Examinado
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <Select value={selectedPatient} onValueChange={setSelectedPatient}>
              <SelectTrigger className="w-full md:w-80">
                <SelectValue placeholder="Selecione um examinado" />
              </SelectTrigger>
              <SelectContent>
                {patients.map(p => (
                  <SelectItem key={p.cpf} value={p.cpf}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedPatient && patientHistory.length > 0 ? (
            <>
              {patientHistory.length >= 2 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={evolutionData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="healthIndex"
                      name="Índice Geral"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="strength"
                      name="Força"
                      stroke="hsl(142, 76%, 36%)"
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="mobility"
                      name="Mobilidade"
                      stroke="hsl(221, 83%, 53%)"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  Este examinado possui apenas 1 exame. São necessários pelo menos 2 exames para visualizar a evolução.
                </p>
              )}

              <div className="mt-6">
                <h4 className="font-medium mb-3">Histórico de Exames</h4>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead className="text-center">Índice Saúde</TableHead>
                      <TableHead className="text-center">Força</TableHead>
                      <TableHead className="text-center">Mobilidade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {patientHistory.map(exam => {
                      const strength = exam.healthIndex.diagnostics.find(d => d.id === 'strength');
                      const mobility = exam.healthIndex.diagnostics.find(d => d.id === 'mobility');
                      return (
                        <TableRow key={exam.id}>
                          <TableCell>{new Date(exam.examDate).toLocaleDateString('pt-BR')}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {EXAM_TYPE_LABELS[exam.patientData.examType as ExamType] || exam.patientData.examType}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center font-medium">
                            {exam.healthIndex.physicalHealthIndex}%
                          </TableCell>
                          <TableCell className="text-center">
                            {(100 - (strength?.deficiencyPercent || 0)).toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-center">
                            {(100 - (mobility?.deficiencyPercent || 0)).toFixed(1)}%
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          ) : selectedPatient ? (
            <p className="text-center text-muted-foreground py-8">
              Carregando histórico...
            </p>
          ) : (
            <p className="text-center text-muted-foreground py-8">
              Selecione um examinado para ver sua evolução
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 py-8">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">
              Gestão Executiva
            </h1>
            <p className="text-muted-foreground">
              Painel de controle e análise dos exames funcionais
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/">
              <Button variant="outline" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Nova Avaliação
              </Button>
            </Link>
            <Button variant="ghost" onClick={handleLogout} className="gap-2 text-muted-foreground">
              <LogOut className="h-4 w-4" />
              Sair
            </Button>
          </div>
        </div>

        {/* View Mode Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto">
          <Button
            variant={viewMode === 'overview' ? 'default' : 'outline'}
            onClick={() => setViewMode('overview')}
            className="gap-2"
          >
            <BarChart3 className="h-4 w-4" />
            Visão Geral
          </Button>
          <Button
            variant={viewMode === 'patient' ? 'default' : 'outline'}
            onClick={() => setViewMode('patient')}
            className="gap-2"
          >
            <TrendingUp className="h-4 w-4" />
            Evolução Individual
          </Button>
        </div>

        {/* Content based on view mode */}
        {viewMode === 'overview' && renderOverview()}
        {viewMode === 'patient' && renderPatientEvolution()}
      </main>

      {/* Migration Confirmation Dialog */}
      <AlertDialog open={showMigrationDialog} onOpenChange={setShowMigrationDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <DatabaseBackup className="h-5 w-5" />
              Migrar Dados Locais
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                Você tem <strong>{localExamsCount} exame(s)</strong> salvos localmente neste navegador.
              </p>
              <p>
                Ao migrar, esses dados serão transferidos para o banco de dados central, 
                permitindo que sejam acessados de qualquer dispositivo e por outros usuários autorizados.
              </p>
              <p className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <AlertCircle className="h-4 w-4" />
                Exames duplicados (mesmo CPF e data) serão ignorados automaticamente.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleMigration}>
              Confirmar Migração
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Dashboard;
