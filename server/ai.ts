import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { storage } from './storage.js';
import PDFDocument from 'pdfkit';
import * as pdfParse from 'pdf-parse';

// Função para extrair texto de um PDF
async function extractTextFromPdf(pdfPath: string): Promise<string> {
  try {
    console.log(`Extraindo texto do PDF: ${pdfPath}`);
    
    // Verificar se o arquivo existe
    if (!fs.existsSync(pdfPath)) {
      console.error(`Erro: Arquivo não encontrado: ${pdfPath}`);
      return 'Arquivo PDF não encontrado.';
    }
    
    // Ler os bytes do arquivo PDF
    const dataBuffer = fs.readFileSync(pdfPath);
    
    // Usar pdf-parse para extrair o texto
    const pdfData = await pdfParse.default(dataBuffer);
    
    if (!pdfData.text || pdfData.text.trim() === '') {
      console.warn(`Aviso: Não foi possível extrair texto do PDF: ${pdfPath}`);
      return `Não foi possível extrair texto do arquivo ${path.basename(pdfPath)}.`;
    }
    
    console.log(`Texto extraído com sucesso. Tamanho: ${pdfData.text.length} caracteres`);
    return pdfData.text;
  } catch (error) {
    console.error('Erro ao extrair texto do PDF:', error);
    return `Erro ao extrair texto do PDF: ${error instanceof Error ? error.message : String(error)}`;
  }
}

