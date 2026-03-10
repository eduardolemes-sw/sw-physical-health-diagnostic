import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { PatientData, validatePatientData, ExamType, EXAM_TYPE_LABELS } from '@/lib/diagnosticEngine';
import { User, Ruler, Activity, ClipboardList, FileText, HeartPulse, Search, History } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { getCurrentExamCounter } from '@/lib/examStorage';
import { getExamsByCpf } from '@/lib/examDatabase';
import { StoredExam } from '@/lib/examDatabase';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

interface PatientFormProps {
  onSubmit: (data: PatientData) => void;
}

export function PatientForm({ onSubmit }: PatientFormProps) {
  const { toast } = useToast();
  const nextExamNumber = getCurrentExamCounter() + 1;
  const year = new Date().getFullYear();
  const autoExamNumber = `${nextExamNumber.toString().padStart(3, '0')}/${year}`;

  const [formData, setFormData] = useState<Partial<PatientData>>({
    name: '',
    cpf: '',
    sector: '',
    position: '',
    examNumber: autoExamNumber,
    examDate: new Date().toISOString().split('T')[0],
    examType: undefined,
    examiner: '',
    councilNumber: '',
    gender: undefined,
    age: undefined,
    height: undefined,
    weight: undefined,
    ethnicity: 0,
    cervicalCirc: undefined,
    abdominalCirc: undefined,
    waistCirc: undefined,
    hipCirc: undefined,
    wristCirc: undefined,
    gripStrengthRight1: undefined,
    gripStrengthRight2: undefined,
    gripStrengthRight3: undefined,
    gripStrengthLeft1: undefined,
    gripStrengthLeft2: undefined,
    gripStrengthLeft3: undefined,
    kneeMalleolus: undefined,
    sitAndReach: undefined,
    observations: '',
    restingHR: undefined,
    activityHR: undefined,
    painReport: false,
    painCorrelation: false,
    sustainedElevation: false,
  });

  const [previousExams, setPreviousExams] = useState<StoredExam[]>([]);
  const [cpfSearched, setCpfSearched] = useState(false);
  const [loadingCpf, setLoadingCpf] = useState(false);

  // Auto-search when CPF has enough characters
  const handleCpfChange = (value: string) => {
    updateField('cpf', value);
    setCpfSearched(false);
    setPreviousExams([]);
  };

  const handleCpfSearch = async () => {
    const cpf = formData.cpf?.replace(/\D/g, '') || '';
    if (cpf.length < 6) {
      toast({ variant: 'destructive', title: 'CPF inválido', description: 'Informe ao menos 6 dígitos do CPF.' });
      return;
    }
    setLoadingCpf(true);
    try {
      const exams = await getExamsByCpf(formData.cpf || '');
      setPreviousExams(exams);
      setCpfSearched(true);

      if (exams.length > 0) {
        const lastExam = exams[exams.length - 1];
        const pd = lastExam.patientData;
        // Pre-fill from last exam
        setFormData(prev => ({
          ...prev,
          name: pd.name,
          sector: pd.sector,
          position: pd.position,
          gender: pd.gender,
          age: pd.age,
          height: pd.height,
          weight: pd.weight,
          ethnicity: pd.ethnicity,
          examiner: pd.examiner,
          councilNumber: pd.councilNumber,
        }));
        toast({
          title: `Colaborador encontrado`,
          description: `${pd.name} — ${exams.length} exame(s) anterior(es). Dados pré-preenchidos, confira e atualize se necessário.`,
        });
      } else {
        toast({ title: 'Novo colaborador', description: 'Nenhum exame anterior encontrado para este CPF.' });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingCpf(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const errors = validatePatientData(formData);
    if (errors.length > 0) {
      toast({
        variant: 'destructive',
        title: 'Dados incompletos',
        description: errors[0],
      });
      return;
    }
    
    onSubmit(formData as PatientData);
  };

  const updateField = <K extends keyof PatientData>(field: K, value: PatientData[K]) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Patient Identification */}
      <Card className="animate-fade-in">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <User className="h-5 w-5 text-primary" />
            Identificação do Examinado
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* CPF Search Row */}
          <div className="flex gap-2 items-end">
            <div className="space-y-2 flex-1">
              <Label htmlFor="cpf">CPF * <span className="text-xs text-muted-foreground">(buscar colaborador)</span></Label>
              <Input
                id="cpf"
                value={formData.cpf}
                onChange={(e) => handleCpfChange(e.target.value)}
                placeholder="000.000.000-00"
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCpfSearch(); } }}
              />
            </div>
            <Button type="button" variant="outline" onClick={handleCpfSearch} disabled={loadingCpf} className="gap-2">
              <Search className="h-4 w-4" />
              {loadingCpf ? 'Buscando...' : 'Buscar'}
            </Button>
          </div>

          {/* Previous exams mini panel */}
          {cpfSearched && previousExams.length > 0 && (
            <div className="bg-muted/50 border rounded-lg p-3 space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <History className="h-4 w-4 text-primary" />
                {previousExams.length} exame(s) anterior(es)
              </div>
              <div className="flex flex-wrap gap-2">
                {previousExams.slice(-5).map(ex => (
                  <Badge key={ex.id} variant="secondary" className="text-xs">
                    {new Date(ex.examDate).toLocaleDateString('pt-BR')} — ISF: {ex.healthIndex.physicalHealthIndex}%
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="name">Nome Completo *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Nome do examinado"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sector">Setor</Label>
              <Input
                id="sector"
                value={formData.sector}
                onChange={(e) => updateField('sector', e.target.value)}
                placeholder="Ex: UPP 1"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="position">Cargo</Label>
              <Input
                id="position"
                value={formData.position}
                onChange={(e) => updateField('position', e.target.value)}
                placeholder="Ex: Aux. Produção"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="examNumber">Nº do Exame</Label>
              <Input
                id="examNumber"
                value={formData.examNumber}
                readOnly
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">Gerado automaticamente</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="examDate">Data do Exame</Label>
              <Input
                id="examDate"
                type="date"
                value={formData.examDate}
                onChange={(e) => updateField('examDate', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="examType">Tipo de Exame *</Label>
              <Select
                value={formData.examType}
                onValueChange={(value) => updateField('examType', value as ExamType)}
              >
                <SelectTrigger id="examType">
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(EXAM_TYPE_LABELS) as ExamType[]).map((type) => (
                    <SelectItem key={type} value={type}>
                      {EXAM_TYPE_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="examiner">Examinador</Label>
              <Input
                id="examiner"
                value={formData.examiner}
                onChange={(e) => updateField('examiner', e.target.value)}
                placeholder="Nome do profissional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="councilNumber">Nº CONSELHO</Label>
              <Input
                id="councilNumber"
                value={formData.councilNumber}
                onChange={(e) => updateField('councilNumber', e.target.value)}
                placeholder="CREFITO X XXXXXX"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Biometric Data */}
      <Card className="animate-fade-in delay-100">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Ruler className="h-5 w-5 text-primary" />
            Dados Biométricos
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label htmlFor="gender">Sexo *</Label>
            <Select
              value={formData.gender}
              onValueChange={(value) => updateField('gender', value as 'M' | 'F')}
            >
              <SelectTrigger id="gender">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="F">Feminino</SelectItem>
                <SelectItem value="M">Masculino</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="age">Idade (anos) *</Label>
            <Input
              id="age"
              type="number"
              min={18}
              max={100}
              value={formData.age || ''}
              onChange={(e) => updateField('age', parseInt(e.target.value) || undefined)}
              placeholder="Ex: 35"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="height">Estatura (m) *</Label>
            <Input
              id="height"
              type="number"
              step="0.01"
              min={1.00}
              max={2.50}
              value={formData.height || ''}
              onChange={(e) => updateField('height', parseFloat(e.target.value) || undefined)}
              placeholder="Ex: 1,65"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="weight">Peso/MCT (kg) *</Label>
            <Input
              id="weight"
              type="number"
              step="0.01"
              min={30}
              max={300}
              value={formData.weight || ''}
              onChange={(e) => updateField('weight', parseFloat(e.target.value) || undefined)}
              placeholder="Ex: 68.5"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ethnicity">Etnia</Label>
            <Select
              value={formData.ethnicity?.toString()}
              onValueChange={(value) => updateField('ethnicity', parseInt(value))}
            >
              <SelectTrigger id="ethnicity">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Caucasiano</SelectItem>
                <SelectItem value="1">Asiático</SelectItem>
                <SelectItem value="2">Negro</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Anthropometric Measurements */}
      <Card className="animate-fade-in delay-200">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Ruler className="h-5 w-5 text-primary" />
            Perimetrias (cm)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="space-y-2">
            <Label htmlFor="cervicalCirc">Cervical *</Label>
            <Input
              id="cervicalCirc"
              type="number"
              step="0.1"
              min={0}
              value={formData.cervicalCirc || ''}
              onChange={(e) => updateField('cervicalCirc', parseFloat(e.target.value) || undefined)}
              placeholder="Ex: 33"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="abdominalCirc">Abdômen *</Label>
            <Input
              id="abdominalCirc"
              type="number"
              step="0.1"
              min={0}
              value={formData.abdominalCirc || ''}
              onChange={(e) => updateField('abdominalCirc', parseFloat(e.target.value) || undefined)}
              placeholder="Ex: 74"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="waistCirc">Cintura *</Label>
            <Input
              id="waistCirc"
              type="number"
              step="0.1"
              min={0}
              value={formData.waistCirc || ''}
              onChange={(e) => updateField('waistCirc', parseFloat(e.target.value) || undefined)}
              placeholder="Ex: 67"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hipCirc">Quadril *</Label>
            <Input
              id="hipCirc"
              type="number"
              step="0.1"
              min={0}
              value={formData.hipCirc || ''}
              onChange={(e) => updateField('hipCirc', parseFloat(e.target.value) || undefined)}
              placeholder="Ex: 88"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wristCirc">Punho *</Label>
            <Input
              id="wristCirc"
              type="number"
              step="0.1"
              min={0}
              value={formData.wristCirc || ''}
              onChange={(e) => updateField('wristCirc', parseFloat(e.target.value) || undefined)}
              placeholder="Ex: 14.5"
            />
          </div>
        </CardContent>
      </Card>

      {/* Functional Tests */}
      <Card className="animate-fade-in delay-300">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Activity className="h-5 w-5 text-primary" />
            Testes Funcionais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Grip Strength */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm">Dinamometria - Força de Preensão Manual (kgf)</h4>
              <p className="text-xs text-muted-foreground">3 medições por lado • Resultado = média dos maiores valores</p>
            </div>
            
            <div className="space-y-2">
              <Label className="text-primary font-medium">Mão Direita *</Label>
              <div className="grid grid-cols-3 gap-3">
                {[1, 2, 3].map(n => (
                  <div key={`r${n}`} className="space-y-1">
                    <Label htmlFor={`gripStrengthRight${n}`} className="text-xs text-muted-foreground">{n}ª Medição</Label>
                    <Input
                      id={`gripStrengthRight${n}`}
                      type="number"
                      step="0.1"
                      min={0}
                      value={(formData as any)[`gripStrengthRight${n}`] || ''}
                      onChange={(e) => updateField(`gripStrengthRight${n}` as any, parseFloat(e.target.value) || undefined)}
                      placeholder="kgf"
                    />
                  </div>
                ))}
              </div>
            </div>
            
            <div className="space-y-2">
              <Label className="text-primary font-medium">Mão Esquerda *</Label>
              <div className="grid grid-cols-3 gap-3">
                {[1, 2, 3].map(n => (
                  <div key={`l${n}`} className="space-y-1">
                    <Label htmlFor={`gripStrengthLeft${n}`} className="text-xs text-muted-foreground">{n}ª Medição</Label>
                    <Input
                      id={`gripStrengthLeft${n}`}
                      type="number"
                      step="0.1"
                      min={0}
                      value={(formData as any)[`gripStrengthLeft${n}`] || ''}
                      onChange={(e) => updateField(`gripStrengthLeft${n}` as any, parseFloat(e.target.value) || undefined)}
                      placeholder="kgf"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Heart Rate Monitoring */}
          <div className="border-t pt-4">
            <div className="flex items-center gap-2 mb-3">
              <HeartPulse className="h-4 w-4 text-destructive" />
              <h4 className="font-medium text-sm">Monitoramento de Frequência Cardíaca</h4>
              <span className="text-xs text-muted-foreground ml-auto">Opcional • Ref.: Tousignant-Laflamme (2005), Douglas (2006)</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label htmlFor="restingHR" className="text-xs text-muted-foreground">FC Repouso (bpm)</Label>
                <Input
                  id="restingHR"
                  type="number"
                  min={30}
                  max={200}
                  value={formData.restingHR || ''}
                  onChange={(e) => updateField('restingHR', parseInt(e.target.value) || undefined)}
                  placeholder="Ex: 72"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="activityHR" className="text-xs text-muted-foreground">FC Teste (bpm)</Label>
                <Input
                  id="activityHR"
                  type="number"
                  min={30}
                  max={220}
                  value={formData.activityHR || ''}
                  onChange={(e) => updateField('activityHR', parseInt(e.target.value) || undefined)}
                  placeholder="Ex: 95"
                />
              </div>
              <div className="col-span-2 flex flex-wrap items-center gap-4 pt-4 md:pt-0 md:items-end">
                <div className="flex items-center space-x-1.5">
                  <Checkbox
                    id="painReport"
                    checked={formData.painReport || false}
                    onCheckedChange={(checked) => updateField('painReport', checked === true)}
                  />
                  <Label htmlFor="painReport" className="text-xs font-normal cursor-pointer">Relato de dor</Label>
                </div>
                <div className="flex items-center space-x-1.5">
                  <Checkbox
                    id="painCorrelation"
                    checked={formData.painCorrelation || false}
                    onCheckedChange={(checked) => updateField('painCorrelation', checked === true)}
                  />
                  <Label htmlFor="painCorrelation" className="text-xs font-normal cursor-pointer">Correlação FC ↔ dor</Label>
                </div>
                <div className="flex items-center space-x-1.5">
                  <Checkbox
                    id="sustainedElevation"
                    checked={formData.sustainedElevation || false}
                    onCheckedChange={(checked) => updateField('sustainedElevation', checked === true)}
                  />
                  <Label htmlFor="sustainedElevation" className="text-xs font-normal cursor-pointer">FC sustentada elevada</Label>
                </div>
              </div>
            </div>
          </div>

          {/* Sit and Reach Test */}
          <div className="border-t pt-4">
            <h4 className="font-medium text-sm mb-3">Teste Sentar e Alcançar - Mobilidade Anteroposterior</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="kneeMalleolus">Distância Joelho-Maléolo - J/M (cm) *</Label>
                <Input
                  id="kneeMalleolus"
                  type="number"
                  step="0.5"
                  min={0}
                  value={formData.kneeMalleolus || ''}
                  onChange={(e) => updateField('kneeMalleolus', parseFloat(e.target.value) || undefined)}
                  placeholder="Ex: 38"
                />
                <p className="text-xs text-muted-foreground">
                  Referência máxima individual. Ex: 40 cm = 100% se não alcançar
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sitAndReach">Déficit Encontrado - MOB AP (cm) *</Label>
                <Input
                  id="sitAndReach"
                  type="text"
                  inputMode="decimal"
                  value={formData.sitAndReach !== undefined ? formData.sitAndReach.toString() : ''}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === '' || value === '-') {
                      updateField('sitAndReach', undefined);
                    } else {
                      const parsed = parseFloat(value.replace(',', '.'));
                      if (!isNaN(parsed)) {
                        updateField('sitAndReach', parsed);
                      }
                    }
                  }}
                  placeholder="Ex: 0 ou 15"
                />
                <p className="text-xs text-muted-foreground">
                  Distância que falta para alcançar os pés (0 = alcança)
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="animate-fade-in delay-400">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="h-5 w-5 text-primary" />
            Observações do Examinador
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="observations">Observações (opcional)</Label>
            <Textarea
              id="observations"
              value={formData.observations || ''}
              onChange={(e) => updateField('observations', e.target.value)}
              placeholder="Anotações adicionais sobre o exame, condições especiais, limitações observadas..."
              rows={4}
            />
          </div>
        </CardContent>
      </Card>

      {/* Submit Button */}
      <div className="flex justify-end pt-4">
        <Button type="submit" size="lg" className="gap-2">
          <ClipboardList className="h-5 w-5" />
          Gerar Diagnóstico
        </Button>
      </div>
    </form>
  );
}
