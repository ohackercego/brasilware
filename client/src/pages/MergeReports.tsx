import React, { useState, useRef, useEffect } from "react";

// Definição das variáveis globais para comunicação entre componentes
declare global {
  interface Window {
    setSelectedPdfId?: (id: number | null) => void;
    setDialogOpen?: (open: boolean) => void;
    startProgressSimulation?: () => void;
  }
}
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "@/providers/I18nProvider";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { 
  Loader2, 
  FileText, 
  Info, 
  Download,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Trash2,
  InboxIcon,
  Sparkles,
  Brain,
  AlertTriangle,
  FileSearch,
  FileOutput
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface PdfReport {
  id: number;
  filename: string;
  filepath: string;
  filesize: number;
  createdAt: string;
  isMerged?: boolean;
  sourceIds?: string | null;
}

interface PdfWithSelection extends PdfReport {
  selected: boolean;
}

// Componente para regenerar um relatório usando IA
interface RegenerateWithAIButtonProps {
  pdfId: number | null;
}

function RegenerateWithAIButton({ pdfId }: RegenerateWithAIButtonProps) {
  const { t } = useTranslation();
  
  // Referência ao componente principal MergeReports
  const setSelectedPdf = (id: number | null) => {
    // Usando variáveis do escopo do contexto (props drilling simulado)
    if (window.setSelectedPdfId && window.setDialogOpen && id) {
      window.setSelectedPdfId(id);
      window.setDialogOpen(true);
    }
  };
  
  return (
    <Button 
      variant="outline" 
      className="border-purple-200 hover:bg-purple-50 hover:text-purple-700 dark:border-purple-900 dark:hover:bg-purple-950/50"
      onClick={() => {
        if (pdfId) {
          setSelectedPdf(pdfId);
        }
      }}
      title="Regenerar com IA"
      aria-label="Regenerar com IA"
    >
      <Sparkles className="mr-1 h-4 w-4 text-purple-500" />
      {t("ai.regenerateWithAI")}
    </Button>
  );
}

export default function MergeReports() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // State
  const [pdfFiles, setPdfFiles] = useState<PdfWithSelection[]>([]);
  const [mergedPdfId, setMergedPdfId] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedPdfId, setSelectedPdfId] = useState<number | null>(null);
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);
  const [showProgress, setShowProgress] = useState(false);
  const [progress, setProgress] = useState(0);
  
  // Fetch PDF reports
  const { data: reports = [], isLoading } = useQuery<PdfReport[]>({
    queryKey: ["/api/pdfs"]
  });
  
  // Inicializa o estado apenas quando os reports mudam
  const prevReportsRef = useRef<number[]>([]);
  
  useEffect(() => {
    // Extrai apenas os IDs para comparação simples
    const currentReportIds = reports.map(r => r.id);
    const prevReportIds = prevReportsRef.current;
    
    // Função para verificar se as arrays são iguais
    const areArraysEqual = (a: number[], b: number[]) => {
      if (a.length !== b.length) return false;
      const sortedA = [...a].sort();
      const sortedB = [...b].sort();
      return sortedA.every((val, idx) => val === sortedB[idx]);
    };
    
    // Só atualiza se os IDs forem diferentes
    if (!areArraysEqual(currentReportIds, prevReportIds)) {
      if (reports && reports.length > 0) {
        // Preserva o estado "selected" de arquivos que já existiam
        setPdfFiles(reports.map(pdf => {
          const existingFile = pdfFiles.find(f => f.id === pdf.id);
          return existingFile 
            ? { ...pdf, selected: existingFile.selected } 
            : { ...pdf, selected: true };
        }));
      } else {
        setPdfFiles([]);
      }
      
      // Atualiza a referência
      prevReportsRef.current = currentReportIds;
    }
  }, [reports, pdfFiles]);

  // Upload PDF mutation
  const uploadPdfMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      // O apiRequest já faz o parse do JSON para nós
      return apiRequest("POST", "/api/pdfs/upload", undefined, formData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pdfs"] });
      toast({
        title: t("merge.uploadSuccess"),
        description: t("merge.pdfUploaded"),
      });
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    },
    onError: (error: Error) => {
      console.error("Erro no upload de PDF:", error);
      toast({
        title: t("merge.uploadError"),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Merge PDFs mutation
  const mergePdfsMutation = useMutation({
    mutationFn: async (data: { reportIds: number[], order: number[] }) => {
      try {
        // Verificar se todos os PDFs ainda existem
        const allPdfs = (await queryClient.fetchQuery({
          queryKey: ["/api/pdfs"], 
          staleTime: 0
        })) as PdfReport[];
        
        const allPdfsExist = data.reportIds.every(id => 
          allPdfs.some(pdf => pdf.id === id)
        );
        
        if (!allPdfsExist) {
          throw new Error(t("merge.pdfsMissing"));
        }
        
        // Realizar a operação de mesclagem
        const response = await apiRequest("POST", "/api/pdfs/merge", data);
        return await response;
      } catch (err) {
        console.error("Erro ao mesclar PDFs:", err);
        throw err instanceof Error ? err : new Error(String(err));
      }
    },
    onSuccess: (data) => {
      if (data && data.id) {
        setMergedPdfId(data.id);
        queryClient.invalidateQueries({ queryKey: ["/api/pdfs"] });
        toast({
          title: t("merge.mergeSuccess"),
          description: t("merge.pdfsMerged"),
        });
      } else {
        toast({
          title: t("merge.mergeError"),
          description: t("merge.invalidResponse"),
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: t("merge.mergeError"),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete PDF mutation
  const deletePdfMutation = useMutation({
    mutationFn: async (id: number) => {
      try {
        // Verificar se o PDF ainda existe
        const allPdfs = (await queryClient.fetchQuery({
          queryKey: ["/api/pdfs"], 
          staleTime: 0
        })) as PdfReport[];
        
        const pdfExists = allPdfs.some(pdf => pdf.id === id);
        
        if (!pdfExists) {
          // Se o PDF não existir mais, apenas atualizamos o cache e retornamos
          queryClient.invalidateQueries({ queryKey: ["/api/pdfs"] });
          throw new Error(t("merge.pdfNotFound"));
        }
        
        return apiRequest("DELETE", `/api/pdfs/${id}`);
      } catch (err) {
        console.error("Erro ao excluir PDF:", err);
        throw err instanceof Error ? err : new Error(String(err));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pdfs"] });
      toast({
        title: t("merge.deleteSuccess"),
        description: t("merge.pdfDeleted"),
      });
    },
    onError: (error: Error) => {
      // Se for um erro de "não encontrado", apenas atualizamos a interface
      if (error.message.includes("not found") || error.message.includes("não encontrado")) {
        queryClient.invalidateQueries({ queryKey: ["/api/pdfs"] });
        // Não exibimos mensagem de erro, apenas atualizamos a lista
      } else {
        toast({
          title: t("merge.deleteError"),
          description: error.message,
          variant: "destructive",
        });
      }
    },
  });

  // Handlers
  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const formData = new FormData();
      
      for (let i = 0; i < e.target.files.length; i++) {
        formData.append("files", e.target.files[i]);
      }
      
      uploadPdfMutation.mutate(formData);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const formData = new FormData();
      
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        if (e.dataTransfer.files[i].type === "application/pdf") {
          formData.append("files", e.dataTransfer.files[i]);
        }
      }
      
      uploadPdfMutation.mutate(formData);
    }
  };

  const togglePdfSelection = (id: number) => {
    setPdfFiles(prevFiles => 
      prevFiles.map(file => 
        file.id === id ? { ...file, selected: !file.selected } : file
      )
    );
  };

  const moveFile = (index: number, direction: "up" | "down") => {
    if (
      (direction === "up" && index === 0) || 
      (direction === "down" && index === pdfFiles.filter(pdf => !pdf.isMerged).length - 1)
    ) {
      return;
    }
    
    setPdfFiles(prevFiles => {
      const newFiles = [...prevFiles];
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      
      [newFiles[index], newFiles[targetIndex]] = [newFiles[targetIndex], newFiles[index]];
      
      return newFiles;
    });
  };

  const removePdf = (id: number) => {
    if (window.confirm(t("merge.confirmDelete"))) {
      deletePdfMutation.mutate(id);
    }
  };

  const mergePdfs = () => {
    const selectedPdfs = pdfFiles.filter(pdf => pdf.selected && !pdf.isMerged);
    
    if (selectedPdfs.length < 2) {
      toast({
        title: t("merge.validationError"),
        description: t("merge.needTwoPdfs"),
        variant: "destructive",
      });
      return;
    }
    
    const reportIds = selectedPdfs.map(pdf => pdf.id);
    const order = selectedPdfs.map((_, index) => index);
    
    mergePdfsMutation.mutate({ reportIds, order });
  };

  const downloadMergedPdf = () => {
    if (mergedPdfId) {
      window.open(`/api/pdfs/download/${mergedPdfId}`, '_blank');
    }
  };

  // Função para baixar um PDF específico
  const downloadPdf = (id: number) => {
    window.open(`/api/pdfs/download/${id}`, '_blank');
  };
  
  // Funções para simulação de progresso
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  const startProgressSimulation = () => {
    setProgress(0);
    setShowProgress(true);
    
    let progressValue = 0;
    progressIntervalRef.current = setInterval(() => {
      progressValue += 5;
      setProgress(Math.min(progressValue, 95)); // Mantém em 95% até concluir
      
      if (progressValue >= 100) {
        if (progressIntervalRef.current) {
          clearInterval(progressIntervalRef.current);
          progressIntervalRef.current = null;
        }
      }
    }, 300);
  };
  
  const completeProgressSimulation = () => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    setProgress(100);
    // Não fecha o modal automaticamente, pois temos o botão de download
    // Garantir que o botão de download apareça
    setTimeout(() => {
      if (selectedPdfId) {
        console.log("Pronto para download do PDF:", selectedPdfId);
      }
    }, 500);
  };
  
  const cancelProgressSimulation = () => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    setShowProgress(false);
  };
  
  // Limpar o intervalo quando o componente for desmontado
  useEffect(() => {
    // Expor as funções para o componente RegenerateWithAIButton
    window.setSelectedPdfId = setSelectedPdfId;
    window.setDialogOpen = setDialogOpen;
    window.startProgressSimulation = startProgressSimulation;
    
    return () => {
      // Limpar recursos
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      
      // Remover funções do objeto window
      window.setSelectedPdfId = undefined;
      window.setDialogOpen = undefined;
      window.startProgressSimulation = undefined;
    };
  }, []);

  // Filtra PDFs mesclados para histórico
  const mergedPdfs = pdfFiles.filter(pdf => pdf.isMerged);

  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">{t("merge.title")}</h1>
      
      <div className="grid md:grid-cols-2 gap-8 mb-10">
        <Card>
          <CardContent className="p-6">
            <h2 className="text-xl font-semibold mb-6">{t("merge.addPdfs")}</h2>
            
            <div 
              className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md transition-colors duration-300 ${
                isDragging ? 'border-primary bg-primary/5' : 'border-border bg-muted/30'
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              aria-label="Área para arrastar e soltar arquivos PDF"
              role="region"
            >
              <div className="space-y-2 text-center">
                <FileText className="mx-auto h-12 w-12 text-muted-foreground" />
                <div className="flex text-sm justify-center">
                  <Label 
                    htmlFor="pdf-upload" 
                    className="relative cursor-pointer text-primary hover:text-primary/90 focus-within:outline-none"
                  >
                    <span>{t("merge.selectPdfFiles")}</span>
                    <input
                      id="pdf-upload"
                      ref={fileInputRef}
                      name="pdf-upload"
                      type="file"
                      accept=".pdf"
                      multiple
                      className="sr-only"
                      onChange={handlePdfUpload}
                    />
                  </Label>
                </div>
                <p className="text-xs text-muted-foreground">{t("merge.dragAndDrop")}</p>
              </div>
            </div>
            
            {pdfFiles.filter(pdf => !pdf.isMerged).length > 0 && (
              <div className="mt-6">
                <h3 className="font-medium mb-3">{t("merge.selectedFiles")}</h3>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                  {pdfFiles
                    .filter(pdf => !pdf.isMerged)
                    .map((file, index) => (
                      <div 
                        key={file.id} 
                        className="flex items-center justify-between p-3 border rounded-md bg-muted/30"
                      >
                        <div className="flex items-center">
                          <Checkbox 
                            id={`pdf-select-${file.id}`}
                            checked={file.selected}
                            onCheckedChange={() => togglePdfSelection(file.id)}
                          />
                          <Label 
                            htmlFor={`pdf-select-${file.id}`} 
                            className="ml-3 block text-sm font-medium"
                          >
                            {file.filename}
                          </Label>
                        </div>
                        <div className="flex space-x-2">
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            onClick={() => moveFile(index, "up")}
                            disabled={index === 0}
                            className="h-7 w-7"
                            title={t("merge.moveUp")}
                            aria-label={t("merge.moveUp")}
                          >
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            onClick={() => moveFile(index, "down")}
                            disabled={index === pdfFiles.filter(pdf => !pdf.isMerged).length - 1}
                            className="h-7 w-7"
                            title={t("merge.moveDown")}
                            aria-label={t("merge.moveDown")}
                          >
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            onClick={() => removePdf(file.id)}
                            className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                            title={t("merge.delete")}
                            aria-label={t("merge.delete")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
            
            <Button
              className="w-full mt-6"
              onClick={mergePdfs}
              disabled={pdfFiles.filter(pdf => pdf.selected && !pdf.isMerged).length < 2 || mergePdfsMutation.isPending}
            >
              {mergePdfsMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t("merge.mergePdfs")}
            </Button>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <h2 className="text-xl font-semibold mb-4">{t("merge.aboutMerging")}</h2>
            <p className="mb-6 text-muted-foreground">
              {t("merge.aboutDescription")}
            </p>
            
            <Alert className="mb-6">
              <Info className="h-4 w-4" />
              <AlertTitle>{t("merge.tips")}</AlertTitle>
              <AlertDescription>
                <ul className="list-disc pl-5 space-y-1">
                  <li>{t("merge.tip1")}</li>
                  <li>{t("merge.tip2")}</li>
                  <li>{t("merge.tip3")}</li>
                  <li>{t("merge.tip4")}</li>
                </ul>
              </AlertDescription>
            </Alert>
            
            {mergedPdfId ? (
              <Alert className="mb-6 bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900">
                <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                <AlertTitle className="text-green-800 dark:text-green-400">{t("merge.mergeComplete")}</AlertTitle>
                <AlertDescription className="text-green-700 dark:text-green-300">
                  {t("merge.pdfReady")}
                  <div className="mt-4 flex flex-col sm:flex-row gap-3">
                    <Button 
                      onClick={downloadMergedPdf} 
                      className="bg-green-600 hover:bg-green-700 text-white"
                    >
                      <Download className="mr-2 h-4 w-4" /> {t("merge.downloadPdf")}
                    </Button>
                    
                    <RegenerateWithAIButton pdfId={mergedPdfId} />
                  </div>
                </AlertDescription>
              </Alert>
            ) : (
              !mergedPdfId && pdfFiles.length === 0 && (
                <div className="mt-8">
                  <h3 className="font-semibold mb-2">{t("merge.useCases")}</h3>
                  <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                    <li>{t("merge.useCase1")}</li>
                    <li>{t("merge.useCase2")}</li>
                    <li>{t("merge.useCase3")}</li>
                    <li>{t("merge.useCase4")}</li>
                  </ul>
                </div>
              )
            )}
            
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <span className="sr-only">Carregando...</span>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Histórico de PDFs mesclados */}
      {mergedPdfs.length > 0 && (
        <Card className="mb-10">
          <CardContent className="p-6">
            <h2 className="text-xl font-semibold mb-4">{t("merge.mergedHistory")}</h2>
            <p className="mb-4 text-muted-foreground">
              {t("merge.mergedHistoryDescription")}
            </p>
            
            <div className="space-y-4">
              {mergedPdfs.map(pdf => (
                <div key={pdf.id} className="flex items-center justify-between p-4 border rounded-md bg-muted/30">
                  <div className="flex-1">
                    <h3 className="font-medium text-sm">{pdf.filename}</h3>
                    <p className="text-xs text-muted-foreground">
                      {new Date(pdf.createdAt).toLocaleString()} · {(pdf.filesize / 1024).toFixed(2)} KB
                    </p>
                  </div>
                  <div className="flex space-x-2">
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => downloadPdf(pdf.id)}
                    >
                      <Download className="mr-1 h-4 w-4" />
                      {t("merge.downloadPdf")}
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      className="border-purple-200 hover:bg-purple-50 hover:text-purple-700 dark:border-purple-900 dark:hover:bg-purple-950/50"
                      onClick={() => {
                        setSelectedPdfId(pdf.id);
                        setDialogOpen(true);
                      }}
                      title={t("ai.regenerateWithAI")}
                      aria-label={t("ai.regenerateWithAI")}
                    >
                      <Sparkles className="mr-1 h-4 w-4 text-purple-500" />
                      {t("ai.regenerateWithAI")}
                    </Button>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      onClick={() => removePdf(pdf.id)}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      title={t("merge.delete")}
                      aria-label={t("merge.delete")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Modal de progresso */}
      <Dialog open={showProgress} onOpenChange={(open) => !open && cancelProgressSimulation()} modal>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Brain className="mr-2 h-5 w-5 text-purple-500 animate-pulse" />
              {t("ai.processingTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("ai.processingDescription")}
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-6">
            <div className="space-y-2">
              <Progress value={progress} className="h-2 w-full" />
              <p className="text-xs text-center text-muted-foreground">
                {Math.round(progress)}% {t("ai.processingStatus")}
              </p>
            </div>
            
            <div className="mt-6 space-y-4">
              <div className="flex items-center space-x-3 text-sm">
                <Brain className="h-5 w-5 text-purple-500" />
                <div>
                  <p className="font-medium">{t("ai.step1")}</p>
                  <p className="text-xs text-muted-foreground">{t("ai.step1Description")}</p>
                </div>
                {progress >= 25 && <CheckCircle2 className="ml-auto h-4 w-4 text-green-500" />}
              </div>
              
              <div className="flex items-center space-x-3 text-sm">
                <FileSearch className="h-5 w-5 text-blue-500" />
                <div>
                  <p className="font-medium">{t("ai.step2")}</p>
                  <p className="text-xs text-muted-foreground">{t("ai.step2Description")}</p>
                </div>
                {progress >= 50 && <CheckCircle2 className="ml-auto h-4 w-4 text-green-500" />}
              </div>
              
              <div className="flex items-center space-x-3 text-sm">
                <FileText className="h-5 w-5 text-amber-500" />
                <div>
                  <p className="font-medium">{t("ai.step3")}</p>
                  <p className="text-xs text-muted-foreground">{t("ai.step3Description")}</p>
                </div>
                {progress >= 75 && <CheckCircle2 className="ml-auto h-4 w-4 text-green-500" />}
              </div>
              
              <div className="flex items-center space-x-3 text-sm">
                <FileOutput className="h-5 w-5 text-green-500" />
                <div>
                  <p className="font-medium">{t("ai.step4")}</p>
                  <p className="text-xs text-muted-foreground">{t("ai.step4Description")}</p>
                </div>
                {progress >= 100 && <CheckCircle2 className="ml-auto h-4 w-4 text-green-500" />}
              </div>
            </div>
            
            {progress >= 100 && (
              <div className="mt-6 flex justify-center">
                <Button 
                  onClick={() => {
                    if (selectedPdfId) {
                      downloadPdf(selectedPdfId);
                    }
                    setShowProgress(false);
                  }} 
                  className="bg-green-600 hover:bg-green-700"
                >
                  <Download className="mr-2 h-4 w-4" />
                  {t("merge.downloadPdf")}
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Diálogo centralizado para regeneração com IA */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Brain className="mr-2 h-5 w-5 text-purple-500" />
              {t("ai.regeneratePdf")}
            </DialogTitle>
            <DialogDescription>
              {t("ai.regenerateDescription")}
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="dialog-language" className="text-left">
                {t("ai.selectLanguage")}
              </Label>
              <Input
                id="dialog-language"
                type="text"
                defaultValue="pt-BR"
                placeholder={t("ai.languagePlaceholder")}
                className="flex-1"
              />
              
              <div className="mt-3 flex items-start space-x-2">
                <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5" />
                <p className="text-xs text-muted-foreground">
                  {t("ai.apiKeyWarning")}
                </p>
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              className="w-full sm:w-auto"
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={async () => {
                if (selectedPdfId) {
                  try {
                    // Verificar se o PDF ainda existe
                    const allPdfs = (await queryClient.fetchQuery({
                      queryKey: ["/api/pdfs"], 
                      staleTime: 0
                    })) as PdfReport[];
                    
                    const pdfExists = allPdfs.some(pdf => pdf.id === selectedPdfId);
                    
                    if (!pdfExists) {
                      toast({
                        title: t("ai.regenerateError"),
                        description: "O PDF selecionado não existe mais",
                        variant: "destructive"
                      });
                      setDialogOpen(false);
                      return;
                    }
                    
                    // Iniciar simulação de progresso
                    setDialogOpen(false);
                    startProgressSimulation();
                    
                    // Fazer requisição para regenerar
                    // Pega o valor do campo de idioma do diálogo
                    const languageInput = document.getElementById('dialog-language') as HTMLInputElement;
                    const language = languageInput ? languageInput.value : "pt-BR";
                    
                    console.log("Regenerando PDF com idioma:", language);
                    const data = await apiRequest("POST", `/api/pdfs/${selectedPdfId}/regenerate`, { language });
                    
                    // Concluir o progresso
                    completeProgressSimulation();
                    
                    // Atualizar o ID do PDF selecionado para o novo PDF gerado pela IA
                    if (data && data.id) {
                      console.log("Novo PDF gerado com ID:", data.id);
                      setSelectedPdfId(data.id);
                    }
                    
                    queryClient.invalidateQueries({ queryKey: ["/api/pdfs"] });
                    toast({
                      title: t("ai.regenerateSuccess"),
                      description: t("ai.pdfRegenerated"),
                    });
                  } catch (error) {
                    // Cancelar o progresso
                    cancelProgressSimulation();
                    
                    console.error("Erro ao regenerar PDF:", error);
                    toast({
                      title: t("ai.regenerateError"),
                      description: error instanceof Error ? error.message : "Erro desconhecido",
                      variant: "destructive",
                    });
                  }
                }
              }}
              className="w-full sm:w-auto bg-purple-600 hover:bg-purple-700"
            >
              {t("ai.regenerate")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}