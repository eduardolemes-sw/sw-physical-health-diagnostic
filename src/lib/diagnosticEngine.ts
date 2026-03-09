// Diagnostic Engine - Rule-based decision system
// CIF/OMS Classification thresholds
import { analyzeHeartRate, HRAnalysisResult } from '@/lib/heartRateAnalysis';

export type ExamType = 'admissional' | 'periodico' | 'mudanca_funcao' | 'demissional' | 'consulta_clinica';

export const EXAM_TYPE_LABELS: Record<ExamType, string> = {
  admissional: 'Admissional',
  periodico: 'Periódico',
  mudanca_funcao: 'Mudança de Função',
  demissional: 'Demissional',
  consulta_clinica: 'Consulta Clínica',
};

export interface PatientData {
  name: string;
  cpf: string;
  sector: string;
  position: string;
  examNumber: string;
  examDate: string;
  examType: ExamType;
  examiner: string;
  councilNumber: string;
  
  // Biometric data
  gender: 'M' | 'F';
  age: number;
  height: number; // metros (ex: 1.65)
  weight: number; // kg (MCT - Massa Corporal Total)
  ethnicity: number; // 0 = Caucasiano, 1 = Asiático (-1.2), 2 = Negro (+1.4)
  
  // Measurements
  cervicalCirc: number; // Cervical circumference (cm)
  abdominalCirc: number; // Abdominal circumference (cm)
  waistCirc: number; // Waist circumference (cm)
  hipCirc: number; // Hip circumference (cm)
  wristCirc: number; // Wrist circumference (cm)
  
  // Functional tests - 3 measurements each side
  gripStrengthRight1: number; // kgf - Dinamometria D - 1ª medição
  gripStrengthRight2: number; // kgf - Dinamometria D - 2ª medição
  gripStrengthRight3: number; // kgf - Dinamometria D - 3ª medição
  gripStrengthLeft1: number; // kgf - Dinamometria E - 1ª medição
  gripStrengthLeft2: number; // kgf - Dinamometria E - 2ª medição
  gripStrengthLeft3: number; // kgf - Dinamometria E - 3ª medição
  kneeMalleolus: number; // cm - Distância Joelho-Maléolo (J/M) - referência máxima
  sitAndReach: number; // cm - MOB AP - Déficit encontrado no teste sentar e alcançar
  observations?: string; // Observações do examinador
  
  // Heart Rate Monitoring (optional)
  restingHR?: number;
  activityHR?: number;
  painReport?: boolean;
  painCorrelation?: boolean;
  sustainedElevation?: boolean;
}

export interface DiagnosticResult {
  id: string;
  name: string;
  nameEn: string;
  method: string;
  reference: string;
  
  // Values
  idealValue: number;
  minValue?: number;
  maxValue?: number;
  foundValue: number;
  unit: string;
  
  // Deficiency classification
  deficiencyPercent: number;
  qualification: 'NENHUMA' | 'LEVE' | 'MODERADA' | 'GRAVE' | 'COMPLETA';
  qualificationEn: 'NONE' | 'MILD' | 'MODERATE' | 'SEVERE' | 'COMPLETE';
  cifCode: string;
  cifLevel: 0 | 1 | 2 | 3 | 4;
  
  // Recommendations
  needsReferral: boolean;
  referralType?: string[];
  targetValue?: number;
  improvement?: number;
  interpretation?: string;
}

export interface HealthIndex {
  physicalDeficiencyScore: number;
  physicalHealthIndex: number;
  diagnostics: DiagnosticResult[];
  recommendations: string[];
  referrals: string[];
  hrAnalysis?: import('@/lib/heartRateAnalysis').HRAnalysisResult;
}

