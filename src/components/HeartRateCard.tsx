import { HRAnalysisResult } from '@/lib/heartRateAnalysis';
import { PatientData } from '@/lib/diagnosticEngine';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { HeartPulse, AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';

interface HeartRateCardProps {
  analysis: HRAnalysisResult;
  patientData: PatientData;
}

const classificationConfig: Record<string, { icon: React.ComponentType<{ className?: string }>; badgeClass: string; label: string }> = {
  dor_relacionada: { icon: AlertTriangle, label: 'Sugestivo de Dor', badgeClass: 'bg-destructive text-destructive-foreground' },
  esforco_esperado: { icon: CheckCircle2, label: 'Esforço Esperado', badgeClass: 'bg-severity-none text-white' },
  inconclusivo: { icon: HelpCircle, label: 'Inconclusivo', badgeClass: 'bg-severity-moderate text-white' },
};

export function HeartRateCard({ analysis, patientData }: HeartRateCardProps) {
  const config = classificationConfig[analysis.classification];
  const Icon = config.icon;

  return (
    <Card className="animate-fade-in border-2 border-destructive/20">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-destructive text-white shadow-md">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold leading-tight">
                Monitoramento Cardiovascular — Dinamometria
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Ref.: Tousignant-Laflamme (2005), Douglas (2006)
              </p>
            </div>
          </div>
          <Badge className={`${config.badgeClass} shrink-0`}>
            <Icon className="h-3 w-3 mr-1" />
            {config.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* HR Values */}
        <div className="grid grid-cols-3 gap-3 text-sm">
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-muted-foreground text-xs mb-1">FC Repouso</p>
            <p className="font-semibold text-lg font-mono">
              {patientData.restingHR} <span className="text-sm font-normal text-muted-foreground">bpm</span>
            </p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-muted-foreground text-xs mb-1">FC Teste</p>
            <p className="font-semibold text-lg font-mono">
              {patientData.activityHR} <span className="text-sm font-normal text-muted-foreground">bpm</span>
            </p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-muted-foreground text-xs mb-1">Variação</p>
            <p className="font-semibold text-lg font-mono">
              {analysis.hrVariationPercent > 0 ? '+' : ''}{analysis.hrVariationPercent}%
            </p>
          </div>
        </div>

        {/* Classification */}
        <div className="bg-secondary/50 rounded-lg p-3 text-sm">
          <p className="font-medium mb-1">Classificação:</p>
          <p className="text-muted-foreground">{analysis.classificationLabel}</p>
        </div>

        {/* Criteria Details */}
        {analysis.criteriaDetails.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Critérios identificados ({analysis.criteriaCount}):
            </p>
            <ul className="space-y-1">
              {analysis.criteriaDetails.map((detail, i) => (
                <li key={i} className="flex items-start gap-2 text-xs">
                  <div className="h-1.5 w-1.5 rounded-full bg-destructive mt-1.5 shrink-0" />
                  <span className="text-muted-foreground">{detail}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Interpretation */}
        <div className="border-t pt-3">
          <p className="text-xs text-muted-foreground mb-1">Interpretação:</p>
          <p className="text-sm">{analysis.interpretation}</p>
        </div>

        {/* Recommendation */}
        <div className="bg-primary/5 rounded-lg p-3">
          <p className="text-xs font-medium mb-1">Conduta sugerida:</p>
          <p className="text-sm text-muted-foreground">{analysis.recommendation}</p>
        </div>

        {/* Disclaimer */}
        <p className="text-[10px] text-muted-foreground italic">
          Este sistema não emite diagnóstico clínico, apenas indica correlação fisiológica sugestiva ou não de dor relacionada à atividade laboral.
        </p>
      </CardContent>
    </Card>
  );
}
