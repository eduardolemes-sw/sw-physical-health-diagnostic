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
  waistCirc: number; // Waist circumference (cm) - Cintura
  hipCirc: number; // Hip circumference (cm) - Quadril
  wristCirc: number; // Wrist circumference (cm) - Punho
  
  // Functional tests - 3 measurements each side
  gripStrengthRight1: number;
  gripStrengthRight2: number;
  gripStrengthRight3: number;
  gripStrengthLeft1: number;
  gripStrengthLeft2: number;
  gripStrengthLeft3: number;
  kneeMalleolus: number; // cm - Distância Joelho-Maléolo (J/M)
  sitAndReach: number; // cm - MOB AP
  observations?: string;
  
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
  
  idealValue: number;
  minValue?: number;
  maxValue?: number;
  foundValue: number;
  unit: string;
  
  deficiencyPercent: number;
  qualification: 'NENHUMA' | 'LEVE' | 'MODERADA' | 'GRAVE' | 'COMPLETA';
  qualificationEn: 'NONE' | 'MILD' | 'MODERATE' | 'SEVERE' | 'COMPLETE';
  cifCode: string;
  cifLevel: 0 | 1 | 2 | 3 | 4;
  
  needsReferral: boolean;
  referralType?: string[];
  targetValue?: number;
  improvement?: number;
  interpretation?: string;
}

