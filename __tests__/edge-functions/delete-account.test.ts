/**
 * Tests de la Edge Function: delete-account (RGPD — derecho al olvido)
 *
 * Estrategia (igual que send-reminders): la función completa (Deno.serve) no es
 * ejecutable en Jest, así que extraemos la lógica testeable —el borrado recursivo
 * de los ficheros del usuario en Storage— y la verificamos con un cliente admin
 * simulado.
 */

const BUCKET = "policy-documents";

// ── Función extraída de la Edge Function (copiada para testear en Node) ────────

// deno-lint-ignore no-explicit-any
async function deleteUserStorage(admin: any, userId: string): Promise<void> {
  const { data: folders, error } = await admin.storage.from(BUCKET).list(userId, { limit: 1000 });
  if (error || !folders) return;

  const paths: string[] = [];
  for (const entry of folders) {
    // entry.id === null → "carpeta" (prefijo): listamos su contenido.
    if (entry.id === null) {
      const { data: files } = await admin.storage
        .from(BUCKET)
        .list(`${userId}/${entry.name}`, { limit: 1000 });
      for (const f of files ?? []) paths.push(`${userId}/${entry.name}/${f.name}`);
    } else {
      paths.push(`${userId}/${entry.name}`);
    }
  }

  if (paths.length > 0) {
    await admin.storage.from(BUCKET).remove(paths);
  }
}

// ── Mock del cliente admin de Supabase Storage ────────────────────────────────

function makeAdmin(listMap: Record<string, any[]>, listError: any = null) {
  const remove = jest.fn().mockResolvedValue({ data: [], error: null });
  const list = jest.fn((path: string) =>
    Promise.resolve({ data: listMap[path] ?? [], error: listError }),
  );
  const from = jest.fn(() => ({ list, remove }));
  return { admin: { storage: { from } }, list, remove };
}

beforeEach(() => jest.clearAllMocks());

// ── deleteUserStorage ─────────────────────────────────────────────────────────

describe("deleteUserStorage", () => {
  it("recoge los ficheros de las subcarpetas y los elimina todos", async () => {
    const { admin, remove } = makeAdmin({
      "user-1":       [{ name: "pol-1", id: null }, { name: "pol-2", id: null }],
      "user-1/pol-1": [{ name: "a.pdf", id: "f1" }],
      "user-1/pol-2": [{ name: "b.pdf", id: "f2" }, { name: "c.jpg", id: "f3" }],
    });

    await deleteUserStorage(admin, "user-1");

    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith([
      "user-1/pol-1/a.pdf",
      "user-1/pol-2/b.pdf",
      "user-1/pol-2/c.jpg",
    ]);
  });

  it("incluye ficheros sueltos en la raíz del usuario (id no nulo)", async () => {
    const { admin, remove } = makeAdmin({
      "user-1": [{ name: "x.pdf", id: "f0" }],
    });

    await deleteUserStorage(admin, "user-1");

    expect(remove).toHaveBeenCalledWith(["user-1/x.pdf"]);
  });

  it("no llama a remove si el usuario no tiene ficheros", async () => {
    const { admin, remove } = makeAdmin({ "user-1": [] });

    await deleteUserStorage(admin, "user-1");

    expect(remove).not.toHaveBeenCalled();
  });

  it("aborta sin borrar nada si el listado falla", async () => {
    const { admin, remove } = makeAdmin({ "user-1": [] }, { message: "list failed" });

    await deleteUserStorage(admin, "user-1");

    expect(remove).not.toHaveBeenCalled();
  });
});
