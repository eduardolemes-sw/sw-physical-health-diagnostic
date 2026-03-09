// Exam Database Service using Supabase
import { supabase } from '@/integrations/supabase/client';
import { PatientData, HealthIndex } from './diagnosticEngine';
import { Tables } from '@/integrations/supabase/types';

type ExamRow = Tables<'exams'>;

// Interface compatible with existing StoredExam
export interface StoredExam {
  id: string;
  examNumber: number;
  examDate: string;
  patientData: PatientData;
  healthIndex: HealthIndex;
  createdAt: string;
}

// Get next exam number from database
export async function getNextExamNumber(): Promise<number> {
  const { data, error } = await supabase
    .from('exams')
    .select('exam_number')
    .order('created_at', { ascending: false })
    .limit(1);

  if (error) {
    console.error('Error fetching exam count:', error);
    return 1;
  }

  if (data && data.length > 0) {
    // Extract the number from format "001/2024"
    const lastNumber = data[0].exam_number.split('/')[0];
    return parseInt(lastNumber, 10) + 1;
  }
  
  return 1;
}

// Save exam to database
export async function saveExam(patientData: PatientData, healthIndex: HealthIndex): Promise<StoredExam | null> {
  const examNumber = await getNextExamNumber();
  const year = new Date().getFullYear();
  const examNumberStr = `${examNumber.toString().padStart(3, '0')}/${year}`;

  const { data: userData } = await supabase.auth.getUser();

  const insertData = {
    exam_number: examNumberStr,
    exam_date: patientData.examDate,
    exam_type: patientData.examType,
    patient_name: patientData.name,
    patient_cpf: patientData.cpf,
    patient_gender: patientData.gender,
    patient_age: patientData.age,
    patient_height: patientData.height,
    patient_weight: patientData.weight,
    patient_sector: patientData.sector || null,
    patient_position: patientData.position || null,
    patient_ethnicity: patientData.ethnicity,
    cervical_circ: patientData.cervicalCirc || null,
    abdominal_circ: patientData.abdominalCirc || null,
    waist_circ: patientData.waistCirc || null,
    hip_circ: patientData.hipCirc || null,
    wrist_circ: patientData.wristCirc || null,
    grip_strength_right_1: patientData.gripStrengthRight1,
    grip_strength_right_2: patientData.gripStrengthRight2,
    grip_strength_right_3: patientData.gripStrengthRight3,
    grip_strength_left_1: patientData.gripStrengthLeft1,
    grip_strength_left_2: patientData.gripStrengthLeft2,
    grip_strength_left_3: patientData.gripStrengthLeft3,
    knee_malleolus: patientData.kneeMalleolus,
    sit_and_reach: patientData.sitAndReach,
    health_index: JSON.parse(JSON.stringify({
      ...healthIndex,
      patientHR: patientData.restingHR ? {
        restingHR: patientData.restingHR,
        activityHR: patientData.activityHR,
        painReport: patientData.painReport,
        painCorrelation: patientData.painCorrelation,
        sustainedElevation: patientData.sustainedElevation,
      } : undefined,
    })),
    examiner_name: patientData.examiner || null,
    examiner_council: patientData.councilNumber || null,
    observations: patientData.observations || null,
    created_by: userData?.user?.id || null,
  };

  const { data, error } = await supabase
    .from('exams')
    .insert([insertData])
    .select()
    .single();

  if (error) {
    console.error('Error saving exam:', error);
    return null;
  }

  return dbExamToStoredExam(data);
}

