import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { StoredExam } from '@/lib/examStorage';
import { calculateBMI, getBMIClassification } from '@/lib/excelExport';
import { Scale, Dumbbell, Accessibility, Search, Users, ChevronRight, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ExamReportDialog } from '@/components/ExamReportDialog';

interface DashboardChartsProps {
  exams: StoredExam[];
  sectors: string[];
  positions: string[];
  selectedSector: string;
  selectedPosition: string;
  selectedExamType: string;
  onSectorChange: (value: string) => void;
  onPositionChange: (value: string) => void;
  onExamTypeChange: (value: string) => void;
}

type BMICategory = 'Desnutrido' | 'Saudável' | 'Sobrepeso' | 'Obeso';
type DeficiencyLevel = 'Nenhuma' | 'Leve' | 'Moderada' | 'Grave' | 'Completa';

function getBMICategory(bmi: number): BMICategory {
  if (bmi < 18.5) return 'Desnutrido';
  if (bmi < 25) return 'Saudável';
  if (bmi < 30) return 'Sobrepeso';
  return 'Obeso';
}

function getDeficiencyLevel(percent: number): DeficiencyLevel {
  if (percent <= 4) return 'Nenhuma';
  if (percent <= 24) return 'Leve';
  if (percent <= 49) return 'Moderada';
  if (percent <= 95) return 'Grave';
  return 'Completa';
}

const LEVEL_STYLES: Record<DeficiencyLevel, string> = {
  'Nenhuma': 'bg-gray-200 text-gray-800',
  'Leve': 'bg-green-100 text-green-800',
  'Moderada': 'bg-yellow-100 text-yellow-800',
  'Grave': 'bg-red-100 text-red-800',
  'Completa': 'bg-gray-900 text-white',
};

const BMI_STYLES: Record<BMICategory, string> = {
  'Desnutrido': 'bg-blue-100 text-blue-800',
  'Saudável': 'bg-green-100 text-green-800',
  'Sobrepeso': 'bg-yellow-100 text-yellow-800',
  'Obeso': 'bg-red-100 text-red-800',
};

const DEFICIENCY_LEVELS: DeficiencyLevel[] = ['Nenhuma', 'Leve', 'Moderada', 'Grave', 'Completa'];
const BMI_CATEGORIES: BMICategory[] = ['Desnutrido', 'Saudável', 'Sobrepeso', 'Obeso'];

function computeStats(exams: StoredExam[]) {
  const bmi: Record<BMICategory, number> = { Desnutrido: 0, Saudável: 0, Sobrepeso: 0, Obeso: 0 };
  const strength: Record<DeficiencyLevel, number> = { Nenhuma: 0, Leve: 0, Moderada: 0, Grave: 0, Completa: 0 };
  const mobility: Record<DeficiencyLevel, number> = { Nenhuma: 0, Leve: 0, Moderada: 0, Grave: 0, Completa: 0 };

  exams.forEach(exam => {
    bmi[getBMICategory(calculateBMI(exam.patientData.weight, exam.patientData.height))]++;
    const s = exam.healthIndex.diagnostics.find(d => d.id === 'strength');
    if (s) strength[getDeficiencyLevel(s.deficiencyPercent)]++;
    const m = exam.healthIndex.diagnostics.find(d => d.id === 'mobility');
    if (m) mobility[getDeficiencyLevel(m.deficiencyPercent)]++;
  });

  return { bmi, strength, mobility, total: exams.length };
}

// Donut-style ring using CSS
function StatRing({ value, total, color, label }: { value: number; total: number; color: string; label: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="relative w-10 h-10">
        <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
          <path
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            fill="none"
            stroke="hsl(var(--muted))"
            strokeWidth="3"
          />
          <path
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeDasharray={`${pct}, 100`}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">{pct}%</span>
      </div>
      <div>
        <p className="text-xs font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{value}/{total}</p>
      </div>
    </div>
  );
}

