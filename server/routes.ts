import express, { type Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertModuleSchema, insertPdfReportSchema, settingsSchema } from "@shared/schema";
import multer from "multer";
import path from "path";
import fs from "fs";
import { PDFDocument } from "pdf-lib";
import { fileURLToPath } from "url";
import { generateAiReport, saveGeneratedReport } from "./ai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Setup upload directories
const uploadsDir = path.join(__dirname, "../uploads");
const modulesDir = path.join(uploadsDir, "modules");
const pdfsDir = path.join(uploadsDir, "pdfs");
const mergedDir = path.join(uploadsDir, "merged");

// Create directories if they don't exist
[uploadsDir, modulesDir, pdfsDir, mergedDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Set up multer for file uploads
const moduleUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, modulesDir);
    },
    filename: (req, file, cb) => {
      cb(null, `${Date.now()}-${file.originalname}`);
    }
  }),
  fileFilter: (req, file, cb) => {
    // Accept multiple MIME types for HTML files
    const validMimeTypes = ['text/html', 'application/octet-stream', 'text/plain'];
    const isHtml = validMimeTypes.includes(file.mimetype) || path.extname(file.originalname).toLowerCase() === '.html';
    
    if (isHtml) {
      cb(null, true);
    } else {
      cb(new Error('Only HTML files are allowed'));
    }
  }
});

const pdfUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, pdfsDir);
    },
    filename: (req, file, cb) => {
      cb(null, `${Date.now()}-${file.originalname}`);
    }
  }),
  fileFilter: (req, file, cb) => {
    // Accept multiple MIME types for PDF files
    const validMimeTypes = ['application/pdf', 'application/octet-stream', 'binary/octet-stream'];
    const isPdf = validMimeTypes.includes(file.mimetype) || path.extname(file.originalname).toLowerCase() === '.pdf';
    
    if (isPdf) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  }
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Servir a documentação como arquivos estáticos
  app.use('/docs', express.static(path.join(process.cwd(), "docs")));
  // API routes should be prefixed with /api
  
  // Module routes
  app.get("/api/modules", async (req: Request, res: Response) => {
    try {
      const modules = await storage.getModules();
      res.json(modules);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch modules" });
    }
  });

  app.get("/api/modules/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const module = await storage.getModule(id);
      
      if (!module) {
        return res.status(404).json({ message: "Module not found" });
      }
      
      res.json(module);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch module" });
    }
  });

  app.post("/api/modules/upload", moduleUpload.single('file'), async (req: Request, res: Response) => {
    try {
      const { name, description } = req.body;
      
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }
      
      // Read the HTML file content
      const filePath = req.file.path;
      const content = fs.readFileSync(filePath, 'utf8');
      
      const moduleData = {
        name,
        description,
        content
      };
      
      const validatedData = insertModuleSchema.parse(moduleData);
      const newModule = await storage.createModule(validatedData);
      
      res.status(201).json(newModule);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: "Failed to create module" });
      }
    }
  });

  app.post("/api/modules/url", async (req: Request, res: Response) => {
    try {
      const { name, description, url } = req.body;
      
      if (!url) {
        return res.status(400).json({ message: "URL is required" });
      }
      
      // Fetch content from URL
      const response = await fetch(url);
      if (!response.ok) {
        return res.status(400).json({ message: "Failed to fetch content from URL" });
      }
      
      const content = await response.text();
      
      const moduleData = {
        name,
        description,
        content
      };
      
      const validatedData = insertModuleSchema.parse(moduleData);
      const newModule = await storage.createModule(validatedData);
      
      res.status(201).json(newModule);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: "Failed to create module from URL" });
      }
    }
  });

  app.delete("/api/modules/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      
      // Get the module first to verify it exists
      const module = await storage.getModule(id);
      if (!module) {
        return res.status(404).json({ message: "Module not found" });
      }
      
      // Delete the module from storage
      const success = await storage.deleteModule(id);
      
      if (!success) {
        return res.status(500).json({ message: "Failed to delete module" });
      }
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting module:", error);
      res.status(500).json({ message: "Failed to delete module" });
    }
  });

  // PDF Report routes
  app.get("/api/pdfs", async (req: Request, res: Response) => {
    try {
      const reports = await storage.getPdfReports();
      res.json(reports);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch PDF reports" });
    }
  });

  app.post("/api/pdfs/upload", pdfUpload.array('files'), async (req: Request, res: Response) => {
    try {
      if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
        return res.status(400).json({ message: "No files uploaded" });
      }
      
      const files = req.files as Express.Multer.File[];
      const uploadedReports = [];
      
      for (const file of files) {
        const reportData = {
          filename: file.originalname,
          filepath: file.path,
          filesize: file.size
        };
        
        const validatedData = insertPdfReportSchema.parse(reportData);
        const newReport = await storage.createPdfReport(validatedData);
        uploadedReports.push(newReport);
      }
      
      res.status(201).json(uploadedReports);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: "Failed to upload PDF reports" });
      }
    }
  });

  app.post("/api/pdfs/merge", async (req: Request, res: Response) => {
    try {
      const { reportIds, order } = req.body;
      
      if (!reportIds || !Array.isArray(reportIds) || reportIds.length < 2) {
        return res.status(400).json({ message: "At least two PDF reports are required" });
      }
      
      // Get reports from storage
      const reportsPromises = reportIds.map(id => storage.getPdfReport(Number(id)));
      const reports = await Promise.all(reportsPromises);
      const validReports = reports.filter(report => report !== undefined) as typeof reports;
      
      if (validReports.length < 2) {
        return res.status(400).json({ message: "At least two valid PDF reports are required" });
      }
      
      // Sort reports based on the provided order
      let orderedReports = validReports;
      if (order && Array.isArray(order) && order.length === reportIds.length) {
        orderedReports = order.map(index => validReports[index]).filter(Boolean);
      }
      
      // Merge PDFs
      const mergedPdf = await PDFDocument.create();
      
      for (const report of orderedReports) {
        if (!report) continue;
        
        const pdfBytes = fs.readFileSync(report.filepath);
        const pdf = await PDFDocument.load(pdfBytes);
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach(page => mergedPdf.addPage(page));
      }
      
      // Save the merged PDF
      const mergedPdfBytes = await mergedPdf.save();
      const mergedFilename = `merged-${Date.now()}.pdf`;
      const mergedFilepath = path.join(mergedDir, mergedFilename);
      
      fs.writeFileSync(mergedFilepath, mergedPdfBytes);
      
      // Create a record for the merged PDF, including source PDF IDs
      const mergedReport = await storage.createPdfReport({
        filename: mergedFilename,
        filepath: mergedFilepath,
        filesize: mergedPdfBytes.length,
        isMerged: true,
        sourceIds: reportIds.join(',')
      });
      
      res.json(mergedReport);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: "Failed to merge PDF reports" });
      }
    }
  });

  app.get("/api/pdfs/download/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const report = await storage.getPdfReport(id);
      
      if (!report) {
        return res.status(404).json({ message: "PDF report not found" });
      }
      
      res.download(report.filepath, report.filename);
    } catch (error) {
      res.status(500).json({ message: "Failed to download PDF report" });
    }
  });

  app.delete("/api/pdfs/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const report = await storage.getPdfReport(id);
      
      if (!report) {
        return res.status(404).json({ message: "PDF report not found" });
      }
      
      // Delete the file
      fs.unlinkSync(report.filepath);
      
      // Delete from storage
      await storage.deletePdfReport(id);
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete PDF report" });
    }
  });

  // Settings routes
  app.get("/api/settings", async (req: Request, res: Response) => {
    try {
      const settings = await storage.getSettings();
      res.json(settings || {});
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.put("/api/settings", async (req: Request, res: Response) => {
    try {
      const { theme, language, apiKey } = req.body;
      
      const settingsData = {
        theme,
        language,
        apiKey
      };
      
      const validatedData = settingsSchema.parse(settingsData);
      const updatedSettings = await storage.updateSettings(validatedData);
      
      res.json(updatedSettings);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: "Failed to update settings" });
      }
    }
  });
  
  // Rotas de contagem de API foram removidas
  
  // AI report generation route
  app.post("/api/pdfs/:id/regenerate", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const { language = 'pt-BR' } = req.body;
      
      // Validar ID
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ message: "ID de PDF inválido" });
      }
      
      // Validar idioma
      if (!['pt-BR', 'en-US', 'es-ES'].includes(language)) {
        return res.status(400).json({ message: "Idioma não suportado" });
      }
      
      console.log(`Iniciando regeneração do PDF ${id} com idioma: ${language}`);
      
      // Get the report from storage
      const report = await storage.getPdfReport(id);
      
      if (!report) {
        console.error(`PDF com ID ${id} não encontrado`);
        return res.status(404).json({ message: "PDF report not found" });
      }
      
      console.log(`PDF encontrado: ${report.filename}, caminho: ${report.filepath}`);
      
      // Verificar se o arquivo existe
      if (!fs.existsSync(report.filepath)) {
        console.error(`Erro: Arquivo físico não encontrado: ${report.filepath}`);
        return res.status(404).json({ message: "PDF file not found on disk" });
      }
      
      // Verificar se as configurações existem antes de chamar a API
      const settings = await storage.getSettings();
      console.log("Configurações encontradas:", settings ? "Sim" : "Não");
      console.log("Chave da API configurada:", settings?.apiKey ? "Sim" : "Não");
      
      if (!settings?.apiKey && !process.env.OPENAI_API_KEY) {
        return res.status(400).json({ 
          message: "OpenAI API key not configured", 
          error: "Please add your API key in Settings" 
        });
      }
      
      // Generate the AI report
      console.log("Chamando API OpenAI para gerar relatório...");
      const aiResult = await generateAiReport(report.filepath, language);
      
      if (!aiResult.success) {
        return res.status(400).json({ 
          message: "Failed to generate AI report", 
          error: aiResult.error 
        });
      }
      
      // Verificar se o texto gerado não está vazio
      if (!aiResult.text || aiResult.text.trim().length === 0) {
        return res.status(400).json({ 
          message: "Generated report is empty", 
          error: "API returned empty content" 
        });
      }
      
      // Save the generated report
      console.log("Salvando relatório gerado como PDF...");
      const savedReport = await saveGeneratedReport(aiResult.text, id, language);
      
      // Create a record for the AI-generated report
      console.log("Criando registro do relatório na base de dados...");
      const newReport = await storage.createPdfReport({
        filename: savedReport.fileName,
        filepath: savedReport.filePath,
        filesize: savedReport.fileSize,
        isAiGenerated: true,
        sourceIds: String(id),
        language: language
      });
      
      res.status(201).json(newReport);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(500).json({ message: "Failed to regenerate PDF with AI" });
      }
    }
  });

  // Nenhum proxy API

  // Serve static files
  app.use('/downloads', express.static(path.join(__dirname, '../uploads')));

  const httpServer = createServer(app);
  return httpServer;
}
