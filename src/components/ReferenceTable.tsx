import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Info, ChevronDown, ChevronUp } from 'lucide-react';

const gripStrengthData = [
  { age: '18-19', maleMin: 35.7, maleIdeal: 55.5, femaleMin: 19.2, femaleIdeal: 31.0 },
  { age: '20-24', maleMin: 36.8, maleIdeal: 56.6, femaleMin: 21.5, femaleIdeal: 35.3 },
  { age: '25-29', maleMin: 37.7, maleIdeal: 57.5, femaleMin: 25.6, femaleIdeal: 41.4 },
  { age: '30-34', maleMin: 36.0, maleIdeal: 55.8, femaleMin: 21.5, femaleIdeal: 35.3 },
  { age: '35-39', maleMin: 35.8, maleIdeal: 55.6, femaleMin: 20.3, femaleIdeal: 34.1 },
  { age: '40-44', maleMin: 35.5, maleIdeal: 55.3, femaleMin: 18.9, femaleIdeal: 32.7 },
  { age: '45-49', maleMin: 34.7, maleIdeal: 54.5, femaleMin: 18.6, femaleIdeal: 32.4 },
  { age: '50-54', maleMin: 32.9, maleIdeal: 50.7, femaleMin: 18.1, femaleIdeal: 31.9 },
  { age: '55-59', maleMin: 30.7, maleIdeal: 48.5, femaleMin: 17.7, femaleIdeal: 31.5 },
  { age: '60-64', maleMin: 30.2, maleIdeal: 48.0, femaleMin: 17.2, femaleIdeal: 31.0 },
  { age: '65-69', maleMin: 28.2, maleIdeal: 44.0, femaleMin: 15.4, femaleIdeal: 27.2 },
];

export function ReferenceTable() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className="animate-fade-in">
        <CollapsibleTrigger asChild>
          <CardHeader className="pb-4 cursor-pointer hover:bg-muted/50 transition-colors rounded-t-lg">
            <CardTitle className="flex items-center justify-between text-lg">
              <div className="flex items-center gap-2">
                <Info className="h-5 w-5 text-primary" />
                Tabela de Referência - Valores por Gênero e Idade
              </div>
              <div className="flex items-center gap-2 text-sm font-normal text-muted-foreground">
                {isOpen ? (
                  <>
                    <span>Ocultar</span>
                    <ChevronUp className="h-5 w-5" />
                  </>
                ) : (
                  <>
                    <span>Expandir</span>
                    <ChevronDown className="h-5 w-5" />
                  </>
                )}
              </div>
            </CardTitle>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="space-y-6">
            {/* Força de Preensão Manual */}
            <div>
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                  Força de Preensão Manual (kgf)
                </Badge>
                <span className="text-muted-foreground text-xs">(Referencial: Manual Dinamômetro CAMRY)</span>
              </h4>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[80px]">Idade</TableHead>
                      <TableHead className="text-center" colSpan={2}>
                        <Badge variant="secondary" className="bg-blue-100 text-blue-700">HOMEM</Badge>
                      </TableHead>
                      <TableHead className="text-center" colSpan={2}>
                        <Badge variant="secondary" className="bg-pink-100 text-pink-700">MULHER</Badge>
                      </TableHead>
                    </TableRow>
                    <TableRow>
                      <TableHead></TableHead>
                      <TableHead className="text-center text-xs">Mínimo</TableHead>
                      <TableHead className="text-center text-xs">Ideal</TableHead>
                      <TableHead className="text-center text-xs">Mínimo</TableHead>
                      <TableHead className="text-center text-xs">Ideal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gripStrengthData.map((row) => (
                      <TableRow key={row.age}>
                        <TableCell className="font-medium text-center">{row.age}</TableCell>
                        <TableCell className="text-center font-mono text-sm">{row.maleMin.toFixed(1)}</TableCell>
                        <TableCell className="text-center font-mono text-sm font-semibold text-green-600">{row.maleIdeal.toFixed(1)}</TableCell>
                        <TableCell className="text-center font-mono text-sm">{row.femaleMin.toFixed(1)}</TableCell>
                        <TableCell className="text-center font-mono text-sm font-semibold text-green-600">{row.femaleIdeal.toFixed(1)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Fórmula: ((Ideal - Encontrado) / (Ideal - Mínimo)) × 100 = % Deficiência | Abaixo do mínimo = 100% deficiência
              </p>
            </div>

            {/* Mobilidade Articular */}
            <div>
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                  Mobilidade Articular (Sentar e Alcançar)
                </Badge>
                <span className="text-muted-foreground text-xs">(Referência: Yamamoto, K. et al. 2009)</span>
              </h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[180px]">Parâmetro</TableHead>
                    <TableHead className="text-center">Descrição</TableHead>
                    <TableHead className="text-center">Interpretação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium">J/M (Joelho-Maléolo)</TableCell>
                    <TableCell className="text-center text-sm">
                      Distância individual do joelho ao maléolo
                    </TableCell>
                    <TableCell className="text-center text-xs text-muted-foreground">
                      Referência máxima (100% déficit)
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">MOB AP (Déficit)</TableCell>
                    <TableCell className="text-center text-sm">
                      Distância que falta para alcançar os pés
                    </TableCell>
                    <TableCell className="text-center text-xs text-muted-foreground">
                      0 cm = sem deficiência
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              <p className="text-xs text-muted-foreground mt-2">
                Fórmula: (MOB AP / J/M) × 100 = % Deficiência | Ex: Se J/M = 40cm e MOB AP = 40cm → 100% deficiência
              </p>
            </div>

            {/* CIF Classification */}
            <div>
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                  Classificação CIF/OMS
                </Badge>
              </h4>
              <div className="grid grid-cols-5 gap-2 text-center text-xs">
                <div className="p-2 rounded bg-green-100 text-green-800">
                  <div className="font-semibold">0-4%</div>
                  <div>NENHUMA</div>
                </div>
                <div className="p-2 rounded bg-yellow-100 text-yellow-800">
                  <div className="font-semibold">5-24%</div>
                  <div>LEVE</div>
                </div>
                <div className="p-2 rounded bg-orange-100 text-orange-800">
                  <div className="font-semibold">25-49%</div>
                  <div>MODERADA</div>
                </div>
                <div className="p-2 rounded bg-red-100 text-red-800">
                  <div className="font-semibold">50-95%</div>
                  <div>GRAVE</div>
                </div>
                <div className="p-2 rounded bg-red-200 text-red-900">
                  <div className="font-semibold">96-100%</div>
                  <div>COMPLETA</div>
                </div>
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}