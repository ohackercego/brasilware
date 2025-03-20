import { 
  modules, settings, pdfReports,
  type Module, type InsertModule,
  type Settings, type InsertSettings,
  type PdfReport, type InsertPdfReport
} from "@shared/schema";
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Storage interface
export interface IStorage {
  // Module methods
  getModules(): Promise<Module[]>;
  getModule(id: number): Promise<Module | undefined>;
  createModule(module: InsertModule): Promise<Module>;
  deleteModule(id: number): Promise<boolean>;
  
  // PDF Report methods
  getPdfReports(): Promise<PdfReport[]>;
  getPdfReport(id: number): Promise<PdfReport | undefined>;
  createPdfReport(report: InsertPdfReport): Promise<PdfReport>;
  deletePdfReport(id: number): Promise<boolean>;
  
  // Settings methods
  getSettings(): Promise<Settings | undefined>;
  updateSettings(settings: InsertSettings): Promise<Settings>;
}

export class MemStorage implements IStorage {
  private moduleStore: Map<number, Module>;
  private pdfReportStore: Map<number, PdfReport>;
  private settingsStore: Settings | undefined;
  private currentModuleId: number;
  private currentReportId: number;
  private initialized: boolean = false;

  constructor() {
    this.moduleStore = new Map();
    this.pdfReportStore = new Map();
    this.currentModuleId = 1;
    this.currentReportId = 1;
    
    // Initialize with default settings
    this.settingsStore = {
      id: 1,
      theme: "light",
      language: "pt-BR",
      apiKey: null
    };

    // Load data from filesystem if available
    this.loadFromDisk();
    
    // Verificar se já existem módulos ou criar amostras apenas na primeira inicialização
    // Se houver módulos ou se o arquivo de inicialização existir, não criar módulos de amostra
    try {
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = path.dirname(__filename);
      const initFlagPath = path.join(__dirname, '../.data/initialized.flag');
      
      // Se já temos módulos ou o arquivo de flag existe, marcamos como inicializado
      if (this.moduleStore.size > 0 || fs.existsSync(initFlagPath)) {
        this.initialized = true;
      }
      
      // Verificar se já foi inicializado, se não, apenas criar a flag
      if (!this.initialized) {
        // Nenhum módulo padrão será criado
        
        // Criar o diretório .data se ainda não existir
        const storagePath = path.join(__dirname, '../.data');
        if (!fs.existsSync(storagePath)) {
          fs.mkdirSync(storagePath, { recursive: true });
        }
        
        // Criar arquivo de flag para indicar que já inicializamos
        fs.writeFileSync(initFlagPath, new Date().toISOString());
        
        this.initialized = true;
      }
    } catch (error) {
      console.error('Error during initialization:', error);
    }
  }
  
  // Load data from disk
  private loadFromDisk() {
    try {
      // Get the directory of the current module
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = path.dirname(__filename);
      
      // Set up storage paths
      const storagePath = path.join(__dirname, '../.data');
      const modulesPath = path.join(storagePath, 'modules.json');
      const pdfReportsPath = path.join(storagePath, 'pdf_reports.json');
      const settingsPath = path.join(storagePath, 'settings.json');
      
      // Create storage directory if it doesn't exist
      if (!fs.existsSync(storagePath)) {
        fs.mkdirSync(storagePath, { recursive: true });
      }
      
      // Load modules
      if (fs.existsSync(modulesPath)) {
        const modulesData = JSON.parse(fs.readFileSync(modulesPath, 'utf8'));
        
        // Load module data
        let maxId = 0;
        modulesData.forEach((module: Module) => {
          // Convert date string back to Date object
          module.createdAt = new Date(module.createdAt);
          this.moduleStore.set(module.id, module);
          
          // Keep track of the maximum ID
          if (module.id > maxId) {
            maxId = module.id;
          }
        });
        
        // Set current ID to be one more than the maximum
        if (maxId > 0) {
          this.currentModuleId = maxId + 1;
          this.initialized = true;
        }
      }
      
      // Load PDF reports
      if (fs.existsSync(pdfReportsPath)) {
        const pdfReportsData = JSON.parse(fs.readFileSync(pdfReportsPath, 'utf8'));
        
        let maxId = 0;
        pdfReportsData.forEach((report: PdfReport) => {
          // Convert date string back to Date object
          report.createdAt = new Date(report.createdAt);
          this.pdfReportStore.set(report.id, report);
          
          // Keep track of the maximum ID
          if (report.id > maxId) {
            maxId = report.id;
          }
        });
        
        // Set current ID to be one more than the maximum
        if (maxId > 0) {
          this.currentReportId = maxId + 1;
        }
      }
      
      // Load settings
      if (fs.existsSync(settingsPath)) {
        this.settingsStore = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      }
    } catch (error) {
      console.error('Error loading data from disk:', error);
    }
  }
  
