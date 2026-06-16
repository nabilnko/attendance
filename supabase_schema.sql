-- =====================================================
--  AttendEase – Supabase Schema Setup
--  Run this in: Supabase Dashboard → SQL Editor → New Query
-- =====================================================

-- 1. Students table
CREATE TABLE IF NOT EXISTS students (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name          TEXT NOT NULL,
  student_id    TEXT NOT NULL UNIQUE,
  class_section TEXT,
  email         TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Attendance table
CREATE TABLE IF NOT EXISTS attendance (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id  UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date        DATE NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('present', 'absent')),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, date)   -- one record per student per day
);

-- 3. Indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_attendance_date       ON attendance(date);
CREATE INDEX IF NOT EXISTS idx_attendance_student_id ON attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_students_class        ON students(class_section);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE students   ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies (allow anon read/write for demo; tighten for production)
CREATE POLICY "Allow all for anon" ON students   FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for anon" ON attendance FOR ALL TO anon USING (true) WITH CHECK (true);

-- 6. Optional: seed sample data (remove in production)
-- INSERT INTO students (name, student_id, class_section, email) VALUES
--   ('Arif Hossain',   'STU-001', 'Class 10A', 'arif@school.com'),
--   ('Fatima Begum',   'STU-002', 'Class 10A', 'fatima@school.com'),
--   ('Rahim Uddin',    'STU-003', 'Class 10B', 'rahim@school.com'),
--   ('Nasrin Akter',   'STU-004', 'Class 10B', 'nasrin@school.com'),
--   ('Karim Sheikh',   'STU-005', 'Class 11A', 'karim@school.com');