// CIF Classification thresholds
function classifyDeficiency(percent: number): { 
  qualification: DiagnosticResult['qualification'];
  qualificationEn: DiagnosticResult['qualificationEn'];
  level: 0 | 1 | 2 | 3 | 4;
} {
  if (percent <= 4) {
    return { qualification: 'NENHUMA', qualificationEn: 'NONE', level: 0 };
  } else if (percent <= 24) {
    return { qualification: 'LEVE', qualificationEn: 'MILD', level: 1 };
  } else if (percent <= 49) {
    return { qualification: 'MODERADA', qualificationEn: 'MODERATE', level: 2 };
  } else if (percent <= 95) {
    return { qualification: 'GRAVE', qualificationEn: 'SEVERE', level: 3 };
  } else {
    return { qualification: 'COMPLETA', qualificationEn: 'COMPLETE', level: 4 };
  }
}

// Reference tables based on ASHT protocol and CAMRY dynamometer - by gender and age
function getGripStrengthReference(gender: 'M' | 'F', age: number): { min: number; ideal: number } {
  // CAMRY Dynamometer reference table by age and gender
  const referenceTable = {
    M: [
      { minAge: 18, maxAge: 19, min: 35.7, ideal: 55.5 },
      { minAge: 20, maxAge: 24, min: 36.8, ideal: 56.6 },
      { minAge: 25, maxAge: 29, min: 37.7, ideal: 57.5 },
      { minAge: 30, maxAge: 34, min: 36.0, ideal: 55.8 },
      { minAge: 35, maxAge: 39, min: 35.8, ideal: 55.6 },
      { minAge: 40, maxAge: 44, min: 35.5, ideal: 55.3 },
      { minAge: 45, maxAge: 49, min: 34.7, ideal: 54.5 },
      { minAge: 50, maxAge: 54, min: 32.9, ideal: 50.7 },
      { minAge: 55, maxAge: 59, min: 30.7, ideal: 48.5 },
      { minAge: 60, maxAge: 64, min: 30.2, ideal: 48.0 },
      { minAge: 65, maxAge: 69, min: 28.2, ideal: 44.0 },
    ],
    F: [
      { minAge: 18, maxAge: 19, min: 19.2, ideal: 31.0 },
      { minAge: 20, maxAge: 24, min: 21.5, ideal: 35.3 },
      { minAge: 25, maxAge: 29, min: 25.6, ideal: 41.4 },
      { minAge: 30, maxAge: 34, min: 21.5, ideal: 35.3 },
      { minAge: 35, maxAge: 39, min: 20.3, ideal: 34.1 },
      { minAge: 40, maxAge: 44, min: 18.9, ideal: 32.7 },
      { minAge: 45, maxAge: 49, min: 18.6, ideal: 32.4 },
      { minAge: 50, maxAge: 54, min: 18.1, ideal: 31.9 },
      { minAge: 55, maxAge: 59, min: 17.7, ideal: 31.5 },
      { minAge: 60, maxAge: 64, min: 17.2, ideal: 31.0 },
      { minAge: 65, maxAge: 69, min: 15.4, ideal: 27.2 },
    ],
  };

  const table = referenceTable[gender];
  const ageRange = table.find(r => age >= r.minAge && age <= r.maxAge);
  
  // If age is below 18, use 18-19 range; if above 69, use 65-69 range
  if (!ageRange) {
    if (age < 18) {
      return { min: table[0].min, ideal: table[0].ideal };
    }
    return { min: table[table.length - 1].min, ideal: table[table.length - 1].ideal };
  }
  
  return { min: ageRange.min, ideal: ageRange.ideal };
}