export interface HealthIndex {
  physicalDeficiencyScore: number; // IDF - Índice de Deficiência Física
  physicalHealthIndex: number; // ISF - Índice de Saúde Física
  diagnostics: DiagnosticResult[];
  recommendations: string[];
  referrals: string[];
  hrAnalysis?: HRAnalysisResult;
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

// ============================================================
// 1. GRIP STRENGTH (FORÇA DE PREENSÃO MANUAL)
// ============================================================

function getGripStrengthReference(gender: 'M' | 'F', age: number): { min: number; ideal: number } {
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
  
  if (!ageRange) {
    if (age < 18) return { min: table[0].min, ideal: table[0].ideal };
    return { min: table[table.length - 1].min, ideal: table[table.length - 1].ideal };
  }
  
  return { min: ageRange.min, ideal: ageRange.ideal };
}

function calculateGripStrength(data: PatientData): DiagnosticResult {
  const reference = getGripStrengthReference(data.gender, data.age);
  
  const maxRight = Math.max(data.gripStrengthRight1, data.gripStrengthRight2, data.gripStrengthRight3);
  const maxLeft = Math.max(data.gripStrengthLeft1, data.gripStrengthLeft2, data.gripStrengthLeft3);
  const foundValue = (maxRight + maxLeft) / 2;
  
  let deficiencyPercent: number;
  if (foundValue >= reference.ideal) {
    deficiencyPercent = 0;
  } else if (foundValue <= reference.min) {
    deficiencyPercent = 100;
  } else {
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
    foundValue: Math.round(foundValue * 10) / 10,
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

// ============================================================
// 2. OBESITY (OBESIDADE) - Body Fat %
// Penroe, Nelson & Fischer (1983) / Dotson & Davis (1991)
// Reference: Pollock & Wilmore (1993)
// ============================================================

function getBodyFatReference(gender: 'M' | 'F', age: number): { ideal: number; max: number } {
  const tables = {
    F: [
      { minAge: 18, maxAge: 25, ideal: 23, max: 43 },
      { minAge: 26, maxAge: 35, ideal: 23, max: 43 },
      { minAge: 36, maxAge: 45, ideal: 24, max: 44 },
      { minAge: 46, maxAge: 55, ideal: 25, max: 45 },
      { minAge: 56, maxAge: 65, ideal: 26, max: 46 },
    ],
    M: [
      { minAge: 18, maxAge: 25, ideal: 14, max: 36 },
      { minAge: 26, maxAge: 35, ideal: 15, max: 37 },
      { minAge: 36, maxAge: 45, ideal: 17, max: 39 },
      { minAge: 46, maxAge: 55, ideal: 18, max: 40 },
      { minAge: 56, maxAge: 65, ideal: 20, max: 42 },
    ],
  };

  const table = tables[gender];
  const range = table.find(r => age >= r.minAge && age <= r.maxAge);
  if (!range) {
    if (age < 18) return { ideal: table[0].ideal, max: table[0].max };
    return { ideal: table[table.length - 1].ideal, max: table[table.length - 1].max };
  }
  return { ideal: range.ideal, max: range.max };
}

function calculateBodyFatPercent(data: PatientData): number {
  // Penroe / US Navy body fat formula using circumferences (measurements in inches)
  const heightIn = (data.height * 100) / 2.54;
  
  if (data.gender === 'F') {
    const waistIn = data.waistCirc / 2.54;
    const hipIn = data.hipCirc / 2.54;
    const neckIn = data.cervicalCirc / 2.54;
    return 163.205 * Math.log10(waistIn + hipIn - neckIn) - 97.684 * Math.log10(heightIn) - 78.387;
  } else {
    const abdomenIn = data.abdominalCirc / 2.54;
    const neckIn = data.cervicalCirc / 2.54;
    return 86.010 * Math.log10(abdomenIn - neckIn) - 70.041 * Math.log10(heightIn) + 36.76;
  }
}

function calculateObesity(data: PatientData): DiagnosticResult {
  const reference = getBodyFatReference(data.gender, data.age);
  const bodyFat = calculateBodyFatPercent(data);
  const foundValue = Math.round(bodyFat * 100) / 100;
  
  // Deficiency: if body fat > ideal, calculate how far into the unhealthy range
  let deficiencyPercent: number;
  if (foundValue <= reference.ideal) {
    deficiencyPercent = 0; // Within or below ideal = no deficiency
  } else if (foundValue >= reference.max) {
    deficiencyPercent = 100;
  } else {
    deficiencyPercent = ((foundValue - reference.ideal) / (reference.max - reference.ideal)) * 100;
  }
  
  deficiencyPercent = Math.min(100, Math.max(0, deficiencyPercent));
  const classification = classifyDeficiency(deficiencyPercent);
  
  // Interpretation based on age-specific BMI/fat tables
  let interpretation = '';
  if (foundValue <= reference.ideal) {
    interpretation = 'ÓTIMO';
  } else if (foundValue <= reference.ideal + (reference.max - reference.ideal) * 0.25) {
    interpretation = 'BOM';
  } else if (foundValue <= reference.ideal + (reference.max - reference.ideal) * 0.5) {
    interpretation = 'MODERADO';
  } else {
    interpretation = 'ALTO';
  }

  return {
    id: 'obesity',
    name: 'Obesidade — % de Gordura',
    nameEn: 'Obesity — Body Fat %',
    method: 'Protocolo de Perimetria de Dotson & Davis (1991) e Penroe, Nelson e Fischer (1983)',
    reference: 'Tabela de Pollock & Wilmore (1993)',
    idealValue: reference.ideal,
    maxValue: reference.max,
    foundValue,
    unit: '%',
    deficiencyPercent: Math.round(deficiencyPercent * 10) / 10,
    qualification: classification.qualification,
    qualificationEn: classification.qualificationEn,
    cifCode: 'b530',
    cifLevel: classification.level,
    needsReferral: classification.level >= 2,
    referralType: classification.level >= 2 ? ['NUTRIÇÃO'] : undefined,
    targetValue: reference.ideal,
    improvement: foundValue > reference.ideal ? Math.round((foundValue - reference.ideal) * 10) / 10 : 0,
    interpretation: `Composição corporal: ${interpretation} (${foundValue.toFixed(1)}%)`,
  };
}

// ============================================================
// 3. CARDIOMETABOLIC RISK (RISCO CARDIOMETABÓLICO)
// Waist-to-Height Ratio (WHtR) / Índice Vitruviano
// Ashwell, M (2010) e Lucas, RWC (2017)
// ============================================================

function calculateCardiometabolicRisk(data: PatientData): DiagnosticResult {
  const heightCm = data.height * 100;
  const foundWHtR = (data.waistCirc / heightCm) * 100; // WHtR as percentage
  
  // Ideal WHtR based on Vitruvian Index (Lucas, 2017)
  const idealWHtR = 40.96 - 0.005 * data.age;
  const maxWHtR = 50; // Ashwell threshold
  
  const idealWaist = (idealWHtR / 100) * heightCm;
  
  let deficiencyPercent: number;
  if (foundWHtR <= idealWHtR) {
    deficiencyPercent = 0;
  } else if (foundWHtR >= maxWHtR) {
    deficiencyPercent = 100;
  } else {
    deficiencyPercent = ((foundWHtR - idealWHtR) / (maxWHtR - idealWHtR)) * 100;
  }
  
  deficiencyPercent = Math.min(100, Math.max(0, deficiencyPercent));
  const classification = classifyDeficiency(deficiencyPercent);
  
  const waistDifference = data.waistCirc - idealWaist;
  
  return {
    id: 'cardiac',
    name: 'Risco Cardiometabólico',
    nameEn: 'Cardiometabolic Risk',
    method: 'Relação cintura-estatura / Índice Vitruviano',
    reference: 'Ashwell, M (2010) e Lucas, RWC (2017)',
    idealValue: Math.round(idealWHtR * 10) / 10,
    maxValue: maxWHtR,
    foundValue: Math.round(foundWHtR * 10) / 10,
    unit: '%',
    deficiencyPercent: Math.round(deficiencyPercent * 10) / 10,
    qualification: classification.qualification,
    qualificationEn: classification.qualificationEn,
    cifCode: 'b5408',
    cifLevel: classification.level,
    needsReferral: classification.level >= 2,
    referralType: classification.level >= 2 ? ['CARDIOLOGIA', 'ENDOCRINOLOGIA'] : undefined,
    targetValue: Math.round(idealWaist * 10) / 10,
    improvement: waistDifference > 0 ? Math.round(waistDifference * 10) / 10 : 0,
    interpretation: `Cintura ideal: ${idealWaist.toFixed(1)} cm | Encontrada: ${data.waistCirc} cm`,
  };
}

// ============================================================
// 4. MUSCULARITY (MUSCULARIDADE)
// Lee RC, et al (2001) for Skeletal Muscle Mass
// Janssen I, et al (2004) for IMM cutoffs
// ============================================================

function getMusculatureCutoffs(gender: 'M' | 'F'): { idealIMM: number; minIMM: number } {
  // Janssen I, Baumgartner RN, Ross R, Rosenberg IH, Roubenoff R (2004)
  if (gender === 'F') {
    return { idealIMM: 6.75, minIMM: 5.76 };
  } else {
    return { idealIMM: 10.76, minIMM: 8.51 };
  }
}

function calculateMuscleMass(data: PatientData): number {
  // Lee RC et al (2001) formula for skeletal muscle mass estimation
  // SM = (0.244 × MCT) + (7.80 × height_m) + (6.6 × sex) - (0.098 × age) + (ethnicity_code - 3.3)
  const sexCode = data.gender === 'M' ? 1 : 0;
  
  // Ethnicity codes for Lee formula: 0=white, -1.2=Asian, 1.4=Black
  let ethnicityCode = 0;
  if (data.ethnicity === 1) ethnicityCode = -1.2; // Asiático
  if (data.ethnicity === 2) ethnicityCode = 1.4; // Negro
  
  const sm = (0.244 * data.weight) + (7.80 * data.height) + (6.6 * sexCode) - (0.098 * data.age) + (ethnicityCode - 3.3);
  return Math.max(0, sm);
}

function calculateMuscularity(data: PatientData): DiagnosticResult {
  const cutoffs = getMusculatureCutoffs(data.gender);
  const muscleMass = calculateMuscleMass(data);
  const heightSq = data.height * data.height;
  const foundIMM = muscleMass / heightSq;
  const foundMM = Math.round(muscleMass * 100) / 100;
  
  const idealMM = Math.round(cutoffs.idealIMM * heightSq * 100) / 100;
  const minMM = Math.round(cutoffs.minIMM * heightSq * 100) / 100;
  
  let deficiencyPercent: number;
  if (foundIMM >= cutoffs.idealIMM) {
    deficiencyPercent = 0;
  } else if (foundIMM <= cutoffs.minIMM) {
    deficiencyPercent = 100;
  } else {
    deficiencyPercent = ((cutoffs.idealIMM - foundIMM) / (cutoffs.idealIMM - cutoffs.minIMM)) * 100;
  }
  
  deficiencyPercent = Math.min(100, Math.max(0, deficiencyPercent));
  const classification = classifyDeficiency(deficiencyPercent);
  
  return {
    id: 'muscle',
    name: 'Muscularidade — IMM',
    nameEn: 'Muscularity — SMI',
    method: 'Protocolo de Lee RC, et al (2001)',
    reference: 'Janssen I, et al (2004)',
    idealValue: idealMM,
    minValue: minMM,
    foundValue: foundMM,
    unit: 'kg',
    deficiencyPercent: Math.round(deficiencyPercent * 10) / 10,
    qualification: classification.qualification,
    qualificationEn: classification.qualificationEn,
    cifCode: 's7702',
    cifLevel: classification.level,
    needsReferral: classification.level >= 2,
    referralType: classification.level >= 2 ? ['FISIOTERAPIA/EDUCAÇÃO FÍSICA'] : undefined,
    targetValue: idealMM,
    improvement: foundMM < idealMM ? Math.round((idealMM - foundMM) * 100) / 100 : 0,
    interpretation: `IMM: ${foundIMM.toFixed(2)} kg/m² (ideal: ${cutoffs.idealIMM} | mín: ${cutoffs.minIMM})`,
  };
}

// ============================================================
// 5. MOBILITY (MOBILIDADE ARTICULAR)
// ============================================================

function calculateMobility(data: PatientData): DiagnosticResult {
  const maxDeficit = data.kneeMalleolus;
  const deficit = data.sitAndReach;
  
  let deficiencyPercent: number;
  if (deficit <= 0) {
    deficiencyPercent = 0;
  } else if (deficit >= maxDeficit) {
    deficiencyPercent = 100;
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

// ============================================================
// MAIN DIAGNOSTIC FUNCTION
// ============================================================

export function runDiagnostics(data: PatientData): HealthIndex {
  const diagnostics: DiagnosticResult[] = [
    calculateGripStrength(data),
    calculateObesity(data),
    calculateCardiometabolicRisk(data),
    calculateMuscularity(data),
    calculateMobility(data),
  ];
  
  // IDF = Índice de Deficiência Física (average of all 5 diagnostics)
  const physicalDeficiencyScore = diagnostics.reduce((sum, d) => sum + d.deficiencyPercent, 0) / diagnostics.length;
  
  // ISF = Índice de Saúde Física
  const physicalHealthIndex = 100 - physicalDeficiencyScore;
  
  // Generate referrals and recommendations
  const referrals = new Set<string>();
  const recommendations: string[] = [];
  
  diagnostics.forEach(d => {
    if (d.needsReferral && d.referralType) {
      d.referralType.forEach(r => referrals.add(r));
    }
    
    if (d.cifLevel >= 2) {
      switch (d.id) {
        case 'strength':
          if (d.improvement && d.improvement > 0)
            recommendations.push(`Aumentar força de preensão manual para ${d.targetValue} kgf (+${d.improvement.toFixed(1)} kgf)`);
          break;
        case 'obesity':
          if (d.improvement && d.improvement > 0)
            recommendations.push(`Alcançar % de gordura ideal de ${d.targetValue}% (-${d.improvement.toFixed(1)}%)`);
          break;
        case 'cardiac':
          if (d.improvement && d.improvement > 0)
            recommendations.push(`Diminuir medida da cintura em ${d.improvement.toFixed(1)} cm (meta: ${d.targetValue} cm)`);
          break;
        case 'muscle':
          if (d.improvement && d.improvement > 0)
            recommendations.push(`Aumentar volume muscular geral em +${d.improvement.toFixed(2)} kg`);
          break;
        case 'mobility':
          if (d.improvement && d.improvement > 0)
            recommendations.push(`Sanear déficit de mobilidade em ${d.improvement.toFixed(1)} cm`);
          break;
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
  if (!data.age || data.age < 1) errors.push('Idade é obrigatória');
  if (!data.height || data.height < 1.00 || data.height > 2.50) errors.push('Estatura deve estar entre 1.00 e 2.50 metros');
  if (!data.weight || data.weight < 30 || data.weight > 300) errors.push('Peso deve estar entre 30 e 300 kg');
  
  // Circumference validations (required for obesity, cardiac, muscle diagnostics)
  if (!data.cervicalCirc || data.cervicalCirc <= 0) errors.push('Circunferência cervical é obrigatória');
  if (!data.abdominalCirc || data.abdominalCirc <= 0) errors.push('Circunferência abdominal é obrigatória');
  if (!data.waistCirc || data.waistCirc <= 0) errors.push('Circunferência da cintura é obrigatória');
  if (!data.hipCirc || data.hipCirc <= 0) errors.push('Circunferência do quadril é obrigatória');
  if (!data.wristCirc || data.wristCirc <= 0) errors.push('Circunferência do punho é obrigatória');
  
  // Grip strength validations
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