// Função para gerar um relatório usando a API OpenAI
async function generateAiReport(pdfPath: string, language: string): Promise<{ text: string; success: boolean; error?: string }> {
  try {
    // Verificar se o arquivo PDF existe
    if (!fs.existsSync(pdfPath)) {
      console.error(`Erro: Arquivo PDF não encontrado no caminho: ${pdfPath}`);
      return {
        text: '',
        success: false,
        error: `Arquivo PDF não encontrado: ${path.basename(pdfPath)}`
      };
    }


    // Obter a chave da API das configurações
    const settings = await storage.getSettings();
    
    console.log("Configurações encontradas:", settings ? "Sim" : "Não");
    console.log("Chave da API configurada:", settings?.apiKey ? "Sim" : "Não");
    
    // Verificar se existe uma chave de API configurada
    // Primeiro verifica nas configurações do app, depois na variável de ambiente
    let apiKey = settings?.apiKey;
    
    if (!apiKey && process.env.OPENAI_API_KEY) {
      console.log("Usando chave da API da variável de ambiente OPENAI_API_KEY");
      apiKey = process.env.OPENAI_API_KEY;
    }
    
    if (!apiKey) {
      console.error("Erro: Chave de API não configurada. Verifique as configurações ou a variável de ambiente.");
      return { 
        text: '', 
        success: false, 
        error: 'Chave de API não configurada. Configure a chave da API nas configurações.' 
      };
    }
    
    // Garantir que a chave não esteja vazia
    if (apiKey.trim() === '') {
      console.error("Erro: Chave de API está vazia.");
      return {
        text: '',
        success: false,
        error: 'Chave de API configurada está vazia. Insira uma chave válida nas configurações.'
      };
    }
    
    console.log("Chave de API válida encontrada, prosseguindo com a geração do relatório.");
    
    // Extrair texto do PDF
    const pdfText = await extractTextFromPdf(pdfPath);
    
    // Verificar se o texto do PDF é válido
    if (!pdfText || pdfText.trim().length < 10) {
      console.error(`Erro: Texto extraído do PDF é muito curto ou inválido: "${pdfText}"`);
      return {
        text: '',
        success: false,
        error: 'O texto extraído do PDF é muito curto ou inválido para gerar um relatório.'
      };
    }
    
    // Truncar texto muito longo para evitar custos excessivos da API
    const maxTextLength = 100000; // 100k caracteres como limite prudente
    const truncatedText = pdfText.length > maxTextLength 
      ? pdfText.substring(0, maxTextLength) + '... [Texto truncado devido ao tamanho]' 
      : pdfText;
    
    console.log(`Texto do PDF: ${truncatedText.length} caracteres${pdfText.length > maxTextLength ? ' (truncado)' : ''}`);
    
    // Prompt para a API com linguagem específica
    let systemPrompt = 'Você é um especialista em segurança cibernética que gera relatórios detalhados.';
    let userPrompt = '';
    
    switch(language) {
      case 'en-US':
        userPrompt = `You are a cybersecurity researcher and must create a comprehensive report on this PDF file, including summary, description, explanations, and everything that comprises a professional report with legal language as an experienced cybersecurity researcher. The report must be written in English. Here is the PDF content:\n\n${truncatedText}`;
        break;
      case 'es-ES':
        userPrompt = `Eres un investigador de ciberseguridad y debes hacer un informe profundo de este archivo PDF, con resumen, descripción, explicaciones y todo lo que conlleva el informe con lenguaje jurídico y profundo como un investigador experimentado en ciberseguridad. El informe deberá ser redactado en español. Aquí está el contenido del PDF:\n\n${truncatedText}`;
        break;
      default: // pt-BR é o padrão
        userPrompt = `Você é um pesquisador de segurança cibernética e deve fazer um relatório profundo desse arquivo PDF, com resumo, descrição, explicações e tudo que comporta o relatório com linguagem advocatícia e profunda como um pesquisador de cyber security experiente. O relatório deverá ser feito em português do Brasil. Aqui está o conteúdo do PDF:\n\n${truncatedText}`;
    }
    
    // Chamada para a API com timeout
    try {
      // Configurar o timeout da request (2 minutos)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 120000);
      
      const requestOptions = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o', // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.7,
          max_tokens: 4000
        }),
        signal: controller.signal
      };
      
      console.log(`Enviando requisição para OpenAI API com prompt de ${userPrompt.length} caracteres`);
      const response = await fetch('https://api.openai.com/v1/chat/completions', requestOptions);
      clearTimeout(timeoutId); // Limpar o timeout se a resposta chegar
      
      // Processar erros de resposta HTTP
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const errorText = await response.text().catch(() => 'Não foi possível ler o corpo da resposta');
        
        console.error(`Erro na API OpenAI: Status ${response.status}`, errorData || errorText);
        
        // Tratar erros específicos da API OpenAI
        if (response.status === 401) {
          return {
            text: '',
            success: false,
            error: 'Chave da API inválida. Verifique suas configurações.'
          };
        } else if (response.status === 429) {
          return {
            text: '',
            success: false,
            error: 'Limite de requisições excedido. Tente novamente mais tarde.'
          };
        } else if (response.status === 400) {
          return {
            text: '',
            success: false,
            error: `Requisição inválida: ${errorData?.error?.message || 'Erro na estrutura da requisição'}`
          };
        }
        
        throw new Error(`Erro na API OpenAI: ${response.status} - ${errorData?.error?.message || errorText}`);
      }
      
      // Processar resposta bem-sucedida
      const data = await response.json();
      
      if (!data.choices || !data.choices.length) {
        console.error('Resposta da API sem choices:', data);
        return {
          text: '',
          success: false,
          error: 'Resposta da API não contém os dados esperados'
        };
      }
      
      const reportText = data.choices[0]?.message?.content;
      
      if (!reportText || reportText.trim().length === 0) {
        console.error('Resposta da API com texto vazio:', data);
        return {
          text: '',
          success: false,
          error: 'A API retornou um relatório vazio'
        };
      }
      
      console.log(`Relatório gerado com sucesso: ${reportText.length} caracteres`);
      
      return { text: reportText, success: true };
    } catch (error: unknown) {
      // Tratar erros específicos de timeout
      const errorObj = error as Error; // Cast seguro para acessar propriedades
      if (errorObj && errorObj.name === 'AbortError') {
        console.error('Timeout na requisição para a API OpenAI');
        return {
          text: '',
          success: false,
          error: 'A requisição para a API excedeu o tempo limite. Tente novamente mais tarde.'
        };
      }
      
      // Outros erros de rede ou da API
      console.error('Erro ao chamar a API OpenAI:', error);
      return { 
        text: '', 
        success: false, 
        error: `Erro ao chamar a API: ${error instanceof Error ? error.message : String(error)}` 
      };
    }
  } catch (error) {
    console.error('Erro inesperado na geração do relatório:', error);
    return { 
      text: '', 
      success: false, 
      error: `Erro inesperado: ${error instanceof Error ? error.message : String(error)}` 
    };
  }
}

