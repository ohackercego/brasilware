import { Switch, Route } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { I18nProvider } from "@/providers/I18nProvider";

// Pages
import Home from "@/pages/Home";
import Modules from "@/pages/Modules";
import MergeReports from "@/pages/MergeReports";
import Settings from "@/pages/Settings";
import NotFound from "@/pages/not-found";

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <div className="min-h-screen flex flex-col">
          <Header />
          <main className="flex-grow">
            <div className="container mx-auto px-4 py-8">
              <Switch>
                <Route path="/" component={Home} />
                <Route path="/modules" component={Modules} />
                <Route path="/merge-reports" component={MergeReports} />
                <Route path="/settings" component={Settings} />
                <Route component={NotFound} />
              </Switch>
            </div>
          </main>
          <Footer />
        </div>
        <Toaster />
      </I18nProvider>
    </QueryClientProvider>
  );
}

export default App;
