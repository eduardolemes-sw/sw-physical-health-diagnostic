import { useState } from 'react';
import { HealthIndex, PatientData } from '@/lib/diagnosticEngine';
import { StoredExam } from '@/lib/examDatabase';
import { HealthSummary } from './HealthSummary';
import { DiagnosticCard } from './DiagnosticCard';
import { HeartRateCard } from './HeartRateCard';
import { ExamReportDialog } from './ExamReportDialog';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Printer, FileText } from 'lucide-react';

interface DiagnosticResultsProps {
  healthIndex: HealthIndex;
  patientData: PatientData;
  storedExam?: StoredExam | null;
  onBack: () => void;
}

export function DiagnosticResults({ healthIndex, patientData, storedExam, onBack }: DiagnosticResultsProps) {
  const [showReport, setShowReport] = useState(false);

  return (
    <div className="space-y-8">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Button variant="ghost" onClick={onBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Nova Avaliação
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowReport(true)} className="gap-2">
            <Printer className="h-4 w-4" />
            Parecer / PDF
          </Button>
          <Button variant="outline" onClick={() => setShowReport(true)} className="gap-2">
            <FileText className="h-4 w-4" />
            Exportar Parecer
          </Button>
        </div>
      </div>
      
      {/* Summary Section */}
      <HealthSummary healthIndex={healthIndex} patientName={patientData.name} />
      
      {/* Diagnostic Details */}
      <div>
        <h3 className="text-xl font-semibold mb-4">Detalhamento dos Diagnósticos</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {healthIndex.diagnostics.map((diagnostic, index) => (
            <DiagnosticCard key={diagnostic.id} diagnostic={diagnostic} index={index} />
          ))}
        </div>
      </div>
      
      {/* Heart Rate Analysis */}
      {healthIndex.hrAnalysis && (
        <HeartRateCard analysis={healthIndex.hrAnalysis} patientData={patientData} />
      )}

      {/* CIF Reference Note */}
      <div className="text-sm text-muted-foreground bg-muted/30 rounded-lg p-4 mt-8">
        <p className="font-medium mb-2">Referência:</p>
        <p>
          Classificação de deficiências conforme CIF - Classificação Internacional de Funcionalidade, 
          Incapacidade e Saúde da OMS. O "bem-estar" é uma importante medida de longevidade de uma população, 
          representativo de saúde física, mental e social. Os marcadores de saúde física possuem maior 
          relação com a expectativa de vida humana.
        </p>
      </div>
      
      {/* Examiner Footer */}
      <div className="border-t pt-6 mt-8">
        <div className="flex flex-col sm:flex-row justify-between text-sm text-muted-foreground">
          <div>
            <p><strong>Examinador:</strong> {patientData.examiner || 'Não informado'}</p>
            <p><strong>Conselho:</strong> {patientData.councilNumber || 'Não informado'}</p>
          </div>
          <div className="mt-2 sm:mt-0 sm:text-right">
            <p><strong>Exame Nº:</strong> {patientData.examNumber || 'N/A'}</p>
            <p><strong>Data:</strong> {patientData.examDate ? new Date(patientData.examDate + 'T00:00:00').toLocaleDateString('pt-BR') : 'N/A'}</p>
          </div>
        </div>
      </div>

      {/* Formal Report Dialog */}
      {storedExam && (
        <ExamReportDialog
          exam={storedExam}
          open={showReport}
          onClose={() => setShowReport(false)}
        />
      )}
    </div>
  );
}
