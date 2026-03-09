// Data Migration Service - LocalStorage to Supabase
import { supabase } from '@/integrations/supabase/client';
import { getAllExams as getLocalExams, StoredExam as LocalStoredExam } from './examStorage';

export interface MigrationResult {
  success: boolean;
  migrated: number;
  skipped: number;
  errors: string[];
}

// Check if there are exams in localStorage to migrate
export function hasLocalExams(): boolean {
  const localExams = getLocalExams();
  return localExams.length > 0;
}

// Get count of local exams
export function getLocalExamsCount(): number {
  return getLocalExams().length;
}

// Migrate all exams from localStorage to Supabase
export async function migrateLocalExamsToDatabase(): Promise<MigrationResult> {
  const result: MigrationResult = {
    success: false,
    migrated: 0,
    skipped: 0,
    errors: [],
  };

  try {
    const localExams = getLocalExams();
    
    if (localExams.length === 0) {
      result.success = true;
      return result;
    }

    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      result.errors.push('Usuário não autenticado. Faça login para migrar os dados.');
      return result;
    }

    // Get existing exams in database to avoid duplicates
    const { data: existingExams } = await supabase
      .from('exams')
      .select('patient_cpf, exam_date');

    const existingSet = new Set(
      (existingExams || []).map(e => `${e.patient_cpf}-${e.exam_date}`)
    );

    for (const exam of localExams) {
      const key = `${exam.patientData.cpf}-${exam.examDate}`;
      
      // Skip if already exists (same CPF + same date)
      if (existingSet.has(key)) {
        result.skipped++;
        continue;
      }

      try {
        const insertData = {
          exam_number: exam.patientData.examNumber || `${exam.examNumber.toString().padStart(3, '0')}/${new Date(exam.examDate).getFullYear()}`,
          exam_date: exam.examDate,
          exam_type: exam.patientData.examType,
          patient_name: exam.patientData.name,
          patient_cpf: exam.patientData.cpf,
          patient_gender: exam.patientData.gender,
          patient_age: exam.patientData.age,
          patient_height: exam.patientData.height,
          patient_weight: exam.patientData.weight,
          patient_sector: exam.patientData.sector || null,
          patient_position: exam.patientData.position || null,
          patient_ethnicity: exam.patientData.ethnicity || 0,
          cervical_circ: exam.patientData.cervicalCirc || null,
          abdominal_circ: exam.patientData.abdominalCirc || null,
          waist_circ: exam.patientData.waistCirc || null,
          hip_circ: exam.patientData.hipCirc || null,
          wrist_circ: exam.patientData.wristCirc || null,
          grip_strength_right_1: exam.patientData.gripStrengthRight1,
          grip_strength_right_2: exam.patientData.gripStrengthRight2,
          grip_strength_right_3: exam.patientData.gripStrengthRight3,
          grip_strength_left_1: exam.patientData.gripStrengthLeft1,
          grip_strength_left_2: exam.patientData.gripStrengthLeft2,
          grip_strength_left_3: exam.patientData.gripStrengthLeft3,
          knee_malleolus: exam.patientData.kneeMalleolus,
          sit_and_reach: exam.patientData.sitAndReach,
          health_index: JSON.parse(JSON.stringify(exam.healthIndex)),
          examiner_name: exam.patientData.examiner || null,
          examiner_council: exam.patientData.councilNumber || null,
          observations: exam.patientData.observations || null,
          created_by: userData.user.id,
        };

        const { error } = await supabase.from('exams').insert([insertData]);

        if (error) {
          result.errors.push(`Erro ao migrar exame de ${exam.patientData.name}: ${error.message}`);
        } else {
          result.migrated++;
        }
      } catch (err) {
        result.errors.push(`Erro inesperado ao migrar exame de ${exam.patientData.name}`);
      }
    }

    result.success = result.errors.length === 0;
    return result;
  } catch (error) {
    result.errors.push('Erro ao acessar os dados locais ou o banco de dados.');
    return result;
  }
}

// Clear local exams after successful migration
export function clearLocalExamsAfterMigration(): void {
  localStorage.removeItem('functional_exams');
  localStorage.removeItem('exam_counter');
}
