import { useEffect, useState, useRef } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { StoredExam } from '@/lib/examDatabase';
import { getExamsByCpf } from '@/lib/examDatabase';
import { EXAM_TYPE_LABELS, ExamType } from '@/lib/diagnosticEngine';
import { calculateBMI, formatHeightMeters, getBMIClassification } from '@/lib/excelExport';
import { generateExamHash, formatVerificationCode } from '@/lib/examSecurity';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Printer, X, ShieldCheck, History } from 'lucide-react';
import logoSw from '@/assets/logo-sw-group.png';

interface ExamReportDialogProps {
  exam: StoredExam | null;
  open: boolean;
  onClose: () => void;
}

export function ExamReportDialog({ exam, open, onClose }: ExamReportDialogProps) {
  const [verificationHash, setVerificationHash] = useState('');
  const page1Ref = useRef<HTMLDivElement>(null);
  const page2Ref = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [previousExams, setPreviousExams] = useState<StoredExam[]>([]);

  // Editable referrals & recommendations
  const [editableReferrals, setEditableReferrals] = useState<{ text: string; include: boolean }[]>([]);
  const [editableRecommendations, setEditableRecommendations] = useState<{ text: string; include: boolean }[]>([]);
  const [includeReferralsSection, setIncludeReferralsSection] = useState(true);

  useEffect(() => {
    if (exam) {
      generateExamHash(exam.id, exam.patientData.examNumber, exam.patientData.cpf, exam.examDate)
        .then(hash => setVerificationHash(hash));
      
      // Load previous exams
      getExamsByCpf(exam.patientData.cpf).then(exams => {
        const prev = exams.filter(e => e.id !== exam.id && new Date(e.examDate) < new Date(exam.examDate));
        setPreviousExams(prev);
      });

      // Initialize editable referrals
      setEditableReferrals(
        exam.healthIndex.referrals.map(r => ({ text: r, include: true }))
      );
      setEditableRecommendations(
        exam.healthIndex.recommendations.map(r => ({ text: r, include: true }))
      );
      setIncludeReferralsSection(true);
    }
  }, [exam]);

  if (!exam) return null;

  const strength = exam.healthIndex.diagnostics.find(d => d.id === 'strength');
  const obesity = exam.healthIndex.diagnostics.find(d => d.id === 'obesity');
  const cardiac = exam.healthIndex.diagnostics.find(d => d.id === 'cardiac');
  const muscle = exam.healthIndex.diagnostics.find(d => d.id === 'muscle');
  const mobility = exam.healthIndex.diagnostics.find(d => d.id === 'mobility');
  const bmi = calculateBMI(exam.patientData.weight, exam.patientData.height);

  const renderPageToCanvas = async (element: HTMLDivElement) => {
    return html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      width: 794,
      windowWidth: 794,
    });
  };

  const handleExportPDF = async () => {
    if (!page1Ref.current) return;
    setIsGenerating(true);
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = 210;
      const margin = 5;
      const contentWidth = pdfWidth - margin * 2;

      // Render page 1
      const canvas1 = await renderPageToCanvas(page1Ref.current);
      const height1 = (canvas1.height * contentWidth) / canvas1.width;
      pdf.addImage(canvas1.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, height1);

      // Render page 2 if exists
      if (page2Ref.current) {
        pdf.addPage();
        const canvas2 = await renderPageToCanvas(page2Ref.current);
        const height2 = (canvas2.height * contentWidth) / canvas2.width;
        pdf.addImage(canvas2.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, height2);
      }

      const fileName = `Parecer_${exam.patientData.examNumber.replace('/', '-')}_${exam.patientData.name.split(' ')[0]}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error('Erro ao gerar PDF:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const getQualificationLabel = (qualification: string) => {
    switch (qualification) {
      case 'NENHUMA': return 'Nenhuma deficiência (0-4%)';
      case 'LEVE': return 'Deficiência leve (5-24%)';
      case 'MODERADA': return 'Deficiência moderada (25-49%)';
      case 'GRAVE': return 'Deficiência grave (50-95%)';
      case 'COMPLETA': return 'Deficiência completa (96-100%)';
      default: return qualification;
    }
  };

  const getOverallQualification = (deficiencyScore: number): string => {
    if (deficiencyScore <= 4) return 'Nenhuma deficiência';
    if (deficiencyScore <= 24) return 'Deficiência leve';
    if (deficiencyScore <= 49) return 'Deficiência moderada';
    if (deficiencyScore <= 95) return 'Deficiência grave';
    return 'Deficiência completa';
  };

  const overallQualification = getOverallQualification(exam.healthIndex.physicalDeficiencyScore);

  // Helper to render a diagnostic block
  function DiagBlock({ title, diag, children }: { title: string; diag: typeof strength; children?: React.ReactNode }) {
    if (!diag) return null;
    return (
      <div className="border border-border print:border-black rounded-md print:rounded-none overflow-hidden">
        <div className="bg-muted/40 print:bg-transparent px-3 py-1.5 border-b border-border print:border-black">
          <h3 className="text-xs font-bold text-foreground">{title}</h3>
        </div>
        <div className="px-3 py-2 space-y-1.5 text-xs">
          {children}
          <div className="border-t border-border print:border-black pt-1.5 mt-1.5">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Deficiência:</span>
              <span className="font-bold font-mono">{diag.deficiencyPercent.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between mt-0.5">
              <span className="text-muted-foreground">Qualificação CIF:</span>
              <span className="font-bold text-[10px]">
                {getQualificationLabel(diag.qualification)}
              </span>
            </div>
            <div className="flex justify-between mt-0.5">
              <span className="text-muted-foreground text-[10px]">Código CIF:</span>
              <span className="font-mono text-[10px]">{diag.cifCode}.{diag.cifLevel}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const lastPrevExam = previousExams.length > 0 ? previousExams[previousExams.length - 1] : null;

  let sectionNum = 3;

  // Method descriptions for footer
  const methodsList = [
    { area: 'Força Muscular', method: 'Dinamometria de Preensão Manual', ref: 'Protocolo ASHT (1992); Manual Dinamômetro CAMRY' },
    { area: 'Obesidade / Composição Corporal', method: 'Protocolo de Perimetria de Dotson & Davis (1991) e Penroe, Nelson e Fischer (1983)', ref: 'Tabela de Pollock & Wilmore (1993)' },
    { area: 'Risco Cardiometabólico', method: 'Relação Cintura-Estatura / Índice Vitruviano', ref: 'Ashwell, M (2010) e Lucas, RWC (2020)' },
    { area: 'Muscularidade', method: 'Protocolo de Lee RC, et al (2001)', ref: 'Janssen I, et al (2004)' },
    { area: 'Mobilidade Articular', method: 'Teste Sentar e Alcançar (Flexão em pé)', ref: 'Yamamoto, K. et al. (2009)' },
  ];

  const filteredReferrals = editableReferrals.filter(r => r.include);
  const filteredRecommendations = editableRecommendations.filter(r => r.include);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto print:max-w-none print:max-h-none print:overflow-visible print:shadow-none print:border-none">
        <DialogHeader className="print:hidden">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl">Parecer de Avaliação Física Funcional</DialogTitle>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleExportPDF} disabled={isGenerating} className="gap-2">
                <Printer className="h-4 w-4" />
                {isGenerating ? 'Gerando...' : 'Exportar PDF'}
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* ===== EDITING CONTROLS (not in PDF) ===== */}
        <div className="print:hidden border border-border rounded-lg p-4 space-y-4 bg-muted/20">
          <h4 className="text-sm font-semibold flex items-center gap-2">
            ✏️ Opções do Parecer
          </h4>
          
          <div className="flex items-center space-x-2">
            <Checkbox
              id="includeReferrals"
              checked={includeReferralsSection}
              onCheckedChange={(c) => setIncludeReferralsSection(c === true)}
            />
            <Label htmlFor="includeReferrals" className="text-sm cursor-pointer">
              Incluir seção de Encaminhamentos e Condutas no documento
            </Label>
          </div>

          {includeReferralsSection && (
            <div className="space-y-3">
              <div>
                <Label className="text-xs font-medium text-muted-foreground">Encaminhamentos sugeridos:</Label>
                {editableReferrals.map((ref, i) => (
                  <div key={i} className="flex items-center gap-2 mt-1">
                    <Checkbox
                      checked={ref.include}
                      onCheckedChange={(c) => {
                        const updated = [...editableReferrals];
                        updated[i] = { ...updated[i], include: c === true };
                        setEditableReferrals(updated);
                      }}
                    />
                    <input
                      className="flex-1 text-sm border border-border rounded px-2 py-1 bg-background"
                      value={ref.text}
                      onChange={(e) => {
                        const updated = [...editableReferrals];
                        updated[i] = { ...updated[i], text: e.target.value };
                        setEditableReferrals(updated);
                      }}
                    />
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1 text-xs"
                  onClick={() => setEditableReferrals([...editableReferrals, { text: '', include: true }])}
                >
                  + Adicionar encaminhamento
                </Button>
              </div>
              <div>
                <Label className="text-xs font-medium text-muted-foreground">Condutas terapêuticas sugeridas:</Label>
                {editableRecommendations.map((rec, i) => (
                  <div key={i} className="flex items-start gap-2 mt-1">
                    <Checkbox
                      className="mt-1"
                      checked={rec.include}
                      onCheckedChange={(c) => {
                        const updated = [...editableRecommendations];
                        updated[i] = { ...updated[i], include: c === true };
                        setEditableRecommendations(updated);
                      }}
                    />
                    <Textarea
                      className="flex-1 text-sm min-h-[36px]"
                      rows={1}
                      value={rec.text}
                      onChange={(e) => {
                        const updated = [...editableRecommendations];
                        updated[i] = { ...updated[i], text: e.target.value };
                        setEditableRecommendations(updated);
                      }}
                    />
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1 text-xs"
                  onClick={() => setEditableRecommendations([...editableRecommendations, { text: '', include: true }])}
                >
                  + Adicionar conduta
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* ===== PAGE 1: Header + ID + 5 Vulnerabilities + Conclusion ===== */}
        <div ref={page1Ref} id="exam-report-p1" className="bg-white text-black relative" style={{ width: '794px', padding: '20px 20px 10px 20px', fontSize: '12px', lineHeight: '1.4' }}>
          {/* Watermark */}
          <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden>
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] rotate-[-30deg]">
              <span className="text-[80px] font-black tracking-widest whitespace-nowrap" style={{ color: '#000' }}>
                SAÚDE WORK
              </span>
            </div>
          </div>

          <div className="relative z-10 space-y-0 border border-black overflow-hidden" style={{ borderWidth: '1px' }}>
            
            {/* ── HEADER INSTITUCIONAL ── */}
            <div className="flex items-center justify-between border-b border-black px-4 py-3" style={{ borderBottomWidth: '1px' }}>
              <div className="flex items-center gap-3">
                <img src={logoSw} alt="SW Group" className="h-10 w-auto" />
                <div>
                  <h1 className="font-bold tracking-tight" style={{ fontSize: '15px' }}>PARECER DE AVALIAÇÃO FÍSICA FUNCIONAL</h1>
                  <p className="text-gray-500" style={{ fontSize: '9px' }}>Diagnóstico Funcional baseado na CIF/OMS — 5 Vulnerabilidades</p>
                </div>
              </div>
              <div className="text-right text-gray-500" style={{ fontSize: '10px' }}>
                <p className="font-semibold text-black" style={{ fontSize: '11px' }}>Nº {exam.patientData.examNumber}</p>
                <p>{new Date(exam.examDate).toLocaleDateString('pt-BR')}</p>
              </div>
            </div>

            {/* ── TIPO DE EXAME ── */}
            <div className="px-4 py-1.5 border-b border-black" style={{ borderBottomWidth: '1px', backgroundColor: '#f8f8f8' }}>
              <div className="flex justify-between items-center" style={{ fontSize: '10px' }}>
                <span className="font-medium">
                  Tipo: <span className="font-bold">{EXAM_TYPE_LABELS[exam.patientData.examType as ExamType] || exam.patientData.examType}</span>
                </span>
                <span className="flex items-center gap-1 text-gray-500" style={{ fontSize: '9px' }}>
                  <ShieldCheck className="h-3 w-3" />
                  Documento verificável
                </span>
              </div>
            </div>

            {/* ── DADOS DO EXAMINADO ── */}
            <div className="px-4 py-3 border-b border-black" style={{ borderBottomWidth: '1px' }}>
              <h2 className="font-bold text-gray-500 uppercase tracking-wider mb-2" style={{ fontSize: '9px' }}>1. Identificação do Examinado</h2>
              <div className="grid grid-cols-4 gap-x-4 gap-y-1.5" style={{ fontSize: '10px' }}>
                <div className="col-span-2">
                  <span className="text-gray-500" style={{ fontSize: '9px' }}>Nome Completo</span>
                  <p className="font-semibold" style={{ borderBottom: '1px dotted #ccc', paddingBottom: '1px' }}>{exam.patientData.name}</p>
                </div>
                <div>
                  <span className="text-gray-500" style={{ fontSize: '9px' }}>CPF</span>
                  <p className="font-semibold font-mono" style={{ borderBottom: '1px dotted #ccc', paddingBottom: '1px' }}>{exam.patientData.cpf}</p>
                </div>
                <div>
                  <span className="text-gray-500" style={{ fontSize: '9px' }}>Sexo</span>
                  <p className="font-semibold" style={{ borderBottom: '1px dotted #ccc', paddingBottom: '1px' }}>{exam.patientData.gender === 'M' ? 'Masculino' : 'Feminino'}</p>
                </div>
                <div>
                  <span className="text-gray-500" style={{ fontSize: '9px' }}>Idade</span>
                  <p className="font-semibold" style={{ borderBottom: '1px dotted #ccc', paddingBottom: '1px' }}>{exam.patientData.age} anos</p>
                </div>
                <div>
                  <span className="text-gray-500" style={{ fontSize: '9px' }}>Estatura</span>
                  <p className="font-semibold" style={{ borderBottom: '1px dotted #ccc', paddingBottom: '1px' }}>{formatHeightMeters(exam.patientData.height)}</p>
                </div>
                <div>
                  <span className="text-gray-500" style={{ fontSize: '9px' }}>Peso</span>
                  <p className="font-semibold" style={{ borderBottom: '1px dotted #ccc', paddingBottom: '1px' }}>{exam.patientData.weight} kg</p>
                </div>
                <div>
                  <span className="text-gray-500" style={{ fontSize: '9px' }}>IMC</span>
                  <p className="font-semibold" style={{ borderBottom: '1px dotted #ccc', paddingBottom: '1px' }}>{bmi} — {getBMIClassification(bmi)}</p>
                </div>
                <div>
                  <span className="text-gray-500" style={{ fontSize: '9px' }}>Setor</span>
                  <p className="font-semibold" style={{ borderBottom: '1px dotted #ccc', paddingBottom: '1px' }}>{exam.patientData.sector || '—'}</p>
                </div>
                <div>
                  <span className="text-gray-500" style={{ fontSize: '9px' }}>Cargo</span>
                  <p className="font-semibold" style={{ borderBottom: '1px dotted #ccc', paddingBottom: '1px' }}>{exam.patientData.position || '—'}</p>
                </div>
              </div>
            </div>

            {/* ── RESULTADOS DA AVALIAÇÃO - 5 DIAGNÓSTICOS ── */}
            <div className="px-4 py-3 border-b border-black" style={{ borderBottomWidth: '1px' }}>
              <h2 className="font-bold text-gray-500 uppercase tracking-wider mb-2" style={{ fontSize: '9px' }}>2. Resultados da Avaliação — 5 Vulnerabilidades</h2>
              
              <div className="grid grid-cols-2 gap-3 mb-3">
                <DiagBlock title="Força Muscular — Dinamometria" diag={strength}>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>Mão Direita (kgf)</span>
                      <p className="font-mono font-semibold">
                        {exam.patientData.gripStrengthRight1} / {exam.patientData.gripStrengthRight2} / {exam.patientData.gripStrengthRight3}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>Mão Esquerda (kgf)</span>
                      <p className="font-mono font-semibold">
                        {exam.patientData.gripStrengthLeft1} / {exam.patientData.gripStrengthLeft2} / {exam.patientData.gripStrengthLeft3}
                      </p>
                    </div>
                  </div>
                </DiagBlock>

                <DiagBlock title="Obesidade — % de Gordura Corporal" diag={obesity}>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>% Gordura</span>
                      <p className="font-mono font-semibold">{obesity?.foundValue?.toFixed(1)}%</p>
                    </div>
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>Ideal</span>
                      <p className="font-mono font-semibold">{obesity?.idealValue}%</p>
                    </div>
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>Máximo</span>
                      <p className="font-mono font-semibold">{obesity?.maxValue}%</p>
                    </div>
                  </div>
                </DiagBlock>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <DiagBlock title="Risco Cardiometabólico — WHtR" diag={cardiac}>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>Índice Encontrado</span>
                      <p className="font-mono font-semibold">{cardiac?.foundValue}%</p>
                    </div>
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>Cintura</span>
                      <p className="font-mono font-semibold">{exam.patientData.waistCirc} cm</p>
                    </div>
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>Cintura Ideal</span>
                      <p className="font-mono font-semibold">{cardiac?.targetValue} cm</p>
                    </div>
                  </div>
                </DiagBlock>

                <DiagBlock title="Muscularidade — Massa Muscular" diag={muscle}>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>MM Encontrada</span>
                      <p className="font-mono font-semibold">{muscle?.foundValue} kg</p>
                    </div>
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>MM Ideal</span>
                      <p className="font-mono font-semibold">{muscle?.idealValue} kg</p>
                    </div>
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>MM Mínima</span>
                      <p className="font-mono font-semibold">{muscle?.minValue} kg</p>
                    </div>
                  </div>
                </DiagBlock>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <DiagBlock title="Mobilidade Articular — Flexibilidade" diag={mobility}>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>Joelho-Maléolo (cm)</span>
                      <p className="font-mono font-semibold">{exam.patientData.kneeMalleolus}</p>
                    </div>
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>MOB AP / Déficit (cm)</span>
                      <p className="font-mono font-semibold">{exam.patientData.sitAndReach}</p>
                    </div>
                    <div>
                      <span className="text-gray-500" style={{ fontSize: '9px' }}>Ideal</span>
                      <p className="font-mono font-semibold">0 cm</p>
                    </div>
                  </div>
                </DiagBlock>
              </div>
            </div>

            {/* ── CONCLUSÃO / DIAGNÓSTICO ── */}
            <div className="px-4 py-3" style={{}}>
              <h2 className="font-bold text-gray-500 uppercase tracking-wider mb-2" style={{ fontSize: '9px' }}>{sectionNum++}. Conclusão do Diagnóstico Funcional</h2>
              
              <div className="space-y-1 mb-3">
                {exam.healthIndex.diagnostics.map(d => {
                  const shortNames: Record<string, string> = {
                    'strength': 'Força Preensão Manual',
                    'obesity': 'Obesidade',
                    'cardiac': 'Risco Cardiometabólico',
                    'muscle': 'Muscularidade',
                    'mobility': 'Mobilidade Articular',
                  };
                  return (
                    <div key={d.id} className="flex items-center gap-2" style={{ fontSize: '10px' }}>
                      <span className="text-gray-500" style={{ width: '140px', minWidth: '140px', fontSize: '9px' }}>{shortNames[d.id] || d.name.split('—')[0].trim()}</span>
                      <div className="flex-1 rounded-full h-2 overflow-hidden" style={{ backgroundColor: '#e5e7eb' }}>
                        <div 
                          className="h-full rounded-full" 
                          style={{ width: `${Math.max(2, d.deficiencyPercent)}%`, backgroundColor: '#2563eb' }}
                        />
                      </div>
                      <span className="font-mono font-bold text-right" style={{ width: '50px', minWidth: '50px', fontSize: '9px' }}>{d.deficiencyPercent.toFixed(1)}%</span>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="border border-black p-3" style={{ borderWidth: '1px' }}>
                  <p className="text-gray-500 mb-1" style={{ fontSize: '9px' }}>Índice de Saúde Física (ISF)</p>
                  <p className="font-black font-mono" style={{ fontSize: '22px', color: '#2563eb' }}>
                    {exam.healthIndex.physicalHealthIndex}%
                  </p>
                </div>
                <div className="border border-black p-3" style={{ borderWidth: '1px' }}>
                  <p className="text-gray-500 mb-1" style={{ fontSize: '9px' }}>Índice de Deficiência Física (IDF)</p>
                  <p className="font-black font-mono" style={{ fontSize: '22px', color: '#dc2626' }}>
                    {exam.healthIndex.physicalDeficiencyScore}%
                  </p>
                </div>
                <div className="border border-black p-3" style={{ borderWidth: '1px' }}>
                  <p className="text-gray-500 mb-1" style={{ fontSize: '9px' }}>Qualificação Geral</p>
                  <p className="font-bold mt-1" style={{ fontSize: '11px' }}>
                    {overallQualification}
                  </p>
                </div>
              </div>
            </div>

          </div>
          {/* Page number */}
          <div className="text-center text-gray-400 mt-1" style={{ fontSize: '8px' }}>Página 1 de 2</div>
        </div>

        {/* Visual page separator */}
        <div className="print:hidden my-4 border-t-2 border-dashed border-muted-foreground/30 relative">
          <span className="absolute left-1/2 -translate-x-1/2 -top-3 bg-background px-3 text-xs text-muted-foreground">Página 2</span>
        </div>

        {/* ===== PAGE 2: History + HR + Referrals + Observations + Methods + Signatures ===== */}
        <div ref={page2Ref} id="exam-report-p2" className="bg-white text-black relative" style={{ width: '794px', padding: '20px 20px 10px 20px', fontSize: '12px', lineHeight: '1.4' }}>
          {/* Watermark */}
          <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden>
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] rotate-[-30deg]">
              <span className="text-[80px] font-black tracking-widest whitespace-nowrap" style={{ color: '#000' }}>
                SAÚDE WORK
              </span>
            </div>
          </div>

          <div className="relative z-10 space-y-0 border border-black overflow-hidden" style={{ borderWidth: '1px' }}>

            {/* Mini header for page 2 */}
            <div className="flex items-center justify-between border-b border-black px-4 py-2" style={{ borderBottomWidth: '1px', backgroundColor: '#f8f8f8' }}>
              <div className="flex items-center gap-2">
                <img src={logoSw} alt="SW Group" className="h-6 w-auto" />
                <span className="font-bold" style={{ fontSize: '10px' }}>PARECER DE AVALIAÇÃO FÍSICA FUNCIONAL</span>
              </div>
              <div className="text-right text-gray-500" style={{ fontSize: '9px' }}>
                <span className="font-semibold text-black">Nº {exam.patientData.examNumber}</span> — {exam.patientData.name}
              </div>
            </div>

            {/* ── HISTÓRICO / RESULTADOS ANTERIORES ── */}
            {previousExams.length > 0 && (
              <div className="px-4 py-3 border-b border-black" style={{ borderBottomWidth: '1px' }}>
                <h2 className="font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1" style={{ fontSize: '9px' }}>
                  <History className="h-3 w-3" />
                  {sectionNum++}. Histórico de Avaliações Anteriores
                </h2>
                <table className="w-full text-left" style={{ fontSize: '9px', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid black' }}>
                      <th className="py-1 pr-2 font-bold">Data</th>
                      <th className="py-1 pr-2 font-bold">Tipo</th>
                      <th className="py-1 pr-2 font-bold text-center">Força</th>
                      <th className="py-1 pr-2 font-bold text-center">Obesid.</th>
                      <th className="py-1 pr-2 font-bold text-center">Cardio</th>
                      <th className="py-1 pr-2 font-bold text-center">Muscul.</th>
                      <th className="py-1 pr-2 font-bold text-center">Mobil.</th>
                      <th className="py-1 font-bold text-center">ISF</th>
                      <th className="py-1 font-bold text-center">IDF</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previousExams.map((prev) => {
                      const pStr = prev.healthIndex.diagnostics.find(d => d.id === 'strength');
                      const pOb = prev.healthIndex.diagnostics.find(d => d.id === 'obesity');
                      const pCa = prev.healthIndex.diagnostics.find(d => d.id === 'cardiac');
                      const pMu = prev.healthIndex.diagnostics.find(d => d.id === 'muscle');
                      const pMo = prev.healthIndex.diagnostics.find(d => d.id === 'mobility');
                      return (
                        <tr key={prev.id} style={{ borderBottom: '1px dotted #ccc' }}>
                          <td className="py-1 pr-2">{new Date(prev.examDate).toLocaleDateString('pt-BR')}</td>
                          <td className="py-1 pr-2">{EXAM_TYPE_LABELS[prev.patientData.examType as ExamType] || prev.patientData.examType}</td>
                          <td className="py-1 pr-2 text-center font-mono">{pStr?.deficiencyPercent.toFixed(1)}%</td>
                          <td className="py-1 pr-2 text-center font-mono">{pOb?.deficiencyPercent.toFixed(1)}%</td>
                          <td className="py-1 pr-2 text-center font-mono">{pCa?.deficiencyPercent.toFixed(1)}%</td>
                          <td className="py-1 pr-2 text-center font-mono">{pMu?.deficiencyPercent.toFixed(1)}%</td>
                          <td className="py-1 pr-2 text-center font-mono">{pMo?.deficiencyPercent.toFixed(1)}%</td>
                          <td className="py-1 text-center font-mono font-bold" style={{ color: '#2563eb' }}>{prev.healthIndex.physicalHealthIndex}%</td>
                          <td className="py-1 text-center font-mono font-bold" style={{ color: '#dc2626' }}>{prev.healthIndex.physicalDeficiencyScore}%</td>
                        </tr>
                      );
                    })}
                    <tr style={{ borderBottom: '1px solid black', backgroundColor: '#f0f9ff' }}>
                      <td className="py-1 pr-2 font-bold">{new Date(exam.examDate).toLocaleDateString('pt-BR')} (atual)</td>
                      <td className="py-1 pr-2 font-bold">{EXAM_TYPE_LABELS[exam.patientData.examType as ExamType]}</td>
                      <td className="py-1 pr-2 text-center font-mono font-bold">{strength?.deficiencyPercent.toFixed(1)}%</td>
                      <td className="py-1 pr-2 text-center font-mono font-bold">{obesity?.deficiencyPercent.toFixed(1)}%</td>
                      <td className="py-1 pr-2 text-center font-mono font-bold">{cardiac?.deficiencyPercent.toFixed(1)}%</td>
                      <td className="py-1 pr-2 text-center font-mono font-bold">{muscle?.deficiencyPercent.toFixed(1)}%</td>
                      <td className="py-1 pr-2 text-center font-mono font-bold">{mobility?.deficiencyPercent.toFixed(1)}%</td>
                      <td className="py-1 text-center font-mono font-black" style={{ color: '#2563eb' }}>{exam.healthIndex.physicalHealthIndex}%</td>
                      <td className="py-1 text-center font-mono font-black" style={{ color: '#dc2626' }}>{exam.healthIndex.physicalDeficiencyScore}%</td>
                    </tr>
                  </tbody>
                </table>
                {lastPrevExam && (
                  <div className="mt-2 flex gap-4" style={{ fontSize: '9px' }}>
                    <span className="text-gray-500">
                      Evolução ISF: <span className="font-bold" style={{ color: exam.healthIndex.physicalHealthIndex >= lastPrevExam.healthIndex.physicalHealthIndex ? '#16a34a' : '#dc2626' }}>
                        {exam.healthIndex.physicalHealthIndex >= lastPrevExam.healthIndex.physicalHealthIndex ? '+' : ''}{(exam.healthIndex.physicalHealthIndex - lastPrevExam.healthIndex.physicalHealthIndex).toFixed(1)}%
                      </span>
                    </span>
                    <span className="text-gray-500">
                      Evolução IDF: <span className="font-bold" style={{ color: exam.healthIndex.physicalDeficiencyScore <= lastPrevExam.healthIndex.physicalDeficiencyScore ? '#16a34a' : '#dc2626' }}>
                        {exam.healthIndex.physicalDeficiencyScore <= lastPrevExam.healthIndex.physicalDeficiencyScore ? '' : '+'}{(exam.healthIndex.physicalDeficiencyScore - lastPrevExam.healthIndex.physicalDeficiencyScore).toFixed(1)}%
                      </span>
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* ── MONITORAMENTO CARDIOVASCULAR (conditional) ── */}
            {exam.healthIndex.hrAnalysis && (
              <div className="px-4 py-3 border-b border-black" style={{ borderBottomWidth: '1px' }}>
                <h2 className="font-bold text-gray-500 uppercase tracking-wider mb-2" style={{ fontSize: '9px' }}>{sectionNum++}. Monitoramento Cardiovascular — Dinamometria</h2>
                <div className="border border-black overflow-hidden" style={{ borderWidth: '1px' }}>
                  <div className="px-3 py-1.5 border-b border-black" style={{ borderBottomWidth: '1px', backgroundColor: '#f8f8f8' }}>
                    <h3 className="font-bold" style={{ fontSize: '10px' }}>Análise de Frequência Cardíaca</h3>
                    <p className="text-gray-500" style={{ fontSize: '8px' }}>Ref.: Tousignant-Laflamme (2005), Mankoff &amp; Imbert (Durão, 2012), Douglas (2006)</p>
                  </div>
                  <div className="px-3 py-2 space-y-2" style={{ fontSize: '10px' }}>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-gray-500" style={{ fontSize: '9px' }}>FC Repouso</span>
                        <p className="font-mono font-semibold">{exam.patientData.restingHR || '—'} bpm</p>
                      </div>
                      <div>
                        <span className="text-gray-500" style={{ fontSize: '9px' }}>FC Teste</span>
                        <p className="font-mono font-semibold">{exam.patientData.activityHR || '—'} bpm</p>
                      </div>
                      <div>
                        <span className="text-gray-500" style={{ fontSize: '9px' }}>Variação</span>
                        <p className="font-mono font-semibold">{exam.healthIndex.hrAnalysis!.hrVariationPercent > 0 ? '+' : ''}{exam.healthIndex.hrAnalysis!.hrVariationPercent}%</p>
                      </div>
                    </div>
                    <div className="pt-1" style={{ borderTop: '1px solid #e5e7eb' }}>
                      <div className="flex justify-between items-start">
                        <span className="text-gray-500" style={{ fontSize: '9px' }}>Classificação:</span>
                        <span className="font-bold text-right" style={{ fontSize: '9px', maxWidth: '70%' }}>
                          {exam.healthIndex.hrAnalysis.classificationLabel}
                        </span>
                      </div>
                    </div>
                    {exam.healthIndex.hrAnalysis.criteriaDetails.length > 0 && (
                      <div style={{ fontSize: '9px' }}>
                        <span className="text-gray-500">Critérios ({exam.healthIndex.hrAnalysis.criteriaCount}):</span>
                        <ul className="list-disc list-inside text-gray-500">
                          {exam.healthIndex.hrAnalysis.criteriaDetails.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="rounded p-1.5" style={{ backgroundColor: '#f8f8f8', fontSize: '9px' }}>
                      <strong>Conduta:</strong> {exam.healthIndex.hrAnalysis.recommendation}
                    </div>
                    <p className="italic text-gray-500" style={{ fontSize: '8px' }}>
                      Este sistema não emite diagnóstico clínico, apenas indica correlação fisiológica sugestiva ou não de dor relacionada à atividade laboral.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ── PARECER / ENCAMINHAMENTOS ── */}
            {includeReferralsSection && (filteredReferrals.length > 0 || filteredRecommendations.length > 0) && (
              <div className="px-4 py-3 border-b border-black" style={{ borderBottomWidth: '1px' }}>
                <h2 className="font-bold text-gray-500 uppercase tracking-wider mb-2" style={{ fontSize: '9px' }}>{sectionNum++}. Parecer e Condutas Terapêuticas</h2>
                <p className="text-gray-500 mb-2" style={{ fontSize: '9px' }}>
                  Em função das deficiências físico-funcionais qualificadas pela CIF/OMS, convém que sejam providenciados encaminhamentos para:
                </p>
                {filteredReferrals.length > 0 && (
                  <div className="mb-2 space-y-0.5">
                    {filteredReferrals.map((ref, i) => (
                      <div key={i} className="flex items-center gap-1.5" style={{ fontSize: '10px' }}>
                        <span className="font-bold" style={{ color: '#2563eb' }}>✕</span>
                        <span className="font-medium">{ref.text}</span>
                      </div>
                    ))}
                  </div>
                )}
                {filteredRecommendations.length > 0 && (
                  <div className="mt-2">
                    <p className="text-gray-500 mb-1" style={{ fontSize: '9px' }}>Em relação a empreender condutas terapêuticas, convém:</p>
                    <ul className="space-y-0.5" style={{ fontSize: '10px' }}>
                      {filteredRecommendations.map((rec, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="mt-0.5" style={{ color: '#2563eb' }}>•</span>
                          <span>{rec.text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* ── OBSERVAÇÕES ── */}
            <div className="px-4 py-3 border-b border-black" style={{ borderBottomWidth: '1px' }}>
              <h2 className="font-bold text-gray-500 uppercase tracking-wider mb-1" style={{ fontSize: '9px' }}>{sectionNum++}. Observações do Examinador</h2>
              <div className="min-h-[40px] border border-dashed border-black p-2 whitespace-pre-wrap" style={{ fontSize: '10px', borderWidth: '1px' }}>
                {exam.patientData.observations || 'Sem observações.'}
              </div>
            </div>

            {/* ── MÉTODOS UTILIZADOS ── */}
            <div className="px-4 py-3 border-b border-black" style={{ borderBottomWidth: '1px', backgroundColor: '#fafafa' }}>
              <h2 className="font-bold text-gray-500 uppercase tracking-wider mb-2" style={{ fontSize: '9px' }}>{sectionNum++}. Métodos Utilizados</h2>
              <table className="w-full" style={{ fontSize: '8px', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #ccc' }}>
                    <th className="py-0.5 pr-2 text-left font-bold text-gray-600">Área</th>
                    <th className="py-0.5 pr-2 text-left font-bold text-gray-600">Método Utilizado</th>
                    <th className="py-0.5 text-left font-bold text-gray-600">Referência</th>
                  </tr>
                </thead>
                <tbody>
                  {methodsList.map((m, i) => (
                    <tr key={i} style={{ borderBottom: '1px dotted #e5e7eb' }}>
                      <td className="py-0.5 pr-2 font-medium">{m.area}</td>
                      <td className="py-0.5 pr-2">{m.method}</td>
                      <td className="py-0.5">{m.ref}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ── REFERÊNCIA CIF ── */}
            <div className="px-4 py-2 border-b border-black" style={{ borderBottomWidth: '1px', backgroundColor: '#f8f8f8' }}>
              <p className="text-gray-500 leading-relaxed" style={{ fontSize: '8px' }}>
                <strong>Referência metodológica:</strong> Classificação de deficiências conforme CIF — Classificação Internacional de Funcionalidade, 
                Incapacidade e Saúde (OMS, 2001). Escala de gravidade: Nenhuma (0-4%), Leve (5-24%), Moderada (25-49%), Grave (50-95%), Completa (96-100%).
                O Índice de Saúde Física (ISF) é um indicador composto de 5 vulnerabilidades (Força, Obesidade, Risco Cardiometabólico, Muscularidade, Mobilidade).
                O Índice de Deficiência Física (IDF) = 100% - ISF.
              </p>
            </div>

            {/* ── ASSINATURAS ── */}
            <div className="px-4 py-4 border-b border-black" style={{ borderBottomWidth: '1px' }}>
              <div className="grid grid-cols-2 gap-8">
                <div className="text-center">
                  <div className="mb-1" style={{ borderBottom: '1px solid #666', height: '40px' }} />
                  <p className="font-semibold" style={{ fontSize: '10px' }}>{exam.patientData.examiner || '______________________'}</p>
                  <p className="text-gray-500" style={{ fontSize: '9px' }}>Examinador — {exam.patientData.councilNumber || 'Conselho: ___________'}</p>
                </div>
                <div className="text-center">
                  <div className="mb-1" style={{ borderBottom: '1px solid #666', height: '40px' }} />
                  <p className="font-semibold" style={{ fontSize: '10px' }}>{exam.patientData.name}</p>
                  <p className="text-gray-500" style={{ fontSize: '9px' }}>Examinado — CPF: {exam.patientData.cpf}</p>
                </div>
              </div>
            </div>

            {/* ── RODAPÉ DE SEGURANÇA ── */}
            <div className="px-4 py-2" style={{ backgroundColor: '#f8f8f8' }}>
              <div className="flex items-center justify-between text-gray-500" style={{ fontSize: '8px' }}>
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3 w-3" />
                  <div>
                    <p className="font-semibold">Código de verificação: <span className="font-mono">{formatVerificationCode(verificationHash)}</span></p>
                    <p>Documento gerado eletronicamente em {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold">SW Plataforma de Saúde</p>
                  <p>ID: {exam.id.substring(0, 8).toUpperCase()}</p>
                </div>
              </div>
            </div>

          </div>
          {/* Page number */}
          <div className="text-center text-gray-400 mt-1" style={{ fontSize: '8px' }}>Página 2 de 2</div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
