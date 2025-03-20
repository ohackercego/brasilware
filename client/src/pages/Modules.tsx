import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "@/providers/I18nProvider";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { 
  Loader2, 
  FileUp, 
  Play, 
  Trash2, 
  LinkIcon, 
  FileCode, 
  Info, 
  InboxIcon 
} from "lucide-react";

interface Module {
  id: number;
  name: string;
  description: string;
  content: string;
  createdAt: string;
}

export default function Modules() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // State
  const [installMethod, setInstallMethod] = useState<"file" | "url">("file");
  const [newModule, setNewModule] = useState({
    name: "",
    description: "",
  });
  const [moduleUrl, setModuleUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [currentModuleContent, setCurrentModuleContent] = useState("");
  const [currentModuleName, setCurrentModuleName] = useState("");

  // Fetch modules
  const { data: modules, isLoading } = useQuery<Module[]>({
    queryKey: ["/api/modules"],
  });

  // Mutations
  const uploadModuleMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      // O apiRequest já faz o parse do JSON para nós
      return apiRequest("POST", "/api/modules/upload", undefined, formData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/modules"] });
      toast({
        title: t("modules.uploadSuccess"),
        description: t("modules.moduleInstalled"),
      });
      resetForm();
    },
    onError: (error) => {
      console.error("Erro no upload de módulo:", error);
      toast({
        title: t("modules.uploadError"),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const uploadFromUrlMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; url: string }) => {
      // O apiRequest já faz o parse do JSON para nós
      return apiRequest("POST", "/api/modules/url", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/modules"] });
      toast({
        title: t("modules.uploadSuccess"),
        description: t("modules.moduleInstalled"),
      });
      resetForm();
    },
    onError: (error) => {
      console.error("Erro no upload de módulo por URL:", error);
      toast({
        title: t("modules.uploadError"),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteModuleMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/modules/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/modules"] });
      toast({
        title: t("modules.deleteSuccess"),
        description: t("modules.moduleRemoved"),
      });
    },
    onError: (error) => {
      toast({
        title: t("modules.deleteError"),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Handlers
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setNewModule({ ...newModule, [name]: value });
  };

  const resetForm = () => {
    setNewModule({ name: "", description: "" });
    setModuleUrl("");
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const installModule = () => {
    if (!newModule.name) {
      toast({
        title: t("modules.validationError"),
        description: t("modules.nameRequired"),
        variant: "destructive",
      });
      return;
    }

    if (installMethod === "file") {
      if (!selectedFile) {
        toast({
          title: t("modules.validationError"),
          description: t("modules.fileRequired"),
          variant: "destructive",
        });
        return;
      }

      const formData = new FormData();
      formData.append("name", newModule.name);
      formData.append("description", newModule.description || "");
      formData.append("file", selectedFile);

      uploadModuleMutation.mutate(formData);
    } else {
      if (!moduleUrl) {
        toast({
          title: t("modules.validationError"),
          description: t("modules.urlRequired"),
          variant: "destructive",
        });
        return;
      }

      uploadFromUrlMutation.mutate({
        name: newModule.name,
        description: newModule.description,
        url: moduleUrl,
      });
    }
  };

  const executeModule = (module: Module) => {
    setCurrentModuleName(module.name);
    setCurrentModuleContent(module.content);
    setModalOpen(true);
  };

  const removeModule = (id: number) => {
    if (window.confirm(t("modules.confirmDelete"))) {
      deleteModuleMutation.mutate(id);
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">{t("modules.title")}</h1>
      
      <div className="grid md:grid-cols-2 gap-8 mb-10">
        <Card>
          <CardContent className="p-6">
            <h2 className="text-xl font-semibold mb-6">{t("modules.installNew")}</h2>
            
            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="module-name">{t("modules.name")}</Label>
                <Input
                  id="module-name"
                  name="name"
                  value={newModule.name}
                  onChange={handleInputChange}
                  placeholder={t("modules.namePlaceholder")}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="module-desc">{t("modules.description")}</Label>
                <Textarea
                  id="module-desc"
                  name="description"
                  value={newModule.description}
                  onChange={handleInputChange}
                  placeholder={t("modules.descriptionPlaceholder")}
                  rows={3}
                />
              </div>
              
              <div className="space-y-4">
                <RadioGroup 
                  value={installMethod} 
                  onValueChange={(value) => setInstallMethod(value as "file" | "url")}
                  className="flex space-x-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="file" id="install-file" />
                    <Label htmlFor="install-file">{t("modules.file")}</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="url" id="install-url" />
                    <Label htmlFor="install-url">{t("modules.url")}</Label>
                  </div>
                </RadioGroup>
                
                {installMethod === "file" ? (
                  <div className="space-y-2">
                    <Label htmlFor="module-file">{t("modules.htmlFile")}</Label>
                    <div className="border-2 border-dashed rounded-md p-6 flex flex-col items-center justify-center bg-muted/30">
                      <FileCode className="h-10 w-10 text-muted-foreground mb-2" />
                      <div className="flex items-center text-sm">
                        <Label 
                          htmlFor="file-upload" 
                          className="relative cursor-pointer text-primary hover:text-primary/90 focus-within:outline-none"
                        >
                          <span>{t("modules.selectFile")}</span>
                          <Input
                            id="file-upload"
                            ref={fileInputRef}
                            type="file"
                            accept=".html"
                            className="sr-only"
                            onChange={handleFileUpload}
                          />
                        </Label>
                        <span className="pl-1 text-muted-foreground">{t("modules.orDragAndDrop")}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{t("modules.onlyHtml")}</p>
                      {selectedFile && (
                        <p className="text-sm text-primary mt-2">{selectedFile.name}</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="module-url">{t("modules.moduleUrl")}</Label>
                    <Input
                      id="module-url"
                      type="url"
                      value={moduleUrl}
                      onChange={(e) => setModuleUrl(e.target.value)}
                      placeholder={t("modules.urlPlaceholder")}
                    />
                  </div>
                )}
              </div>
              
              <Button 
                className="w-full" 
                onClick={installModule}
                disabled={uploadModuleMutation.isPending || uploadFromUrlMutation.isPending}
              >
                {(uploadModuleMutation.isPending || uploadFromUrlMutation.isPending) && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {t("modules.installModule")}
              </Button>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <h2 className="text-xl font-semibold mb-4">{t("modules.information")}</h2>
            <p className="mb-6 text-muted-foreground">
              {t("modules.informationDescription")}
            </p>
            
            <Alert className="mb-6">
              <Info className="h-4 w-4" />
              <AlertTitle>{t("modules.tip")}</AlertTitle>
              <AlertDescription>
                {t("modules.tipDescription")}
              </AlertDescription>
            </Alert>
            
            <h3 className="font-semibold mb-2">{t("modules.examples")}</h3>
            <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
              <li>{t("modules.example1")}</li>
              <li>{t("modules.example2")}</li>
              <li>{t("modules.example3")}</li>
              <li>{t("modules.example4")}</li>
              <li>{t("modules.example5")}</li>
            </ul>
          </CardContent>
        </Card>
      </div>
      
      <h2 className="text-2xl font-bold mb-4">{t("modules.installed")}</h2>
      
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : modules && modules.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="flex flex-col items-center">
            <InboxIcon className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-lg font-medium">{t("modules.noModules")}</p>
            <p className="text-muted-foreground mt-1">{t("modules.installToStart")}</p>
          </div>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules?.map((module) => (
            <Card key={module.id} className="overflow-hidden">
              <CardContent className="p-5">
                <div className="flex justify-between items-start">
                  <h3 className="text-lg font-semibold">{module.name}</h3>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-800/20 dark:text-green-300">
                    {t("modules.installed")}
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{module.description}</p>
                <div className="mt-4 flex justify-between">
                  <Button 
                    size="sm" 
                    onClick={() => executeModule(module)}
                    className="flex items-center"
                  >
                    <Play className="mr-1 h-4 w-4" /> {t("modules.execute")}
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => removeModule(module.id)}
                    className="flex items-center text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                  >
                    <Trash2 className="mr-1 h-4 w-4" /> {t("modules.remove")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      
      {/* Module execution dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>{currentModuleName}</DialogTitle>
            <DialogDescription>
              {t("modules.moduleContent")}
            </DialogDescription>
          </DialogHeader>
          
          <div className="h-[500px] overflow-auto border rounded-md bg-white dark:bg-gray-950 relative">
            <iframe
              srcDoc={currentModuleContent}
              title={currentModuleName}
              className="w-full h-full border-none"
              sandbox="allow-scripts allow-forms allow-same-origin allow-popups allow-modals allow-downloads allow-top-navigation allow-pointer-lock"
              referrerPolicy="no-referrer"
            />
          </div>
          
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("common.close")}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
