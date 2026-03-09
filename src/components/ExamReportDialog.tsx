import { useEffect, useState, useRef } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { StoredExam } from '@/lib/examDatabase';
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
import { Printer, X, ShieldCheck } from 'lucide-react';
import logoSw from '@/assets/logo-sw-group.png';

interface ExamReportDialogProps {
  exam: StoredExam | null;
  open: boolean;
  onClose: () => void;
}

export function ExamReportDialog({ exam, open, onClose }: ExamReportDialogProps) {
  const [verificationHash, setVerificationHash] = useState('');
  const reportRef = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  useEffect(() => {
    if (exam) {
      generateExamHash(exam.id, exam.patientData.examNumber, exam.patientData.cpf, exam.examDate)
        .then(hash => setVerificationHash(hash));
    }
  }, [exam]);

  if (!exam) return null;

  const strength = exam.healthIndex.diagnostics.find(d => d.id === 'strength');
  const obesity = exam.healthIndex.diagnostics.find(d => d.id === 'obesity');
  const cardiac = exam.healthIndex.diagnostics.find(d => d.id === 'cardiac');
  const muscle = exam.healthIndex.diagnostics.find(d => d.id === 'muscle');
  const mobility = exam.healthIndex.diagnostics.find(d => d.id === 'mobility');
  const bmi = calculateBMI(exam.patientData.weight, exam.patientData.height);

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    setIsGenerating(true);
    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });

      const imgWidth = 190;
      const pageHeight = 277;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgData = canvas.toDataURL('image/png');

      let heightLeft = imgHeight;
      let position = 10;

      pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const fileName = `Laudo_${exam.patientData.examNumber.replace('/', '-')}_${exam.patientData.name.split(' ')[0]}.pdf`;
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
        <div className="bg-muted/40 print:bg-transparent px-4 py-2 border-b border-border print:border-black">
          <h3 className="text-sm font-bold text-foreground">{title}</h3>
        </div>
        <div className="px-4 py-3 space-y-2 text-sm">
          {children}
          <div className="border-t border-border print:border-black pt-2 mt-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Deficiência:</span>
              <span className="font-bold font-mono">{diag.deficiencyPercent.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-muted-foreground">Qualificação CIF:</span>
              <span className="font-bold text-xs">
                {getQualificationLabel(diag.qualification)}
              </span>
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-muted-foreground text-xs">Código CIF:</span>
              <span className="font-mono text-xs">{diag.cifCode}.{diag.cifLevel}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  let sectionNum = 3; // starts after identification section

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto print:max-w-none print:max-h-none print:overflow-visible print:shadow-none print:border-none">
        <DialogHeader className="print:hidden">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl">Laudo de Avaliação Funcional</DialogTitle>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleExportPDF} disabled={isGenerating} className="gap-2">
                <Printer className="h-4 w-4" />
                {isGenerating ? 'Gerando...' : 'Exportar PDF'}
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* ===== DOCUMENT CONTENT ===== */}
        <div ref={reportRef} id="exam-report" className="bg-white text-black relative">
          {/* Watermark */}
          <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden>
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] rotate-[-30deg]">
              <span className="text-[100px] font-black tracking-widest whitespace-nowrap" style={{ color: '#000' }}>
                SAÚDE WORK
              </span>
            </div>
          </div>

          <div className="relative z-10 space-y-0 border border-border rounded-lg print:border-black print:rounded-none overflow-hidden">
            
            {/* ── HEADER INSTITUCIONAL ── */}
            <div className="flex items-center justify-between border-b border-border print:border-black px-6 py-4 bg-muted/30 print:bg-transparent">
              <div className="flex items-center gap-4">
                <img src={logoSw} alt="SW Group" className="h-12 w-auto print:h-14" />
                <div>
                  <h1 className="text-lg font-bold text-foreground tracking-tight">LAUDO DE AVALIAÇÃO FÍSICA FUNCIONAL</h1>
                  <p className="text-xs text-muted-foreground">Diagnóstico Funcional baseado na CIF/OMS — 5 Vulnerabilidades</p>
                </div>
              </div>
              <div className="text-right text-xs text-muted-foreground print:text-black">
                <p className="font-semibold text-sm text-foreground">Nº {exam.patientData.examNumber}</p>
                <p>{new Date(exam.examDate).toLocaleDateString('pt-BR')}</p>
              </div>
            </div>

            {/* ── TIPO DE EXAME ── */}
            <div className="px-6 py-2 border-b border-border print:border-black bg-primary/5 print:bg-transparent">
              <div className="flex justify-between items-center text-sm">
                <span className="font-medium text-foreground">
                  Tipo: <span className="font-bold">{EXAM_TYPE_LABELS[exam.patientData.examType as ExamType] || exam.patientData.examType}</span>
                </span>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Documento verificável
                </span>
              </div>
            </div>

            {/* ── DADOS DO EXAMINADO ── */}
            <div className="px-6 py-4 border-b border-border print:border-black">
              <h2 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">1. Identificação do Examinado</h2>
              <div className="grid grid-cols-4 gap-x-6 gap-y-2 text-sm">
                <div className="col-span-2">
                  <span className="text-muted-foreground text-xs">Nome Completo</span>
                  <p className="font-semibold border-b border-dotted border-muted-foreground/30 pb-0.5">{exam.patientData.name}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">CPF</span>
                  <p className="font-semibold font-mono border-b border-dotted border-muted-foreground/30 pb-0.5">{exam.patientData.cpf}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Sexo</span>
                  <p className="font-semibold border-b border-dotted border-muted-foreground/30 pb-0.5">{exam.patientData.gender === 'M' ? 'Masculino' : 'Feminino'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Idade</span>
                  <p className="font-semibold border-b border-dotted border-muted-foreground/30 pb-0.5">{exam.patientData.age} anos</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Estatura</span>
                  <p className="font-semibold border-b border-dotted border-muted-foreground/30 pb-0.5">{formatHeightMeters(exam.patientData.height)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Peso</span>
                  <p className="font-semibold border-b border-dotted border-muted-foreground/30 pb-0.5">{exam.patientData.weight} kg</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">IMC</span>
                  <p className="font-semibold border-b border-dotted border-muted-foreground/30 pb-0.5">{bmi} — {getBMIClassification(bmi)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Setor</span>
                  <p className="font-semibold border-b border-dotted border-muted-foreground/30 pb-0.5">{exam.patientData.sector || '—'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Cargo</span>
                  <p className="font-semibold border-b border-dotted border-muted-foreground/30 pb-0.5">{exam.patientData.position || '—'}</p>
                </div>
              </div>
            </div>

            {/* ── RESULTADOS DA AVALIAÇÃO - 5 DIAGNÓSTICOS ── */}
            <div className="px-6 py-4 border-b border-border print:border-black">
              <h2 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">2. Resultados da Avaliação — 5 Vulnerabilidades</h2>
              
              <div className="grid grid-cols-2 gap-4 mb-4">
                {/* Força */}
                <DiagBlock title="Força Muscular — Dinamometria" diag={strength}>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-xs text-muted-foreground">Mão Direita (kgf)</span>
                      <p className="font-mono font-semibold">
                        {exam.patientData.gripStrengthRight1} / {exam.patientData.gripStrengthRight2} / {exam.patientData.gripStrengthRight3}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Mão Esquerda (kgf)</span>
                      <p className="font-mono font-semibold">
                        {exam.patientData.gripStrengthLeft1} / {exam.patientData.gripStrengthLeft2} / {exam.patientData.gripStrengthLeft3}
                      </p>
                    </div>
                  </div>
                </DiagBlock>

                {/* Obesidade */}
                <DiagBlock title="Obesidade — % de Gordura Corporal" diag={obesity}>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-xs text-muted-foreground">% Gordura</span>
                      <p className="font-mono font-semibold">{obesity?.foundValue?.toFixed(1)}%</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Ideal</span>
                      <p className="font-mono font-semibold">{obesity?.idealValue}%</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Máximo</span>
                      <p className="font-mono font-semibold">{obesity?.maxValue}%</p>
                    </div>
                  </div>
                </DiagBlock>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                {/* Risco Cardiometabólico */}
                <DiagBlock title="Risco Cardiometabólico — WHtR" diag={cardiac}>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-xs text-muted-foreground">Índice Encontrado</span>
                      <p className="font-mono font-semibold">{cardiac?.foundValue}%</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Cintura</span>
                      <p className="font-mono font-semibold">{exam.patientData.waistCirc} cm</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Cintura Ideal</span>
                      <p className="font-mono font-semibold">{cardiac?.targetValue} cm</p>
                    </div>
                  </div>
                </DiagBlock>

                {/* Muscularidade */}
                <DiagBlock title="Muscularidade — Massa Muscular" diag={muscle}>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-xs text-muted-foreground">MM Encontrada</span>
                      <p className="font-mono font-semibold">{muscle?.foundValue} kg</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">MM Ideal</span>
                      <p className="font-mono font-semibold">{muscle?.idealValue} kg</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">MM Mínima</span>
                      <p className="font-mono font-semibold">{muscle?.minValue} kg</p>
                    </div>
                  </div>
                </DiagBlock>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {/* Mobilidade */}
                <DiagBlock title="Mobilidade Articular — Flexibilidade" diag={mobility}>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-xs text-muted-foreground">Joelho-Maléolo (cm)</span>
                      <p className="font-mono font-semibold">{exam.patientData.kneeMalleolus}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">MOB AP / Déficit (cm)</span>
                      <p className="font-mono font-semibold">{exam.patientData.sitAndReach}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Ideal</span>
                      <p className="font-mono font-semibold">0 cm</p>
                    </div>
                  </div>
                </DiagBlock>
              </div>
            </div>

            {/* ── CONCLUSÃO / DIAGNÓSTICO ── */}
            <div className="px-6 py-4 border-b border-border print:border-black">
              <h2 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">{sectionNum++}. Conclusão do Diagnóstico Funcional</h2>
              
              {/* Score bars for each diagnostic */}
              <div className="space-y-2 mb-4">
                {exam.healthIndex.diagnostics.map(d => (
                  <div key={d.id} className="flex items-center gap-3 text-sm">
                    <span className="w-28 text-xs text-muted-foreground truncate">{d.name.split('—')[0].trim()}</span>
                    <div className="flex-1 bg-muted rounded-full h-3 overflow-hidden">
                      <div 
                        className="h-full bg-primary rounded-full transition-all" 
                        style={{ width: `${Math.max(2, d.deficiencyPercent)}%` }}
                      />
                    </div>
                    <span className="font-mono font-bold text-xs w-14 text-right">{d.deficiencyPercent.toFixed(1)}%</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-6 text-center">
                <div className="border border-border print:border-black rounded-md print:rounded-none p-4">
                  <p className="text-xs text-muted-foreground mb-1">Índice de Saúde Física (ISF)</p>
                  <p className="text-3xl font-black font-mono text-primary print:text-black">
                    {exam.healthIndex.physicalHealthIndex}%
                  </p>
                </div>
                <div className="border border-border print:border-black rounded-md print:rounded-none p-4">
                  <p className="text-xs text-muted-foreground mb-1">Índice de Deficiência Física (IDF)</p>
                  <p className="text-3xl font-black font-mono text-destructive print:text-black">
                    {exam.healthIndex.physicalDeficiencyScore}%
                  </p>
                </div>
                <div className="border border-border print:border-black rounded-md print:rounded-none p-4">
                  <p className="text-xs text-muted-foreground mb-1">Qualificação Geral</p>
                  <p className="text-sm font-bold mt-2 text-foreground">
                    {overallQualification}
                  </p>
                </div>
              </div>
            </div>

            {/* ── MONITORAMENTO CARDIOVASCULAR (conditional) ── */}
            {exam.healthIndex.hrAnalysis && (
              <div className="px-6 py-4 border-b border-border print:border-black">
                <h2 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">{sectionNum++}. Monitoramento Cardiovascular — Dinamometria</h2>
                <div className="border border-border print:border-black rounded-md print:rounded-none overflow-hidden">
                  <div className="bg-muted/40 print:bg-transparent px-4 py-2 border-b border-border print:border-black">
                    <h3 className="text-sm font-bold text-foreground">Análise de Frequência Cardíaca</h3>
                    <p className="text-[10px] text-muted-foreground">Ref.: Tousignant-Laflamme (2005), Mankoff &amp; Imbert (Durão, 2012), Douglas (2006)</p>
                  </div>
                  <div className="px-4 py-3 space-y-3 text-sm">
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <span className="text-xs text-muted-foreground">FC Repouso</span>
                        <p className="font-mono font-semibold">{exam.patientData.restingHR || '—'} bpm</p>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground">FC Teste</span>
                        <p className="font-mono font-semibold">{exam.patientData.activityHR || '—'} bpm</p>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground">Variação</span>
                        <p className="font-mono font-semibold">{exam.healthIndex.hrAnalysis!.hrVariationPercent > 0 ? '+' : ''}{exam.healthIndex.hrAnalysis!.hrVariationPercent}%</p>
                      </div>
                    </div>
                    <div className="border-t border-border print:border-black pt-2">
                      <div className="flex justify-between items-start">
                        <span className="text-muted-foreground text-xs">Classificação:</span>
                        <span className="font-bold text-xs text-right max-w-[70%]">
                          {exam.healthIndex.hrAnalysis.classificationLabel}
                        </span>
                      </div>
                    </div>
                    {exam.healthIndex.hrAnalysis.criteriaDetails.length > 0 && (
                      <div className="text-xs space-y-1">
                        <span className="text-muted-foreground">Critérios ({exam.healthIndex.hrAnalysis.criteriaCount}):</span>
                        <ul className="list-disc list-inside text-muted-foreground">
                          {exam.healthIndex.hrAnalysis.criteriaDetails.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="bg-muted/30 print:bg-transparent rounded p-2 text-xs">
                      <strong>Conduta:</strong> {exam.healthIndex.hrAnalysis.recommendation}
                    </div>
                    <p className="text-[9px] text-muted-foreground italic">
                      Este sistema não emite diagnóstico clínico, apenas indica correlação fisiológica sugestiva ou não de dor relacionada à atividade laboral.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ── PARECER / ENCAMINHAMENTOS ── */}
            {(exam.healthIndex.referrals.length > 0 || exam.healthIndex.recommendations.length > 0) && (
              <div className="px-6 py-4 border-b border-border print:border-black">
                <h2 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">{sectionNum++}. Parecer e Condutas Terapêuticas</h2>
                <p className="text-xs text-muted-foreground mb-3">
                  Em função das deficiências físico-funcionais qualificadas pela CIF/OMS, convém que sejam providenciados encaminhamentos para:
                </p>
                {exam.healthIndex.referrals.length > 0 && (
                  <div className="mb-3 space-y-1">
                    {exam.healthIndex.referrals.map((ref, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        <span className="text-primary font-bold">✕</span>
                        <span className="font-medium">{ref}</span>
                      </div>
                    ))}
                  </div>
                )}
                {exam.healthIndex.recommendations.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs text-muted-foreground mb-2">Em relação a empreender condutas terapêuticas, convém:</p>
                    <ul className="space-y-1 text-sm">
                      {exam.healthIndex.recommendations.map((rec, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-primary mt-0.5">•</span>
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* ── OBSERVAÇÕES ── */}
            <div className="px-6 py-4 border-b border-border print:border-black">
              <h2 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">{sectionNum++}. Observações do Examinador</h2>
              <div className="min-h-[60px] border border-dashed border-border print:border-black rounded-md print:rounded-none p-3 text-sm text-foreground whitespace-pre-wrap">
                {exam.patientData.observations || 'Sem observações.'}
              </div>
            </div>

            {/* ── REFERÊNCIA CIF ── */}
            <div className="px-6 py-3 border-b border-border print:border-black bg-muted/20 print:bg-transparent">
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                <strong>Referência metodológica:</strong> Classificação de deficiências conforme CIF — Classificação Internacional de Funcionalidade, 
                Incapacidade e Saúde (OMS, 2001). Escala de gravidade: Nenhuma (0-4%), Leve (5-24%), Moderada (25-49%), Grave (50-95%), Completa (96-100%).
                O Índice de Saúde Física (ISF) é um indicador composto de 5 vulnerabilidades (Força, Obesidade, Risco Cardiometabólico, Muscularidade, Mobilidade).
                O Índice de Deficiência Física (IDF) = 100% - ISF.
              </p>
            </div>

            {/* ── ASSINATURAS ── */}
            <div className="px-6 py-6 border-b border-border print:border-black">
              <div className="grid grid-cols-2 gap-12">
                <div className="text-center">
                  <div className="border-b border-foreground/40 mb-2 h-12" />
                  <p className="text-sm font-semibold text-foreground">{exam.patientData.examiner || '______________________'}</p>
                  <p className="text-xs text-muted-foreground">Examinador — {exam.patientData.councilNumber || 'Conselho: ___________'}</p>
                </div>
                <div className="text-center">
                  <div className="border-b border-foreground/40 mb-2 h-12" />
                  <p className="text-sm font-semibold text-foreground">{exam.patientData.name}</p>
                  <p className="text-xs text-muted-foreground">Examinado — CPF: {exam.patientData.cpf}</p>
                </div>
              </div>
            </div>

            {/* ── RODAPÉ DE SEGURANÇA ── */}
            <div className="px-6 py-3 bg-muted/30 print:bg-transparent">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5" />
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
