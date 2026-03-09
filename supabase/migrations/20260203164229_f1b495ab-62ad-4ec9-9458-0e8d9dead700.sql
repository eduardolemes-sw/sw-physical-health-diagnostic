-- Create exams table for functional physical assessments
CREATE TABLE public.exams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_number TEXT NOT NULL,
  exam_date DATE NOT NULL,
  exam_type TEXT NOT NULL,
  
  -- Patient data
  patient_name TEXT NOT NULL,
  patient_cpf TEXT NOT NULL,
  patient_gender TEXT NOT NULL CHECK (patient_gender IN ('M', 'F')),
  patient_age INTEGER NOT NULL,
  patient_height NUMERIC(4,2) NOT NULL, -- height in meters
  patient_weight NUMERIC(5,1) NOT NULL, -- weight in kg
  patient_sector TEXT,
  patient_position TEXT,
  patient_ethnicity INTEGER DEFAULT 0,
  
  -- Body measurements
  cervical_circ NUMERIC(5,1),
  abdominal_circ NUMERIC(5,1),
  waist_circ NUMERIC(5,1),
  hip_circ NUMERIC(5,1),
  wrist_circ NUMERIC(5,1),
  
  -- Functional tests - Grip strength (3 measurements each side)
  grip_strength_right_1 NUMERIC(5,1) NOT NULL,
  grip_strength_right_2 NUMERIC(5,1) NOT NULL,
  grip_strength_right_3 NUMERIC(5,1) NOT NULL,
  grip_strength_left_1 NUMERIC(5,1) NOT NULL,
  grip_strength_left_2 NUMERIC(5,1) NOT NULL,
  grip_strength_left_3 NUMERIC(5,1) NOT NULL,
  
  -- Mobility tests
  knee_malleolus NUMERIC(5,1) NOT NULL,
  sit_and_reach NUMERIC(5,1) NOT NULL,
  
  -- Results (stored as JSONB for flexibility)
  health_index JSONB NOT NULL,
  
  -- Examiner info
  examiner_name TEXT,
  examiner_council TEXT,
  observations TEXT,
  
  -- Metadata
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;

-- Policy: All authenticated users can view all exams
CREATE POLICY "Authenticated users can view all exams"
  ON public.exams
  FOR SELECT
  TO authenticated
  USING (true);

-- Policy: Authenticated users can insert exams
CREATE POLICY "Authenticated users can insert exams"
  ON public.exams
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

-- Policy: Users can update their own exams
CREATE POLICY "Users can update their own exams"
  ON public.exams
  FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid());

-- Policy: Users can delete their own exams
CREATE POLICY "Users can delete their own exams"
  ON public.exams
  FOR DELETE
  TO authenticated
  USING (created_by = auth.uid());

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_exams_updated_at
  BEFORE UPDATE ON public.exams
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for common queries
CREATE INDEX idx_exams_patient_cpf ON public.exams(patient_cpf);
CREATE INDEX idx_exams_exam_date ON public.exams(exam_date);
CREATE INDEX idx_exams_created_by ON public.exams(created_by);

-- Create profiles table for examiner profiles
CREATE TABLE public.profiles (
  id UUID NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  council_number TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Public profiles are viewable by everyone"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

-- Create trigger for profile timestamps
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name');
  RETURN NEW;
END;
$$;

-- Create trigger for auto-creating profile on signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();