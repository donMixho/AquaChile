// Reemplaza a services/supabaseClient.js durante las pruebas (ver alias en karma.conf.js).
// Evita depender de import.meta.env y de la red; cada prueba lo espía con spyOn.
export const supabase = {
  from: () => {
    throw new Error('supabase.from no fue simulado en esta prueba');
  },
  auth: {
    getSession: () => Promise.resolve({ data: { session: null } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signInWithPassword: () => Promise.reject(new Error('supabase.auth no fue simulado en esta prueba')),
    signOut: () => Promise.resolve({ error: null })
  },
  rpc: () => Promise.reject(new Error('supabase.rpc no fue simulado en esta prueba')),
  functions: {
    invoke: () => Promise.reject(new Error('supabase.functions.invoke no fue simulado en esta prueba'))
  },
  storage: {
    from: () => {
      throw new Error('supabase.storage.from no fue simulado en esta prueba');
    }
  }
};
