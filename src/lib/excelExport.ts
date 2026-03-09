import * as XLSX from 'xlsx';
import { EXAM_TYPE_LABELS, ExamType } from './diagnosticEngine';
import { StoredExam } from './examDatabase';

// Calculate BMI from weight and height (height already in meters)
export function calculateBMI(weight: number, heightM: number): number {
  return Math.round((weight / (heightM * heightM)) * 10) / 10;
}

// Format height in meters to string
export function formatHeightMeters(heightM: number): string {
  return heightM.toFixed(2).replace('.', ',') + 'm';
}

// Get BMI classification
export function getBMIClassification(bmi: number): string {
  if (bmi < 18.5) return 'Abaixo do peso';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Sobrepeso';
  if (bmi < 35) return 'Obesidade I';
  if (bmi < 40) return 'Obesidade II';
  return 'Obesidade III';
}

// Export exams to Excel
export function exportExamsToExcel(exams: StoredExam[]): void {
  if (exams.length === 0) {
    alert('Nenhum exame para exportar.');
    return;
  }

  const data = exams.map((exam) => {
    const strength = exam.healthIndex.diagnostics.find(d => d.id === 'strength');
    const mobility = exam.healthIndex.diagnostics.find(d => d.id === 'mobility');
    const bmi = calculateBMI(exam.patientData.weight, exam.patientData.height);
    
    return {
      'Nº Exame': exam.patientData.examNumber,
      'Data do Exame': new Date(exam.examDate).toLocaleDateString('pt-BR'),
      'Tipo de Exame': EXAM_TYPE_LABELS[exam.patientData.examType as ExamType] || exam.patientData.examType,
      'Nome': exam.patientData.name,
      'CPF': exam.patientData.cpf,
      'Sexo': exam.patientData.gender === 'M' ? 'Masculino' : 'Feminino',
      'Idade': exam.patientData.age,
      'Estatura (m)': formatHeightMeters(exam.patientData.height),
      'Peso (kg)': exam.patientData.weight,
      'IMC': bmi,
      'Classificação IMC': getBMIClassification(bmi),
      'Setor': exam.patientData.sector || '-',
      'Cargo': exam.patientData.position || '-',
      'Dinamometria D1 (kgf)': exam.patientData.gripStrengthRight1,
      'Dinamometria D2 (kgf)': exam.patientData.gripStrengthRight2,
      'Dinamometria D3 (kgf)': exam.patientData.gripStrengthRight3,
      'Dinamometria E1 (kgf)': exam.patientData.gripStrengthLeft1,
      'Dinamometria E2 (kgf)': exam.patientData.gripStrengthLeft2,
      'Dinamometria E3 (kgf)': exam.patientData.gripStrengthLeft3,
      '% Deficiência Força': strength?.deficiencyPercent?.toFixed(1) || '-',
      'Qualificação Força': strength?.qualification || '-',
      'J/M (cm)': exam.patientData.kneeMalleolus,
      'MOB AP (cm)': exam.patientData.sitAndReach,
      '% Deficiência Mobilidade': mobility?.deficiencyPercent?.toFixed(1) || '-',
      'Qualificação Mobilidade': mobility?.qualification || '-',
      'Índice de Saúde Física (%)': exam.healthIndex.physicalHealthIndex,
      'Score de Deficiência (%)': exam.healthIndex.physicalDeficiencyScore,
      'Examinador': exam.patientData.examiner || '-',
      'Nº Conselho': exam.patientData.councilNumber || '-',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Exames');

  // Auto-size columns
  const colWidths = Object.keys(data[0] || {}).map((key) => ({
    wch: Math.max(key.length, 15),
  }));
  worksheet['!cols'] = colWidths;

  // Generate filename with current date
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const filename = `exames_funcionais_${dateStr}.xlsx`;

  XLSX.writeFile(workbook, filename);
}