function VulnerabilityPanel({
  title,
  icon,
  categories,
  counts,
  total,
  styles,
  criticalCategories,
  criticalColor,
  activeCategory,
  onCategoryClick,
}: {
  title: string;
  icon: React.ReactNode;
  categories: string[];
  counts: Record<string, number>;
  total: number;
  styles: Record<string, string>;
  criticalCategories: string[];
  criticalColor: string;
  activeCategory: string | null;
  onCategoryClick: (category: string) => void;
}) {
  const criticalCount = criticalCategories.reduce((sum, c) => sum + (counts[c] || 0), 0);

  return (
    <Card>
      <CardContent className="pt-5 pb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {icon}
            <span className="font-semibold text-sm">{title}</span>
          </div>
          <StatRing value={criticalCount} total={total} color={criticalColor} label="Crítico" />
        </div>
        <div className="grid grid-cols-5 gap-1">
          {categories.map(cat => {
            const count = counts[cat] || 0;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            const isActive = activeCategory === cat;
            return (
              <div
                key={cat}
                className={`text-center cursor-pointer transition-all rounded-lg ${isActive ? 'ring-2 ring-primary ring-offset-2' : 'hover:opacity-80'}`}
                onClick={() => onCategoryClick(cat)}
              >
                <div className={`rounded-md py-2 px-1 ${styles[cat]}`}>
                  <p className="text-lg font-bold">{count}</p>
                  <p className="text-[10px] font-medium leading-tight">{pct}%</p>
                </div>
                <p className="text-[10px] mt-1 text-muted-foreground font-medium">{cat}</p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function ExamRow({ exam, onView }: { exam: StoredExam; onView: (exam: StoredExam) => void }) {
  const bmi = calculateBMI(exam.patientData.weight, exam.patientData.height);
  const bmiCat = getBMICategory(bmi);
  const strength = exam.healthIndex.diagnostics.find(d => d.id === 'strength');
  const mobility = exam.healthIndex.diagnostics.find(d => d.id === 'mobility');
  const strengthLevel = strength ? getDeficiencyLevel(strength.deficiencyPercent) : 'Nenhuma';
  const mobilityLevel = mobility ? getDeficiencyLevel(mobility.deficiencyPercent) : 'Nenhuma';

  return (
    <tr className="border-b last:border-0 hover:bg-muted/30">
      <td className="p-2">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onView(exam)}>
          <Eye className="h-3.5 w-3.5" />
        </Button>
      </td>
      <td className="p-2 text-xs font-medium">{exam.patientData.name}</td>
      <td className="p-2 text-xs text-muted-foreground">{exam.patientData.sector || '—'}</td>
      <td className="p-2 text-xs text-muted-foreground">{exam.patientData.position || '—'}</td>
      <td className="p-2 text-center">
        <span className={`inline-block px-1.5 py-0.5 rounded text-xs font-medium ${BMI_STYLES[bmiCat]}`}>
          {bmi} <span className="text-[10px]">({bmiCat})</span>
        </span>
      </td>
      <td className="p-2 text-center">
        <span className={`inline-block px-1.5 py-0.5 rounded text-xs font-medium ${LEVEL_STYLES[strengthLevel]}`}>
          {strength?.deficiencyPercent?.toFixed(0)}% <span className="text-[10px]">({strengthLevel})</span>
        </span>
      </td>
      <td className="p-2 text-center">
        <span className={`inline-block px-1.5 py-0.5 rounded text-xs font-medium ${LEVEL_STYLES[mobilityLevel]}`}>
          {mobility?.deficiencyPercent?.toFixed(0)}% <span className="text-[10px]">({mobilityLevel})</span>
        </span>
      </td>
      <td className="p-2 text-center">
        <span className="text-xs font-mono font-bold">{exam.healthIndex.physicalHealthIndex}%</span>
      </td>
    </tr>
  );
}

type ActiveFilter = {
  metric: 'bmi' | 'strength' | 'mobility';
  category: string;
} | null;

export function DashboardCharts({
  exams,
  sectors,
  positions,
  selectedSector,
  selectedPosition,
  selectedExamType,
  onSectorChange,
  onPositionChange,
  onExamTypeChange,
}: DashboardChartsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingExam, setViewingExam] = useState<StoredExam | null>(null);
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>(null);

  const examTypes = useMemo(() => {
    return Array.from(new Set(exams.map(e => e.patientData.examType).filter(Boolean))).sort();
  }, [exams]);

  const filteredExams = useMemo(() => {
    let result = exams;
    if (selectedSector && selectedSector !== 'all')
      result = result.filter(e => e.patientData.sector === selectedSector);
    if (selectedPosition && selectedPosition !== 'all')
      result = result.filter(e => e.patientData.position === selectedPosition);
    if (selectedExamType && selectedExamType !== 'all')
      result = result.filter(e => e.patientData.examType === selectedExamType);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(e =>
        e.patientData.name.toLowerCase().includes(q) ||
        (e.patientData.sector || '').toLowerCase().includes(q) ||
        (e.patientData.position || '').toLowerCase().includes(q) ||
        (e.patientData.cpf || '').includes(q)
      );
    }
    return result;
  }, [exams, selectedSector, selectedPosition, selectedExamType, searchQuery]);

  const stats = useMemo(() => computeStats(filteredExams), [filteredExams]);
  const totalExams = filteredExams.length;

  // Context label
  const contextLabel = useMemo(() => {
    const parts: string[] = [];
    if (selectedExamType && selectedExamType !== 'all') parts.push(selectedExamType);
    if (selectedSector && selectedSector !== 'all') parts.push(selectedSector);
    if (selectedPosition && selectedPosition !== 'all') parts.push(selectedPosition);
    return parts.length > 0 ? parts.join(' → ') : 'Todos os exames';
  }, [selectedExamType, selectedSector, selectedPosition]);

  const handleCategoryClick = (metric: 'bmi' | 'strength' | 'mobility', category: string) => {
    if (activeFilter?.metric === metric && activeFilter?.category === category) {
      setActiveFilter(null);
    } else {
      setActiveFilter({ metric, category });
    }
  };

  // Filter exams by active card filter
  const displayExams = useMemo(() => {
    let result = filteredExams;
    if (activeFilter) {
      result = result.filter(exam => {
        if (activeFilter.metric === 'bmi') {
          const bmi = calculateBMI(exam.patientData.weight, exam.patientData.height);
          return getBMICategory(bmi) === activeFilter.category;
        } else if (activeFilter.metric === 'strength') {
          const s = exam.healthIndex.diagnostics.find(d => d.id === 'strength');
          return s ? getDeficiencyLevel(s.deficiencyPercent) === activeFilter.category : false;
        } else {
          const m = exam.healthIndex.diagnostics.find(d => d.id === 'mobility');
          return m ? getDeficiencyLevel(m.deficiencyPercent) === activeFilter.category : false;
        }
      });
    }
    return [...result].sort((a, b) => a.healthIndex.physicalHealthIndex - b.healthIndex.physicalHealthIndex);
  }, [filteredExams, activeFilter]);

  return (
    <div className="space-y-4">
      {/* Filters Bar */}
      <Card>
        <CardContent className="pt-5 pb-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="text-xs text-muted-foreground mb-1 block">Pesquisar</label>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Nome, setor, cargo ou CPF..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Tipo de Exame</label>
              <Select value={selectedExamType} onValueChange={onExamTypeChange}>
                <SelectTrigger className="w-44 h-9">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os Tipos</SelectItem>
                  {examTypes.map(t => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Setor</label>
              <Select value={selectedSector} onValueChange={onSectorChange}>
                <SelectTrigger className="w-52 h-9">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os Setores</SelectItem>
                  {sectors.map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Cargo</label>
              <Select value={selectedPosition} onValueChange={onPositionChange}>
                <SelectTrigger className="w-52 h-9">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os Cargos</SelectItem>
                  {positions.map(p => (
                    <SelectItem key={p} value={p}>{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Active context */}
          <div className="flex items-center gap-2 mt-3 pt-3 border-t">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">{contextLabel}</span>
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
            <Badge variant="secondary" className="font-mono">{totalExams} avaliado(s)</Badge>
          </div>
        </CardContent>
      </Card>

      {totalExams > 0 ? (
        <>
          {/* Vulnerability Summary - 3 panels */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <VulnerabilityPanel
              title="IMC"
              icon={<Scale className="h-4 w-4 text-primary" />}
              categories={BMI_CATEGORIES}
              counts={stats.bmi}
              total={stats.total}
              styles={BMI_STYLES}
              criticalCategories={['Obeso']}
              criticalColor="hsl(0, 72%, 51%)"
              activeCategory={activeFilter?.metric === 'bmi' ? activeFilter.category : null}
              onCategoryClick={(cat) => handleCategoryClick('bmi', cat)}
            />
            <VulnerabilityPanel
              title="Força"
              icon={<Dumbbell className="h-4 w-4 text-primary" />}
              categories={DEFICIENCY_LEVELS}
              counts={stats.strength}
              total={stats.total}
              styles={LEVEL_STYLES}
              criticalCategories={['Grave', 'Completa']}
              criticalColor="hsl(0, 72%, 51%)"
              activeCategory={activeFilter?.metric === 'strength' ? activeFilter.category : null}
              onCategoryClick={(cat) => handleCategoryClick('strength', cat)}
            />
            <VulnerabilityPanel
              title="Mobilidade"
              icon={<Accessibility className="h-4 w-4 text-primary" />}
              categories={DEFICIENCY_LEVELS}
              counts={stats.mobility}
              total={stats.total}
              styles={LEVEL_STYLES}
              criticalCategories={['Grave', 'Completa']}
              criticalColor="hsl(0, 72%, 51%)"
              activeCategory={activeFilter?.metric === 'mobility' ? activeFilter.category : null}
              onCategoryClick={(cat) => handleCategoryClick('mobility', cat)}
            />
          </div>

          {/* Individual Results Table */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4" />
                Examinados — Detalhamento Individual
                {activeFilter && (
                  <Badge variant="outline" className="ml-2 cursor-pointer" onClick={() => setActiveFilter(null)}>
                    {activeFilter.metric === 'bmi' ? 'IMC' : activeFilter.metric === 'strength' ? 'Força' : 'Mobilidade'}: {activeFilter.category} ✕
                  </Badge>
                )}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {activeFilter ? `Filtrado por ${activeFilter.category} — ${displayExams.length} resultado(s)` : 'Ordenado do menor índice de saúde para o maior (mais crítico primeiro)'}
              </p>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-background z-10">
                    <tr className="border-b bg-muted/50">
                      <th className="p-2 w-10"></th>
                      <th className="text-left p-2 font-medium text-xs">Nome</th>
                      <th className="text-left p-2 font-medium text-xs">Setor</th>
                      <th className="text-left p-2 font-medium text-xs">Cargo</th>
                      <th className="text-center p-2 font-medium text-xs">IMC</th>
                      <th className="text-center p-2 font-medium text-xs">Força</th>
                      <th className="text-center p-2 font-medium text-xs">Mobilidade</th>
                      <th className="text-center p-2 font-medium text-xs">Índice</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayExams.map(exam => (
                      <ExamRow key={exam.id} exam={exam} onView={setViewingExam} />
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardContent className="py-12">
            <p className="text-center text-muted-foreground">
              Nenhum exame encontrado com os filtros selecionados.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Exam Report Dialog */}
      <ExamReportDialog
        exam={viewingExam}
        open={viewingExam !== null}
        onClose={() => setViewingExam(null)}
      />
    </div>
  );
}