// 1. GRIP STRENGTH DIAGNOSTIC
function calculateGripStrength(data: PatientData): DiagnosticResult {
  const reference = getGripStrengthReference(data.gender, data.age);
  
  // Get maximum value from each side (3 measurements each)
  const maxRight = Math.max(data.gripStrengthRight1, data.gripStrengthRight2, data.gripStrengthRight3);
  const maxLeft = Math.max(data.gripStrengthLeft1, data.gripStrengthLeft2, data.gripStrengthLeft3);
  
  // Calculate average of maximum values from both sides
  const foundValue = (maxRight + maxLeft) / 2;
  
  // Calculate deficiency percentage
  // If below minimum = 100% deficiency (COMPLETA)
  // Formula: ((ideal - found) / (ideal - min)) * 100, capped at 100%
  let deficiencyPercent: number;
  if (foundValue >= reference.ideal) {
    deficiencyPercent = 0;
  } else if (foundValue <= reference.min) {
    // Below minimum = 100% deficiency
    deficiencyPercent = 100;
  } else {
    // Between min and ideal - proportional
    deficiencyPercent = ((reference.ideal - foundValue) / (reference.ideal - reference.min)) * 100;
  }
  
  deficiencyPercent = Math.min(100, Math.max(0, deficiencyPercent));
  const classification = classifyDeficiency(deficiencyPercent);
  
  return {
    id: 'strength',
    name: 'Força de Preensão Manual',
    nameEn: 'Hand Grip Strength',
    method: 'Dinamometria pelo Protocolo da ASHT - American Society of Hand Therapists (1992)',
    reference: 'Tabela do Dinamômetro CAMRY',
    idealValue: reference.ideal,
    minValue: reference.min,
    foundValue: foundValue,
    unit: 'kgf',
    deficiencyPercent: Math.round(deficiencyPercent * 10) / 10,
    qualification: classification.qualification,
    qualificationEn: classification.qualificationEn,
    cifCode: 'b7300',
    cifLevel: classification.level,
    needsReferral: classification.level >= 2,
    referralType: classification.level >= 2 ? ['FISIOTERAPIA/EDUCAÇÃO FÍSICA'] : undefined,
    targetValue: reference.ideal,
    improvement: Math.max(0, reference.ideal - foundValue),
  };
}

// 2. MOBILITY DIAGNOSTIC
// Uses knee-malleolus distance (J/M) as reference for maximum deficit
// MOB AP is the actual deficit found
// Formula: (MOB_AP / J_M) * 100 = deficiency %
function calculateMobility(data: PatientData): DiagnosticResult {
  // kneeMalleolus = J/M = maximum reference (e.g., 38 cm)
  // sitAndReach = MOB AP = actual deficit found (e.g., 15 cm)
  const maxDeficit = data.kneeMalleolus; // J/M - distance knee to malleolus
  const deficit = data.sitAndReach; // MOB AP - actual deficit
  
  // Calculate deficiency: (deficit / maxDeficit) * 100
  let deficiencyPercent: number;
  if (deficit <= 0) {
    deficiencyPercent = 0; // No deficit = 0% deficiency
  } else if (deficit >= maxDeficit) {
    deficiencyPercent = 100; // Full deficit = 100% deficiency
  } else {
    deficiencyPercent = (deficit / maxDeficit) * 100;
  }
  
  deficiencyPercent = Math.min(100, Math.max(0, deficiencyPercent));
  const classification = classifyDeficiency(deficiencyPercent);
  
  return {
    id: 'mobility',
    name: 'Mobilidade Articular Geral',
    nameEn: 'General Joint Mobility',
    method: 'Sentar e Alcançar',
    reference: 'Yamamoto, K. et al. (2009)',
    idealValue: 0,
    maxValue: maxDeficit,
    foundValue: deficit,
    unit: 'cm',
    deficiencyPercent: Math.round(deficiencyPercent * 10) / 10,
    qualification: classification.qualification,
    qualificationEn: classification.qualificationEn,
    cifCode: 'b7101',
    cifLevel: classification.level,
    needsReferral: classification.level >= 2,
    referralType: classification.level >= 2 ? ['FISIOTERAPIA/EDUCAÇÃO FÍSICA'] : undefined,
    targetValue: 0,
    improvement: deficit,
    interpretation: `Déficit de flexibilidade: ${deficit} cm (ref. J/M: ${maxDeficit} cm)`,
  };
}

