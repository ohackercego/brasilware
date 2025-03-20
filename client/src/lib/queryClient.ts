import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    try {
      const text = await res.text();
      throw new Error(`${res.status}: ${text || res.statusText}`);
    } catch (error) {
      // Se falhar ao obter o texto da resposta, use o status text
      throw new Error(`${res.status}: ${res.statusText}`);
    }
  }
}

// Função auxiliar para analisar JSON de forma segura
async function safeJsonParse(res: Response): Promise<any> {
  try {
    // Para respostas 204 (No Content) ou semelhantes que não têm corpo
    if (res.status === 204 || res.headers.get('content-length') === '0') {
      return { success: true };
    }
    
    const text = await res.text();
    if (!text) {
      return { success: true };
    }
    
    return JSON.parse(text);
  } catch (error) {
    console.error('Erro ao analisar resposta JSON:', error);
    // Retornar um objeto simples em caso de falha no parse
    return { 
      success: res.ok,
      message: res.statusText,
      error: 'Erro ao processar resposta do servidor'
    };
  }
}

export async function apiRequest<T = any>(
  method: string,
  url: string,
  data?: unknown | undefined,
  formData?: FormData | undefined,
): Promise<T> {
  try {
    // Se temos FormData, usamos ele diretamente sem cabeçalhos Content-Type
    // para permitir que o navegador defina o boundary correto
    if (formData) {
      const res = await fetch(url, {
        method,
        body: formData,
        credentials: "include",
      });
      
      await throwIfResNotOk(res);
      return await safeJsonParse(res) as T;
    }
    
    // Caso contrário, processamos como JSON normalmente
    const res = await fetch(url, {
      method,
      headers: data ? { "Content-Type": "application/json" } : {},
      body: data ? JSON.stringify(data) : undefined,
      credentials: "include",
    });

    await throwIfResNotOk(res);
    return await safeJsonParse(res) as T;
  } catch (error) {
    console.error(`Erro na requisição ${method} ${url}:`, error);
    throw error;
  }
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await safeJsonParse(res);
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