  // Save data to disk
  private saveToDisk() {
    try {
      // Get the directory of the current module
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = path.dirname(__filename);
      
      // Set up storage paths
      const storagePath = path.join(__dirname, '../.data');
      const modulesPath = path.join(storagePath, 'modules.json');
      const pdfReportsPath = path.join(storagePath, 'pdf_reports.json');
      const settingsPath = path.join(storagePath, 'settings.json');
      
      // Create storage directory if it doesn't exist
      if (!fs.existsSync(storagePath)) {
        fs.mkdirSync(storagePath, { recursive: true });
      }
      
      // Save modules
      fs.writeFileSync(modulesPath, JSON.stringify(Array.from(this.moduleStore.values()), null, 2));
      
      // Save PDF reports
      fs.writeFileSync(pdfReportsPath, JSON.stringify(Array.from(this.pdfReportStore.values()), null, 2));
      
      // Save settings
      if (this.settingsStore) {
        fs.writeFileSync(settingsPath, JSON.stringify(this.settingsStore, null, 2));
      }
    } catch (error) {
      console.error('Error saving data to disk:', error);
    }
  }

  // Module methods
  async getModules(): Promise<Module[]> {
    return Array.from(this.moduleStore.values());
  }

  async getModule(id: number): Promise<Module | undefined> {
    return this.moduleStore.get(id);
  }

  async createModule(module: InsertModule): Promise<Module> {
    const id = this.currentModuleId++;
    const newModule: Module = {
      id,
      name: module.name,
      content: module.content,
      description: module.description ?? null,
      createdAt: new Date()
    };
    this.moduleStore.set(id, newModule);
    this.saveToDisk(); // Save changes to disk
    return newModule;
  }

  async deleteModule(id: number): Promise<boolean> {
    const deleted = this.moduleStore.delete(id);
    if (deleted) {
      this.saveToDisk(); // Save changes to disk
    }
    return deleted;
  }

  // PDF Report methods
  async getPdfReports(): Promise<PdfReport[]> {
    return Array.from(this.pdfReportStore.values());
  }

  async getPdfReport(id: number): Promise<PdfReport | undefined> {
    return this.pdfReportStore.get(id);
  }

  async createPdfReport(report: InsertPdfReport): Promise<PdfReport> {
    const id = this.currentReportId++;
    const newReport: PdfReport = {
      id,
      filename: report.filename,
      filepath: report.filepath,
      filesize: report.filesize,
      createdAt: new Date(),
      isMerged: report.isMerged || false,
      isAiGenerated: report.isAiGenerated || false,
      sourceIds: report.sourceIds || null,
      language: report.language || null
    };
    this.pdfReportStore.set(id, newReport);
    this.saveToDisk(); // Save changes to disk
    return newReport;
  }

  async deletePdfReport(id: number): Promise<boolean> {
    const deleted = this.pdfReportStore.delete(id);
    if (deleted) {
      this.saveToDisk(); // Save changes to disk
    }
    return deleted;
  }

  // Settings methods
  async getSettings(): Promise<Settings | undefined> {
    return this.settingsStore;
  }

  async updateSettings(newSettings: InsertSettings): Promise<Settings> {
    if (this.settingsStore) {
      this.settingsStore = {
        ...this.settingsStore,
        theme: newSettings.theme || this.settingsStore.theme,
        language: newSettings.language || this.settingsStore.language,
        apiKey: newSettings.apiKey !== undefined ? newSettings.apiKey : this.settingsStore.apiKey
      };
    } else {
      this.settingsStore = {
        id: 1,
        theme: newSettings.theme || "light",
        language: newSettings.language || "pt-BR",
        apiKey: newSettings.apiKey || null
      };
    }
    this.saveToDisk(); // Save changes to disk
    return this.settingsStore;
  }
}

// Export a single instance of storage
export const storage = new MemStorage();
