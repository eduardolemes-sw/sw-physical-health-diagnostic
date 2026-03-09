// Heart Rate Analysis Module
// Based on: Tousignant-Laflamme (2005), Mankoff & Imbert (apud Durão, 2012), Douglas (2006)
// Detects simulation/dissimulation during dynamometry via cardiovascular response analysis

export type HRClassification = 
  | 'dor_relacionada' 
  | 'esforco_esperado' 
  | 'inconclusivo';

export const HR_CLASSIFICATION_LABELS: Record<HRClassification, string> = {
  dor_relacionada: 'Resposta fisiológica sugestiva de dor relacionada ao trabalho',
  esforco_esperado: 'Resposta fisiológica compatível com esforço físico esperado',
  inconclusivo: 'Resultado inconclusivo — recomenda-se análise ergonômica complementar',
};

export interface HeartRateData {
  restingHR: number;           // FC repouso (bpm) - baseline
  activityHR: number;          // FC durante teste (bpm)
  painReport: boolean;          // Relato subjetivo de dor
  painCorrelation: boolean;     // Correlação temporal FC ↔ dor
  sustainedElevation: boolean;  // Elevação sustentada da FC
}

export interface HRAnalysisResult {
  classification: HRClassification;
  classificationLabel: string;
  hrVariationPercent: number;    // % variação FC
  criteriaCount: number;         // Quantos critérios foram atendidos
  criteriaDetails: string[];     // Detalhes dos critérios atendidos
  interpretation: string;        // Interpretação textual
  recommendation: string;        // Recomendação
}

// Dynamometry is classified as moderate-intensity isometric activity
// Expected HR variation: 10-30% (Douglas, 2006)
const DYNAMOMETRY_EXPECTED_RANGE = { min: 10, max: 30 };

export function analyzeHeartRate(data: HeartRateData): HRAnalysisResult {
  const { restingHR, activityHR, painReport, painCorrelation, sustainedElevation } = data;

  // Calculate HR variation percentage
  const hrVariationPercent = restingHR > 0 
    ? ((activityHR - restingHR) / restingHR) * 100 
    : 0;

  const criteriaDetails: string[] = [];

  // Criterion 1: ≥20% HR increase without justification (dynamometry is moderate isometric)
  const disproportionateIncrease = hrVariationPercent >= 20;
  if (disproportionateIncrease) {
    criteriaDetails.push(
      `Aumento de ${hrVariationPercent.toFixed(1)}% da FC sem justificativa pela intensidade da tarefa isométrica (dinamometria)`
    );
  }

  // Criterion 2: Sustained HR elevation
  if (sustainedElevation) {
    criteriaDetails.push(
      'Elevação sustentada da FC durante atividade isométrica de curta duração'
    );
  }

  // Criterion 3: Disproportionate cardiovascular response
  const disproportionateResponse = hrVariationPercent > DYNAMOMETRY_EXPECTED_RANGE.max;
  if (disproportionateResponse) {
    criteriaDetails.push(
      `Resposta cardiovascular desproporcional à demanda física (variação ${hrVariationPercent.toFixed(1)}% vs. esperado ${DYNAMOMETRY_EXPECTED_RANGE.min}-${DYNAMOMETRY_EXPECTED_RANGE.max}%)`
    );
  }

  // Criterion 4: Temporal correlation between HR increase and pain report
  const painHRCorrelation = painReport && painCorrelation;
  if (painHRCorrelation) {
    criteriaDetails.push(
      'Correlação temporal entre aumento da FC e relato de dor/desconforto'
    );
  }

  const criteriaCount = criteriaDetails.length;

  let classification: HRClassification;
  let interpretation: string;
  let recommendation: string;

  // Check for unreliable baseline
  const unreliableBaseline = restingHR < 40 || restingHR > 120;

  if (unreliableBaseline) {
    classification = 'inconclusivo';
    interpretation = `FC de repouso fora dos parâmetros confiáveis (${restingHR} bpm). Não é possível estabelecer baseline confiável.`;
    recommendation = 'Repetir avaliação em condições controladas com monitoramento prolongado de FC basal. Recomenda-se análise ergonômica complementar.';
  } else if (criteriaCount >= 2) {
    classification = 'dor_relacionada';
    interpretation = `Identificados ${criteriaCount} critérios sugestivos de resposta autonômica associada a dor. A variação de FC (${hrVariationPercent.toFixed(1)}%) é incompatível com a demanda isométrica da dinamometria.`;
    recommendation = 'Encaminhamento para avaliação clínica detalhada e investigação de causa-raiz da dor. Considerar análise ergonômica do posto de trabalho.';
  } else if (criteriaCount === 0 && hrVariationPercent >= DYNAMOMETRY_EXPECTED_RANGE.min && hrVariationPercent <= DYNAMOMETRY_EXPECTED_RANGE.max) {
    classification = 'esforco_esperado';
    interpretation = `Variação de FC (${hrVariationPercent.toFixed(1)}%) compatível com a faixa esperada para atividade isométrica moderada (${DYNAMOMETRY_EXPECTED_RANGE.min}-${DYNAMOMETRY_EXPECTED_RANGE.max}%).`;
    recommendation = 'Sem indicação de resposta autonômica associada a dor. Manter monitoramento conforme protocolo.';
  } else {
    classification = 'inconclusivo';
    interpretation = `Variação de FC (${hrVariationPercent.toFixed(1)}%) com ${criteriaCount} critério(s) identificado(s). Dados insuficientes para classificação definitiva.`;
    recommendation = 'Recomenda-se análise ergonômica complementar e reavaliação com monitoramento contínuo de FC.';
  }

  return {
    classification,
    classificationLabel: HR_CLASSIFICATION_LABELS[classification],
    hrVariationPercent: Math.round(hrVariationPercent * 10) / 10,
    criteriaCount,
    criteriaDetails,
    interpretation,
    recommendation,
  };
}