// Main diagnostic function
export function runDiagnostics(data: PatientData): HealthIndex {
  const diagnostics: DiagnosticResult[] = [
    calculateGripStrength(data),
    calculateMobility(data),
  ];
  
  // Calculate overall deficiency score (average of the two diagnostics)
  const physicalDeficiencyScore = diagnostics.reduce((sum, d) => sum + d.deficiencyPercent, 0) / diagnostics.length;
  
  const physicalHealthIndex = 100 - physicalDeficiencyScore;
  
  // Generate referrals and recommendations
  const referrals = new Set<string>();
  const recommendations: string[] = [];
  
  diagnostics.forEach(d => {
    if (d.needsReferral && d.referralType) {
      d.referralType.forEach(r => referrals.add(r));
    }
    
    if (d.cifLevel >= 2) {
      if (d.id === 'strength' && d.improvement) {
        recommendations.push(`Aumentar força de preensão manual para ${d.targetValue} kgf (+${d.improvement.toFixed(1)} kgf)`);
      } else if (d.id === 'mobility' && d.improvement) {
        recommendations.push(`Melhorar flexibilidade em ${d.improvement.toFixed(1)} cm`);
      }
    }
  });
  
  // Heart rate analysis (optional)
  let hrAnalysis: HRAnalysisResult | undefined;
  if (data.restingHR && data.activityHR) {
    hrAnalysis = analyzeHeartRate({
      restingHR: data.restingHR,
      activityHR: data.activityHR,
      painReport: data.painReport || false,
      painCorrelation: data.painCorrelation || false,
      sustainedElevation: data.sustainedElevation || false,
    });
    
    if (hrAnalysis.classification === 'dor_relacionada') {
      referrals.add('AVALIAÇÃO CLÍNICA / ERGONÔMICA');
      recommendations.push('Investigar causa-raiz da resposta autonômica sugestiva de dor durante dinamometria');
    }
  }
  
  return {
    physicalDeficiencyScore: Math.round(physicalDeficiencyScore * 10) / 10,
    physicalHealthIndex: Math.round(physicalHealthIndex * 10) / 10,
    diagnostics,
    recommendations,
    referrals: Array.from(referrals),
    hrAnalysis,
  };
}

// Validate patient data
export function validatePatientData(data: Partial<PatientData>): string[] {
  const errors: string[] = [];
  
  if (!data.name?.trim()) errors.push('Nome do examinado é obrigatório');
  if (!data.examType) errors.push('Tipo de exame é obrigatório');
  if (!data.cpf?.trim()) errors.push('CPF é obrigatório');
  if (!data.gender) errors.push('Sexo é obrigatório');
  if (!data.height || data.height < 1.00 || data.height > 2.50) errors.push('Estatura deve estar entre 1.00 e 2.50 metros');
  if (!data.weight || data.weight < 30 || data.weight > 300) errors.push('Peso deve estar entre 30 e 300 kg');
  
  // Validate 3 measurements for each side
  if (data.gripStrengthRight1 === undefined || data.gripStrengthRight1 < 0) errors.push('1ª medição da dinamometria direita deve ser positiva');
  if (data.gripStrengthRight2 === undefined || data.gripStrengthRight2 < 0) errors.push('2ª medição da dinamometria direita deve ser positiva');
  if (data.gripStrengthRight3 === undefined || data.gripStrengthRight3 < 0) errors.push('3ª medição da dinamometria direita deve ser positiva');
  if (data.gripStrengthLeft1 === undefined || data.gripStrengthLeft1 < 0) errors.push('1ª medição da dinamometria esquerda deve ser positiva');
  if (data.gripStrengthLeft2 === undefined || data.gripStrengthLeft2 < 0) errors.push('2ª medição da dinamometria esquerda deve ser positiva');
  if (data.gripStrengthLeft3 === undefined || data.gripStrengthLeft3 < 0) errors.push('3ª medição da dinamometria esquerda deve ser positiva');
  
  if (!data.kneeMalleolus || data.kneeMalleolus <= 0) errors.push('Distância joelho-maléolo (J/M) é obrigatória');
  if (data.sitAndReach === undefined || data.sitAndReach < 0) errors.push('Déficit do teste sentar e alcançar deve ser zero ou positivo');
  
  return errors;
}
