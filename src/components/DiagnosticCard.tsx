import { DiagnosticResult } from '@/lib/diagnosticEngine';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Dumbbell, Scale, Heart, Users, Move, Activity } from 'lucide-react';

interface DiagnosticCardProps {
  diagnostic: DiagnosticResult;
  index: number;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  strength: Dumbbell,
  obesity: Scale,
  cardiac: Heart,
  muscle: Users,
  mobility: Move,
};

const colorMap: Record<string, string> = {
  strength: 'bg-chart-strength',
  obesity: 'bg-chart-obesity',
  cardiac: 'bg-chart-cardiac',
  muscle: 'bg-chart-muscle',
  mobility: 'bg-chart-mobility',
};

function getSeverityVariant(qualification: DiagnosticResult['qualification']): 'none' | 'mild' | 'moderate' | 'severe' | 'complete' {
  switch (qualification) {
    case 'NENHUMA': return 'none';
    case 'LEVE': return 'mild';
    case 'MODERADA': return 'moderate';
    case 'GRAVE': return 'severe';
    case 'COMPLETA': return 'complete';
    default: return 'none';
  }
}

export function DiagnosticCard({ diagnostic, index }: DiagnosticCardProps) {
  const Icon = iconMap[diagnostic.id] || Activity;
  const colorClass = colorMap[diagnostic.id] || 'bg-primary';
  const severityVariant = getSeverityVariant(diagnostic.qualification);
  
  // Inverse progress for visual representation (lower deficiency = more filled)
  const healthProgress = 100 - diagnostic.deficiencyPercent;
  
  return (
    <Card 
      className="overflow-hidden animate-scale-in hover:shadow-lg transition-shadow duration-300"
      style={{ animationDelay: `${index * 100}ms` }}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${colorClass} text-white shadow-md`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold leading-tight">
                {diagnostic.name}
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                CIF: {diagnostic.cifCode}.{diagnostic.cifLevel}
              </p>
            </div>
          </div>
          <Badge variant={severityVariant} className="shrink-0">
            {diagnostic.qualification}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Values */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-muted-foreground text-xs mb-1">Valor Encontrado</p>
            <p className="font-semibold text-lg font-mono">
              {diagnostic.foundValue} <span className="text-sm font-normal text-muted-foreground">{diagnostic.unit}</span>
            </p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-muted-foreground text-xs mb-1">Valor Ideal</p>
            <p className="font-semibold text-lg font-mono">
              {diagnostic.idealValue} <span className="text-sm font-normal text-muted-foreground">{diagnostic.unit}</span>
            </p>
          </div>
        </div>
        
        {/* Deficiency Progress */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground">Índice de Saúde</span>
            <span className="font-semibold">{healthProgress.toFixed(1)}%</span>
          </div>
          <Progress 
            value={healthProgress} 
            className="h-2.5"
          />
          <p className="text-xs text-muted-foreground">
            Deficiência: {diagnostic.deficiencyPercent}%
          </p>
        </div>
        
        {/* Interpretation */}
        {diagnostic.interpretation && (
          <div className="bg-secondary/50 rounded-lg p-3 text-sm">
            <p className="text-muted-foreground">{diagnostic.interpretation}</p>
          </div>
        )}
        
        {/* Improvement needed */}
        {diagnostic.needsReferral && diagnostic.improvement && diagnostic.improvement > 0 && (
          <div className="border-t pt-3">
            <p className="text-xs text-muted-foreground mb-1">Meta terapêutica:</p>
            <p className="text-sm font-medium text-primary">
              {diagnostic.id === 'strength' && `Aumentar +${diagnostic.improvement.toFixed(1)} kgf`}
              {diagnostic.id === 'obesity' && `Reduzir -${diagnostic.improvement.toFixed(1)}%`}
              {diagnostic.id === 'cardiac' && `Diminuir -${diagnostic.improvement.toFixed(1)} cm`}
              {diagnostic.id === 'muscle' && `Ganhar +${diagnostic.improvement.toFixed(1)} kg`}
              {diagnostic.id === 'mobility' && `Melhorar +${diagnostic.improvement.toFixed(1)} cm`}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
