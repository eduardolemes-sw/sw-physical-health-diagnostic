import { HealthIndex } from '@/lib/diagnosticEngine';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Activity, TrendingUp, Stethoscope, CheckCircle2, AlertTriangle } from 'lucide-react';

interface HealthSummaryProps {
  healthIndex: HealthIndex;
  patientName: string;
}

function getHealthLevel(score: number): { 
  label: string; 
  color: string;
  description: string;
} {
  if (score >= 85) {
    return { 
      label: 'EXCELENTE', 
      color: 'bg-severity-none',
      description: 'Condições físicas dentro dos parâmetros ideais de saúde.'
    };
  }
  if (score >= 70) {
    return { 
      label: 'BOM', 
      color: 'bg-severity-mild',
      description: 'Condições físicas adequadas com pequenas oportunidades de melhoria.'
    };
  }
  if (score >= 50) {
    return { 
      label: 'MODERADO', 
      color: 'bg-severity-moderate',
      description: 'Alguns marcadores indicam necessidade de atenção preventiva.'
    };
  }
  if (score >= 30) {
    return { 
      label: 'ATENÇÃO', 
      color: 'bg-severity-severe',
      description: 'Deficiências significativas detectadas. Recomenda-se acompanhamento profissional.'
    };
  }
  return { 
    label: 'CRÍTICO', 
    color: 'bg-severity-complete',
    description: 'Múltiplas deficiências graves. Encaminhamento prioritário recomendado.'
  };
}

export function HealthSummary({ healthIndex, patientName }: HealthSummaryProps) {
  const healthLevel = getHealthLevel(healthIndex.physicalHealthIndex);
  
  // Calculate donut chart angles
  const healthAngle = (healthIndex.physicalHealthIndex / 100) * 360;
  
  return (
    <div className="space-y-6">
      {/* Main Score Card */}
      <Card className="overflow-hidden animate-slide-up">
        <div className="gradient-header text-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/80 text-sm">Avaliação de</p>
              <h2 className="text-2xl font-bold">{patientName}</h2>
            </div>
            <Activity className="h-10 w-10 text-white/80" />
          </div>
        </div>
        
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-center gap-8">
            {/* Score Circle */}
            <div className="relative">
              <svg width="180" height="180" viewBox="0 0 180 180" className="transform -rotate-90">
                {/* Background circle */}
                <circle
                  cx="90"
                  cy="90"
                  r="75"
                  fill="none"
                  stroke="hsl(var(--muted))"
                  strokeWidth="15"
                />
                {/* Progress circle */}
                <circle
                  cx="90"
                  cy="90"
                  r="75"
                  fill="none"
                  stroke="hsl(var(--primary))"
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeDasharray={`${(healthIndex.physicalHealthIndex / 100) * 471} 471`}
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-bold">{healthIndex.physicalHealthIndex.toFixed(1)}%</span>
                <span className="text-sm text-muted-foreground">Índice de Saúde</span>
              </div>
            </div>
            
            {/* Health Level */}
            <div className="flex-1 space-y-4 text-center md:text-left">
              <div>
                <Badge className={`${healthLevel.color} text-white text-sm px-3 py-1`}>
                  {healthLevel.label}
                </Badge>
              </div>
              <p className="text-muted-foreground">{healthLevel.description}</p>
              
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="bg-muted/50 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <TrendingUp className="h-4 w-4" />
                    <span className="text-xs">Deficiência Física</span>
                  </div>
                  <span className="text-2xl font-bold">{healthIndex.physicalDeficiencyScore.toFixed(1)}%</span>
                </div>
                <div className="bg-muted/50 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Stethoscope className="h-4 w-4" />
                    <span className="text-xs">Diagnósticos</span>
                  </div>
                  <span className="text-2xl font-bold">{healthIndex.diagnostics.length}</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Referrals and Recommendations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Referrals */}
        <Card className="animate-fade-in delay-200">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <AlertTriangle className="h-5 w-5 text-severity-moderate" />
              Encaminhamentos Sugeridos
            </CardTitle>
          </CardHeader>
          <CardContent>
            {healthIndex.referrals.length > 0 ? (
              <ul className="space-y-2">
                {healthIndex.referrals.map((referral, index) => (
                  <li key={index} className="flex items-center gap-2 text-sm">
                    <div className="h-2 w-2 rounded-full bg-primary" />
                    {referral}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-severity-none" />
                Nenhum encaminhamento necessário no momento.
              </p>
            )}
          </CardContent>
        </Card>
        
        {/* Recommendations */}
        <Card className="animate-fade-in delay-300">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              Condutas Terapêuticas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {healthIndex.recommendations.length > 0 ? (
              <ul className="space-y-2">
                {healthIndex.recommendations.map((rec, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <div className="h-2 w-2 rounded-full bg-accent mt-1.5 shrink-0" />
                    {rec}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">
                Manter as práticas atuais de saúde e bem-estar.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
