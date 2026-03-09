import logoSwGroup from '@/assets/logo-sw-group.png';

export function Header() {
  return (
    <header className="gradient-header text-white">
      <div className="container mx-auto px-4 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-white rounded-xl p-2 shadow-md">
              <img 
                src={logoSwGroup} 
                alt="SW Group Logo" 
                className="h-10 w-auto"
              />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight">
                Fisioterapia Diagnóstica
              </h1>
              <p className="text-white/70 text-sm hidden sm:block">
                Sistema de Avaliação Física Corporativa
              </p>
            </div>
          </div>
          
          <div className="text-right text-white/70 text-xs">
            <p className="font-medium">Saúde Work Consultoria e Assessoria em Saúde</p>
            <p>CNPJ: 17.959.549/0001-00</p>
          </div>
        </div>
      </div>
    </header>
  );
}
