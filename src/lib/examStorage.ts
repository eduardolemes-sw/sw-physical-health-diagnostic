// Exam Storage Service using localStorage
import { PatientData, HealthIndex } from './diagnosticEngine';

export interface StoredExam {
  id: string;
  examNumber: number;
  examDate: string;
  patientData: PatientData;
  healthIndex: HealthIndex;
  createdAt: string;
}

const STORAGE_KEY = 'functional_exams';
const COUNTER_KEY = 'exam_counter';

// Get next exam number
export function getNextExamNumber(): number {
  const counter = localStorage.getItem(COUNTER_KEY);
  const nextNumber = counter ? parseInt(counter) + 1 : 1;
  localStorage.setItem(COUNTER_KEY, nextNumber.toString());
  return nextNumber;
}

// Get current counter without incrementing
export function getCurrentExamCounter(): number {
  const counter = localStorage.getItem(COUNTER_KEY);
  return counter ? parseInt(counter) : 0;
}

// Save exam to localStorage
export function saveExam(patientData: PatientData, healthIndex: HealthIndex): StoredExam {
  const exams = getAllExams();
  const examNumber = getNextExamNumber();
  const year = new Date().getFullYear();
  
  const newExam: StoredExam = {
    id: `${examNumber}-${year}-${Date.now()}`,
    examNumber,
    examDate: patientData.examDate,
    patientData: {
      ...patientData,
      examNumber: `${examNumber.toString().padStart(3, '0')}/${year}`,
    },
    healthIndex,
    createdAt: new Date().toISOString(),
  };
  
  exams.push(newExam);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(exams));
  
  return newExam;
}

// Get all exams from localStorage
export function getAllExams(): StoredExam[] {
  const data = localStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : [];
}

// Get exams by CPF (for patient history)
export function getExamsByCpf(cpf: string): StoredExam[] {
  const exams = getAllExams();
  return exams
    .filter(exam => exam.patientData.cpf === cpf)
    .sort((a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime());
}

// Get unique sectors
export function getUniqueSectors(): string[] {
  const exams = getAllExams();
  const sectors = new Set(exams.map(e => e.patientData.sector).filter(Boolean));
  return Array.from(sectors).sort();
}

// Get unique positions (cargos)
export function getUniquePositions(): string[] {
  const exams = getAllExams();
  const positions = new Set(exams.map(e => e.patientData.position).filter(Boolean));
  return Array.from(positions).sort();
}

// Get unique patients
export function getUniquePatients(): { cpf: string; name: string }[] {
  const exams = getAllExams();
  const patients = new Map<string, string>();
  exams.forEach(exam => {
    if (!patients.has(exam.patientData.cpf)) {
      patients.set(exam.patientData.cpf, exam.patientData.name);
    }
  });
  return Array.from(patients.entries())
    .map(([cpf, name]) => ({ cpf, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Get statistics by sector
export function getStatsBySector(): { sector: string; count: number; avgHealthIndex: number }[] {
  const exams = getAllExams();
  const sectorMap = new Map<string, { count: number; total: number }>();
  
  exams.forEach(exam => {
    const sector = exam.patientData.sector || 'Não informado';
    const current = sectorMap.get(sector) || { count: 0, total: 0 };
    current.count++;
    current.total += exam.healthIndex.physicalHealthIndex;
    sectorMap.set(sector, current);
  });
  
  return Array.from(sectorMap.entries())
    .map(([sector, data]) => ({
      sector,
      count: data.count,
      avgHealthIndex: Math.round((data.total / data.count) * 10) / 10,
    }))
    .sort((a, b) => b.count - a.count);
}

// Get statistics by position
export function getStatsByPosition(): { position: string; count: number; avgHealthIndex: number }[] {
  const exams = getAllExams();
  const positionMap = new Map<string, { count: number; total: number }>();
  
  exams.forEach(exam => {
    const position = exam.patientData.position || 'Não informado';
    const current = positionMap.get(position) || { count: 0, total: 0 };
    current.count++;
    current.total += exam.healthIndex.physicalHealthIndex;
    positionMap.set(position, current);
  });
  
  return Array.from(positionMap.entries())
    .map(([position, data]) => ({
      position,
      count: data.count,
      avgHealthIndex: Math.round((data.total / data.count) * 10) / 10,
    }))
    .sort((a, b) => b.count - a.count);
}

// Get statistics by exam type
export function getStatsByExamType(): { examType: string; count: number; avgHealthIndex: number }[] {
  const exams = getAllExams();
  const typeMap = new Map<string, { count: number; total: number }>();
  
  exams.forEach(exam => {
    const examType = exam.patientData.examType || 'Não informado';
    const current = typeMap.get(examType) || { count: 0, total: 0 };
    current.count++;
    current.total += exam.healthIndex.physicalHealthIndex;
    typeMap.set(examType, current);
  });
  
  return Array.from(typeMap.entries())
    .map(([examType, data]) => ({
      examType,
      count: data.count,
      avgHealthIndex: Math.round((data.total / data.count) * 10) / 10,
    }))
    .sort((a, b) => b.count - a.count);
}

// Get patients with evolution data (2+ exams)
export function getPatientsWithEvolution(): { 
  cpf: string; 
  name: string; 
  examCount: number;
  firstExam: StoredExam;
  lastExam: StoredExam;
  evolutionPercent: number;
}[] {
  const exams = getAllExams();
  const patientExams = new Map<string, StoredExam[]>();
  
  exams.forEach(exam => {
    const existing = patientExams.get(exam.patientData.cpf) || [];
    existing.push(exam);
    patientExams.set(exam.patientData.cpf, existing);
  });
  
  return Array.from(patientExams.entries())
    .filter(([_, exams]) => exams.length >= 2)
    .map(([cpf, patientExamList]) => {
      const sorted = patientExamList.sort(
        (a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime()
      );
      const firstExam = sorted[0];
      const lastExam = sorted[sorted.length - 1];
      const evolutionPercent = lastExam.healthIndex.physicalHealthIndex - firstExam.healthIndex.physicalHealthIndex;
      
      return {
        cpf,
        name: lastExam.patientData.name,
        examCount: patientExamList.length,
        firstExam,
        lastExam,
        evolutionPercent: Math.round(evolutionPercent * 10) / 10,
      };
    })
    .sort((a, b) => b.examCount - a.examCount);
}

// Delete exam by id
export function deleteExam(id: string): void {
  const exams = getAllExams();
  const filtered = exams.filter(e => e.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
}

// Clear all exams (for testing)
export function clearAllExams(): void {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(COUNTER_KEY);
}