// Convert database exam to StoredExam format
function dbExamToStoredExam(dbExam: ExamRow): StoredExam {
  const examNumber = parseInt(dbExam.exam_number.split('/')[0], 10);
  const healthIndex = dbExam.health_index as unknown as HealthIndex;
  
  return {
    id: dbExam.id,
    examNumber,
    examDate: dbExam.exam_date,
    patientData: {
      name: dbExam.patient_name,
      cpf: dbExam.patient_cpf,
      sector: dbExam.patient_sector || '',
      position: dbExam.patient_position || '',
      examNumber: dbExam.exam_number,
      examDate: dbExam.exam_date,
      examType: dbExam.exam_type as PatientData['examType'],
      examiner: dbExam.examiner_name || '',
      councilNumber: dbExam.examiner_council || '',
      gender: dbExam.patient_gender as 'M' | 'F',
      age: dbExam.patient_age,
      height: Number(dbExam.patient_height),
      weight: Number(dbExam.patient_weight),
      ethnicity: dbExam.patient_ethnicity || 0,
      cervicalCirc: Number(dbExam.cervical_circ) || 0,
      abdominalCirc: Number(dbExam.abdominal_circ) || 0,
      waistCirc: Number(dbExam.waist_circ) || 0,
      hipCirc: Number(dbExam.hip_circ) || 0,
      wristCirc: Number(dbExam.wrist_circ) || 0,
      gripStrengthRight1: Number(dbExam.grip_strength_right_1),
      gripStrengthRight2: Number(dbExam.grip_strength_right_2),
      gripStrengthRight3: Number(dbExam.grip_strength_right_3),
      gripStrengthLeft1: Number(dbExam.grip_strength_left_1),
      gripStrengthLeft2: Number(dbExam.grip_strength_left_2),
      gripStrengthLeft3: Number(dbExam.grip_strength_left_3),
      kneeMalleolus: Number(dbExam.knee_malleolus),
      sitAndReach: Number(dbExam.sit_and_reach),
      observations: dbExam.observations || undefined,
      // Reconstruct HR fields from stored healthIndex
      restingHR: (healthIndex as any)?.hrAnalysis ? ((dbExam.health_index as any)?.patientHR?.restingHR || undefined) : undefined,
      activityHR: (healthIndex as any)?.hrAnalysis ? ((dbExam.health_index as any)?.patientHR?.activityHR || undefined) : undefined,
      painReport: (dbExam.health_index as any)?.patientHR?.painReport,
      painCorrelation: (dbExam.health_index as any)?.patientHR?.painCorrelation,
      sustainedElevation: (dbExam.health_index as any)?.patientHR?.sustainedElevation,
    },
    healthIndex,
    createdAt: dbExam.created_at,
  };
}

// Get all exams from database
export async function getAllExams(): Promise<StoredExam[]> {
  const { data, error } = await supabase
    .from('exams')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching exams:', error);
    return [];
  }

  return (data || []).map(dbExamToStoredExam);
}

// Get exams by CPF (for patient history)
export async function getExamsByCpf(cpf: string): Promise<StoredExam[]> {
  const { data, error } = await supabase
    .from('exams')
    .select('*')
    .eq('patient_cpf', cpf)
    .order('exam_date', { ascending: true });

  if (error) {
    console.error('Error fetching exams by CPF:', error);
    return [];
  }

  return (data || []).map(dbExamToStoredExam);
}

// Get unique sectors
export async function getUniqueSectors(): Promise<string[]> {
  const { data, error } = await supabase
    .from('exams')
    .select('patient_sector')
    .not('patient_sector', 'is', null);

  if (error) {
    console.error('Error fetching sectors:', error);
    return [];
  }

  const sectors = new Set(data.map(e => e.patient_sector).filter(Boolean) as string[]);
  return Array.from(sectors).sort();
}

// Get unique positions
export async function getUniquePositions(): Promise<string[]> {
  const { data, error } = await supabase
    .from('exams')
    .select('patient_position')
    .not('patient_position', 'is', null);

  if (error) {
    console.error('Error fetching positions:', error);
    return [];
  }

  const positions = new Set(data.map(e => e.patient_position).filter(Boolean) as string[]);
  return Array.from(positions).sort();
}

// Get unique patients
export async function getUniquePatients(): Promise<{ cpf: string; name: string }[]> {
  const { data, error } = await supabase
    .from('exams')
    .select('patient_cpf, patient_name')
    .order('patient_name', { ascending: true });

  if (error) {
    console.error('Error fetching patients:', error);
    return [];
  }

  const patients = new Map<string, string>();
  data.forEach(exam => {
    if (!patients.has(exam.patient_cpf)) {
      patients.set(exam.patient_cpf, exam.patient_name);
    }
  });

  return Array.from(patients.entries())
    .map(([cpf, name]) => ({ cpf, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Get statistics by sector
export async function getStatsBySector(): Promise<{ sector: string; count: number; avgHealthIndex: number }[]> {
  const exams = await getAllExams();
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
export async function getStatsByPosition(): Promise<{ position: string; count: number; avgHealthIndex: number }[]> {
  const exams = await getAllExams();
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
export async function getStatsByExamType(): Promise<{ examType: string; count: number; avgHealthIndex: number }[]> {
  const exams = await getAllExams();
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
export async function getPatientsWithEvolution(): Promise<{
  cpf: string;
  name: string;
  examCount: number;
  firstExam: StoredExam;
  lastExam: StoredExam;
  evolutionPercent: number;
}[]> {
  const exams = await getAllExams();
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
export async function deleteExam(id: string): Promise<boolean> {
  const { error } = await supabase
    .from('exams')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting exam:', error);
    return false;
  }

  return true;
}
