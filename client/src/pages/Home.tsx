import { useTranslation } from "@/providers/I18nProvider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Link } from "wouter";
import { 
  ShieldCheck, 
  FileStackIcon, 
  Settings, 
  ArrowRight, 
  ChevronRight
} from "lucide-react";

export default function Home() {
  const { t } = useTranslation();

  return (
    <div className="max-w-7xl mx-auto">
      <div className="text-center mb-16">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl mb-4">BrasilWare</h1>
        <p className="text-xl max-w-3xl mx-auto text-muted-foreground">
          {t("home.subtitle")}
        </p>
      </div>
      
      <div className="grid md:grid-cols-2 gap-12 items-center mb-16">
        <div>
          <h2 className="text-3xl font-bold mb-6">{t("home.mainFeature")}</h2>
          <p className="mb-4 text-muted-foreground">
            {t("home.description1")}
          </p>
          <p className="mb-8 text-muted-foreground">
            {t("home.description2")}
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href="/modules">
              <Button className="flex items-center">
                {t("home.exploreModules")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <a href="/docs" target="_blank" rel="noopener noreferrer">
              <Button variant="outline">{t("home.learnMore")}</Button>
            </a>
          </div>
        </div>
        <div className="rounded-lg overflow-hidden shadow-xl">
          <img 
            src="https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800&auto=format&fit=crop&q=80" 
            alt="Código de segurança" 
            className="w-full h-96 object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
        <Card className="p-6">
          <div className="flex items-center justify-center h-12 w-12 rounded-md bg-primary text-primary-foreground mb-4">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h3 className="text-xl font-semibold mb-3">{t("home.feature1Title")}</h3>
          <p className="text-muted-foreground">{t("home.feature1Desc")}</p>
        </Card>
        
        <Card className="p-6">
          <div className="flex items-center justify-center h-12 w-12 rounded-md bg-green-500 text-white mb-4">
            <FileStackIcon className="h-6 w-6" />
          </div>
          <h3 className="text-xl font-semibold mb-3">{t("home.feature2Title")}</h3>
          <p className="text-muted-foreground">{t("home.feature2Desc")}</p>
        </Card>
        
        <Card className="p-6">
          <div className="flex items-center justify-center h-12 w-12 rounded-md bg-amber-500 text-white mb-4">
            <Settings className="h-6 w-6" />
          </div>
          <h3 className="text-xl font-semibold mb-3">{t("home.feature3Title")}</h3>
          <p className="text-muted-foreground">{t("home.feature3Desc")}</p>
        </Card>
      </div>

      <div className="text-center mb-8 pb-8 border-b border-border">
        <h2 className="text-2xl font-bold mb-4">{t("home.getStarted")}</h2>
        <Link href="/modules">
          <Button className="flex items-center">
            {t("home.installModules")}
            <ChevronRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