// Função para salvar um relatório gerado como um novo PDF
async function saveGeneratedReport(reportText: string, originalPdfId: number, language: string): Promise<{ filePath: string; fileName: string; fileSize: number }> {
  // Obter o diretório base
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  
  // Encontrar o PDF original para referência
  const originalPdf = await storage.getPdfReport(originalPdfId);
  
  if (!originalPdf) {
    throw new Error('PDF original não encontrado');
  }
  
  // Criar nome do arquivo e diretório de saída
  const timestamp = Date.now();
  const fileName = `ai-report-${language}-${timestamp}.pdf`;
  
  // Usar a mesma pasta que os outros PDFs para que o download funcione
  const outputDir = path.join(__dirname, '../uploads/pdfs');
  
  // Criar diretório de saída se não existir
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  const filePath = path.join(outputDir, fileName);

  // Converter o texto para PDF
  return new Promise((resolve, reject) => {
    try {
      // Criar um novo documento PDF
      const doc = new PDFDocument({
        margin: 50,
        size: 'A4',
        font: 'Courier' // Usar uma fonte padrão em vez de Helvetica
      });
      
      // Redirecionar o stream para o arquivo
      const stream = fs.createWriteStream(filePath);
      doc.pipe(stream);
      
      // Configurar metadados do documento
      doc.info.Title = `Relatório de Segurança - BrasilWare`;
      doc.info.Author = 'BrasilWare - Plataforma de Análise de Malware';
      doc.info.Subject = 'Análise de Segurança Cibernética';
      
      // Adicionar título (sem mudar a fonte)
      doc.fontSize(22).text('BrasilWare', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(18).text('Relatório de Análise de Segurança', { align: 'center' });
      doc.moveDown(1);
      
      // Adicionar data do relatório
      const dateOptions: Intl.DateTimeFormatOptions = {
        year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      };
      const formattedDate = new Date().toLocaleDateString(language, dateOptions);
      doc.fontSize(10).text(`Gerado em: ${formattedDate}`, { align: 'center' });
      doc.moveDown(2);
      
      // Adicionar nota explicativa sobre relatório gerado por IA
      doc.fontSize(12).text('RELATÓRIO GERADO POR INTELIGÊNCIA ARTIFICIAL', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(10).text('Este documento foi criado automaticamente pela análise dos arquivos originais utilizando IA avançada.', { align: 'center' });
      doc.moveDown(2);

      // Separar o texto em parágrafos
      const paragraphs = reportText.split('\n\n');
      
      // Adicionar conteúdo
      doc.fontSize(11);
      
      paragraphs.forEach((paragraph, index) => {
        // Detectar cabeçalhos (linhas que começam com # ou são totalmente em maiúsculas)
        if (paragraph.startsWith('#') || paragraph === paragraph.toUpperCase()) {
          // Remover # se existir
          const title = paragraph.replace(/^#+\s*/, '');
          doc.moveDown(1);
          doc.fontSize(14).text(title, { continued: false });
          doc.moveDown(0.5);
          doc.fontSize(11);
        } else {
          doc.text(paragraph, {
            align: 'justify',
            lineGap: 5
          });
          doc.moveDown(0.5);
        }
      });
      
      // Finalizar a escrita para gerar todas as páginas
      doc.end();
      
      // Resolver a promessa quando o stream for concluído
      stream.on('finish', () => {
        const stats = fs.statSync(filePath);
        resolve({
          filePath,
          fileName,
          fileSize: stats.size
        });
      });
      
      stream.on('error', (err) => {
        reject(new Error(`Erro ao salvar o PDF: ${err.message}`));
      });
    } catch (error) {
      reject(error);
    }
  });
}

export { generateAiReport, saveGeneratedReport };