import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { AdminExamManagement } from '@/components/AdminExamManagement';
import { Loader2, UserPlus, Shield, ShieldCheck, Check, X, Key, Trash2, ArrowLeft, Users, FileText } from 'lucide-react';

interface ManagedUser {
  id: string;
  full_name: string | null;
  council_number: string | null;
  approved: boolean;
  email: string;
  roles: string[];
  created_at: string;
}

async function adminAction(action: string, params: Record<string, any>) {
  const res = await supabase.functions.invoke('admin-manage-users', {
    body: { action, ...params },
  });
  if (res.error) throw new Error(res.error.message);
  if (res.data?.error) throw new Error(res.data.error);
  return res.data;
}

export default function Admin() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [newCouncil, setNewCouncil] = useState('');
  const [newRole, setNewRole] = useState<string>('user');
  const [creating, setCreating] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetUserId, setResetUserId] = useState('');
  const [resetUserName, setResetUserName] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const data = await adminAction('list_users', {});
      setUsers(data.users || []);
      setIsAdmin(true);
    } catch (err: any) {
      if (err.message?.includes('Acesso negado') || err.message?.includes('Não autorizado')) {
        setIsAdmin(false);
      } else {
        toast({ title: 'Erro', description: err.message, variant: 'destructive' });
      }
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
      return;
    }
    if (user) loadUsers();
  }, [user, authLoading, navigate, loadUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await adminAction('create_user', {
        email: newEmail, password: newPassword,
        full_name: newName, council_number: newCouncil, role: newRole,
      });
      toast({ title: 'Usuário criado com sucesso!' });
      setCreateOpen(false);
      setNewEmail(''); setNewPassword(''); setNewName(''); setNewCouncil(''); setNewRole('user');
      loadUsers();
    } catch (err: any) {
      toast({ title: 'Erro ao criar usuário', description: err.message, variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  const handleApprove = async (userId: string, approved: boolean) => {
    try {
      await adminAction('approve_user', { user_id: userId, approved });
      toast({ title: approved ? 'Usuário aprovado' : 'Acesso revogado' });
      loadUsers();
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    }
  };

  const handleToggleAdmin = async (userId: string, isCurrentlyAdmin: boolean) => {
    try {
      await adminAction('update_role', { user_id: userId, role: 'admin', add: !isCurrentlyAdmin });
      toast({ title: isCurrentlyAdmin ? 'Admin removido' : 'Admin concedido' });
      loadUsers();
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetting(true);
    try {
      await adminAction('reset_password', { user_id: resetUserId, new_password: resetPassword });
      toast({ title: 'Senha alterada com sucesso!' });
      setResetOpen(false);
      setResetPassword('');
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    } finally {
      setResetting(false);
    }
  };

  const handleDeleteUser = async (userId: string, name: string) => {
    if (!confirm(`Tem certeza que deseja excluir o usuário "${name}"? Esta ação é irreversível.`)) return;
    try {
      await adminAction('delete_user', { user_id: userId });
      toast({ title: 'Usuário excluído' });
      loadUsers();
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center h-[calc(100vh-200px)]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-12 text-center">
          <Shield className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-2xl font-bold mb-2">Acesso Restrito</h2>
          <p className="text-muted-foreground mb-4">Apenas administradores podem acessar esta página.</p>
          <Button onClick={() => navigate('/')} variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h2 className="text-2xl font-bold">Painel Administrativo</h2>
        </div>

        <Tabs defaultValue="users" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="users" className="gap-2">
              <Users className="h-4 w-4" /> Usuários
            </TabsTrigger>
            <TabsTrigger value="exams" className="gap-2">
              <FileText className="h-4 w-4" /> Exames
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-muted-foreground">{users.length} usuário(s) cadastrado(s)</p>
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <UserPlus className="h-4 w-4" /> Novo Usuário
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Criar Novo Usuário</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreateUser} className="space-y-4">
                    <div className="space-y-2">
                      <Label>Nome Completo *</Label>
                      <Input value={newName} onChange={(e) => setNewName(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label>E-mail *</Label>
                      <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label>Senha *</Label>
                      <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} />
                    </div>
                    <div className="space-y-2">
                      <Label>Nº do Conselho</Label>
                      <Input value={newCouncil} onChange={(e) => setNewCouncil(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Perfil</Label>
                      <Select value={newRole} onValueChange={setNewRole}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="user">Usuário</SelectItem>
                          <SelectItem value="admin">Administrador</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button type="submit" className="w-full" disabled={creating}>
                      {creating ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Criando...</> : 'Criar Usuário'}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid gap-4">
              {users.map((u) => {
                const isUserAdmin = u.roles.includes('admin');
                const isSelf = u.id === user?.id;
                return (
                  <Card key={u.id}>
                    <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between py-4 gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium truncate">{u.full_name || 'Sem nome'}</span>
                          {isUserAdmin && (
                            <Badge variant="default" className="gap-1">
                              <ShieldCheck className="h-3 w-3" /> Admin
                            </Badge>
                          )}
                          {u.approved ? (
                            <Badge variant="secondary" className="gap-1">
                              <Check className="h-3 w-3" /> Aprovado
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="gap-1">
                              <X className="h-3 w-3" /> Pendente
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground truncate">{u.email}</p>
                        {u.council_number && (
                          <p className="text-xs text-muted-foreground">{u.council_number}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {!isSelf && (
                          <>
                            <Button size="sm" variant={u.approved ? "outline" : "default"} onClick={() => handleApprove(u.id, !u.approved)}>
                              {u.approved ? 'Revogar' : 'Aprovar'}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleToggleAdmin(u.id, isUserAdmin)}>
                              {isUserAdmin ? 'Remover Admin' : 'Tornar Admin'}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => { setResetUserId(u.id); setResetUserName(u.full_name || u.email); setResetOpen(true); }}>
                              <Key className="h-3 w-3 mr-1" /> Senha
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => handleDeleteUser(u.id, u.full_name || u.email)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                        {isSelf && <span className="text-xs text-muted-foreground italic">Você</span>}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="exams">
            <AdminExamManagement users={users.map(u => ({ id: u.id, full_name: u.full_name, email: u.email }))} />
          </TabsContent>
        </Tabs>

        <Dialog open={resetOpen} onOpenChange={setResetOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Redefinir Senha - {resetUserName}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-2">
                <Label>Nova Senha *</Label>
                <Input type="password" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} required minLength={6} />
              </div>
              <Button type="submit" className="w-full" disabled={resetting}>
                {resetting ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Alterando...</> : 'Alterar Senha'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
