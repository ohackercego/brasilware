import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Module schema
export const modules = pgTable("modules", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  content: text("content").notNull(), // HTML content of the module
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertModuleSchema = createInsertSchema(modules).omit({
  id: true,
  createdAt: true,
});

// PDF Report schema
export const pdfReports = pgTable("pdf_reports", {
  id: serial("id").primaryKey(),
  filename: text("filename").notNull(),
  filepath: text("filepath").notNull(),
  filesize: integer("filesize").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  // Tipo do PDF - normal, mesclado ou gerado por IA
  isMerged: boolean("is_merged").default(false),
  isAiGenerated: boolean("is_ai_generated").default(false),
  // Lista de IDs dos PDFs originais que foram mesclados ou usados na geração com IA
  sourceIds: text("source_ids"), // IDs como string separados por vírgula: "1,2,3"
  // Idioma do relatório gerado por IA
  language: text("language"),
});

export const insertPdfReportSchema = createInsertSchema(pdfReports).omit({
  id: true,
  createdAt: true,
});

// User settings schema
export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  theme: text("theme").default("light").notNull(),
  language: text("language").default("pt-BR").notNull(),
  apiKey: text("api_key"), // Chave da API para integração com IA
});

export const insertSettingsSchema = createInsertSchema(settings).omit({
  id: true,
});

// Settings object type definition
export const settingsSchema = z.object({
  theme: z.enum(["light", "dark"]).default("light"),
  language: z.enum(["pt-BR", "en-US", "es-ES"]).default("pt-BR"),
  apiKey: z.string().nullable(),
});

// Export types
export type Module = typeof modules.$inferSelect;
export type InsertModule = z.infer<typeof insertModuleSchema>;
export type PdfReport = typeof pdfReports.$inferSelect;
export type InsertPdfReport = z.infer<typeof insertPdfReportSchema>;
export type Settings = typeof settings.$inferSelect;
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type SettingsObject = z.infer<typeof settingsSchema>;
