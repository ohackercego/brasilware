import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "@/providers/I18nProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2, SunIcon, MoonIcon, Info, Key } from "lucide-react";

interface SettingsData {
  theme: "light" | "dark";
  language: "pt-BR" | "en-US" | "es-ES";
  apiKey?: string;
}

interface ServerSettings {
  theme: "light" | "dark";
  language: "pt-BR" | "en-US" | "es-ES";
  apiKey?: string;
  id: number;
}

export default function Settings() {
  const { t, changeLanguage } = useTranslation();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  // Local settings state
  const [settings, setSettings] = useState<SettingsData>({
    theme: "light",
    language: "pt-BR",
    apiKey: ""
  });

  // Fetch settings
  const { data: serverSettings, isLoading } = useQuery<ServerSettings>({
    queryKey: ["/api/settings"],
  });
  
  // Update settings when server data is loaded
  useEffect(() => {
    if (serverSettings) {
      setSettings({
        theme: serverSettings.theme || "light",
        language: serverSettings.language || "pt-BR",
        apiKey: serverSettings.apiKey || ""
      });
    }
  }, [serverSettings]);

  // Update settings mutation
  const updateSettingsMutation = useMutation({
    mutationFn: async (data: SettingsData) => {
      return apiRequest("PUT", "/api/settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: t("settings.updateSuccess"),
        description: t("settings.settingsSaved"),
      });
    },
    onError: (error) => {
      toast({
        title: t("settings.updateError"),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    // Sync theme with the theme provider
    if (settings.theme) {
      setTheme(settings.theme);
    }
    
    // Sync language with the i18n provider
    if (settings.language) {
      changeLanguage(settings.language);
    }
  }, [settings.theme, settings.language, setTheme, changeLanguage]);

  // Handlers
  const toggleDarkMode = () => {
    const newTheme = settings.theme === "dark" ? "light" : "dark";
    setSettings({...settings, theme: newTheme});
    updateSettingsMutation.mutate({...settings, theme: newTheme});
  };
  
  const changeAppLanguage = (newLanguage: "pt-BR" | "en-US" | "es-ES") => {
    setSettings({...settings, language: newLanguage});
    updateSettingsMutation.mutate({...settings, language: newLanguage});
  };
  
  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSettings({...settings, apiKey: e.target.value});
  };
  
  const saveApiKey = () => {
    updateSettingsMutation.mutate(settings);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[300px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">{t("settings.title")}</h1>

      {/* Interface Settings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
        {/* Theme Card */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                {settings.theme === "dark" ? <MoonIcon className="h-5 w-5" /> : <SunIcon className="h-5 w-5" />}
                <h2 className="text-xl font-semibold">{t("settings.theme")}</h2>
              </div>
              <div className="flex items-center space-x-2">
                <Label htmlFor="dark-mode">{t("settings.darkMode")}</Label>
                <Switch
                  id="dark-mode"
                  checked={settings.theme === "dark"}
                  onCheckedChange={toggleDarkMode}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Language Card */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <Info className="h-5 w-5" />
              <h2 className="text-xl font-semibold">{t("settings.language")}</h2>
            </div>
            <Select value={settings.language} onValueChange={(value) => changeAppLanguage(value as any)}>
              <SelectTrigger>
                <SelectValue placeholder={t("settings.selectLanguage")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pt-BR">Português (Brasil)</SelectItem>
                <SelectItem value="en-US">English (US)</SelectItem>
                <SelectItem value="es-ES">Español</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </div>

      {/* API Settings */}
      <h2 className="text-2xl font-bold mb-4">{t("settings.apiSettings")}</h2>
      <div className="grid grid-cols-1 gap-6 mb-10">
        {/* API Key Card */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-4">
              <Key className="h-5 w-5" />
              <h2 className="text-xl font-semibold">{t("settings.apiKey")}</h2>
            </div>
            <div className="space-y-4">
              <div className="flex items-center">
                <Input 
                  type="password" 
                  value={settings.apiKey || ''} 
                  onChange={handleApiKeyChange}
                  placeholder={t("settings.enterApiKey")} 
                />
                <Button onClick={saveApiKey} className="ml-2">
                  {t("settings.save")}
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                {t("settings.apiKeyDescription")}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}