import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Search, Trash2, Loader2, FileText } from 'lucide-react';

interface AdminExam {
  id: string;
  exam_number: string;
  exam_date: string;
  exam_type: string;
  patient_name: string;
  patient_cpf: string;
  patient_sector: string | null;
  patient_position: string | null;
  created_by: string | null;
  created_at: string;
  examiner_name: string | null;
}

interface ManagedUser {
  id: string;
  full_name: string | null;
  email: string;
}

async function adminAction(action: string, params: Record<string, any>) {
  const res = await supabase.functions.invoke('admin-manage-users', {
    body: { action, ...params },
  });
  if (res.error) throw new Error(res.error.message);
  if (res.data?.error) throw new Error(res.data.error);
  return res.data;
}

interface AdminExamManagementProps {
  users: ManagedUser[];
}

export function AdminExamManagement({ users }: AdminExamManagementProps) {
  const { toast } = useToast();
  const [exams, setExams] = useState<AdminExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterUser, setFilterUser] = useState<string>('all');
  const [filterExamType, setFilterExamType] = useState<string>('all');
  const [deleting, setDeleting] = useState<string | null>(null);

  const loadExams = useCallback(async () => {
    setLoading(true);
    try {
      const userId = filterUser === 'all' ? undefined : filterUser;
      const data = await adminAction('list_exams', { user_id: userId });
      setExams(data.exams || []);
    } catch (err: any) {
      toast({ title: 'Erro ao carregar exames', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [filterUser, toast]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const handleDelete = async (examId: string, patientName: string, examNumber: string) => {
    if (!confirm(`Excluir o exame Nº ${examNumber} de "${patientName}"?`)) return;
    setDeleting(examId);
    try {
      await adminAction('delete_exam', { exam_id: examId });
      toast({ title: 'Exame excluído com sucesso' });
      setExams(prev => prev.filter(e => e.id !== examId));
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    } finally {
      setDeleting(null);
    }
  };

  const getCreatorName = (createdBy: string | null) => {
    if (!createdBy) return 'Desconhecido';
    const u = users.find(u => u.id === createdBy);
    return u?.full_name || u?.email || 'Desconhecido';
  };

  const examTypes = Array.from(new Set(exams.map(e => e.exam_type))).sort();

  const filtered = exams.filter(e => {
    if (filterExamType !== 'all' && e.exam_type !== filterExamType) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      e.patient_name.toLowerCase().includes(q) ||
      e.patient_cpf.includes(q) ||
      e.exam_number.toLowerCase().includes(q) ||
      (e.patient_sector || '').toLowerCase().includes(q) ||
      (e.examiner_name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, CPF, nº do exame..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterUser} onValueChange={setFilterUser}>
          <SelectTrigger className="w-full sm:w-[250px]">
            <SelectValue placeholder="Filtrar por avaliador" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os avaliadores</SelectItem>
            {users.map(u => (
              <SelectItem key={u.id} value={u.id}>
                {u.full_name || u.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterExamType} onValueChange={setFilterExamType}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Filtrar por tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            {examTypes.map(t => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          <FileText className="h-4 w-4 inline mr-1" />
          {filtered.length} exame(s) encontrado(s)
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Nenhum exame encontrado.
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nº</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Paciente</TableHead>
                <TableHead className="hidden md:table-cell">CPF</TableHead>
                <TableHead className="hidden md:table-cell">Tipo</TableHead>
                <TableHead className="hidden lg:table-cell">Setor</TableHead>
                <TableHead className="hidden lg:table-cell">Avaliador</TableHead>
                <TableHead className="w-[60px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(exam => (
                <TableRow key={exam.id}>
                  <TableCell className="font-mono text-sm">{exam.exam_number}</TableCell>
                  <TableCell className="text-sm">
                    {new Date(exam.exam_date).toLocaleDateString('pt-BR')}
                  </TableCell>
                  <TableCell className="font-medium">{exam.patient_name}</TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                    {exam.patient_cpf}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Badge variant="outline" className="text-xs">{exam.exam_type}</Badge>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                    {exam.patient_sector || '—'}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                    {getCreatorName(exam.created_by)}
                  </TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={deleting === exam.id}
                      onClick={() => handleDelete(exam.id, exam.patient_name, exam.exam_number)}
                    >
                      {deleting === exam.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
