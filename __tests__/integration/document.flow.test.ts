/**
 * Integration test: flujo de upload y gestión de documentos
 * Cubre: upload, delete, signed URL, rollback si falla la BD
 */

import { act } from "react-test-renderer";
import { resetSupabaseMocks, mockSupabaseFrom } from "@/__mocks__/lib/supabase";
import { makeDocument } from "@/__mocks__/factories";

jest.mock("@/lib/supabase");

global.fetch = jest.fn().mockResolvedValue({
  blob: () => Promise.resolve(new Blob(["contenido"], { type: "application/pdf" })),
}) as any;

import { useDocumentsStore } from "@/store/documents.store";

const resetStore = () =>
  useDocumentsStore.setState({ documents: [], loading: false, uploading: false, error: null });

beforeEach(() => {
  resetSupabaseMocks();
  resetStore();
  jest.clearAllMocks();
});

const UPLOAD_PARAMS = {
  policyId:     "policy-99",
  localUri:     "file:///tmp/contrato.pdf",
  fileName:     "contrato.pdf",
  mimeType:     "application/pdf",
  documentType: "policy_contract" as const,
};

// ── Flujo de upload exitoso ───────────────────────────────────────────────────

describe("Flujo upload exitoso", () => {
  beforeEach(() => {
    const { supabase } = require("@/lib/supabase");
    supabase.auth.getUser.mockResolvedValue({
      data: { user: { id: "user-1" } }, error: null,
    });
    supabase.storage.from.mockReturnValue({
      upload: jest.fn().mockResolvedValue({ data: { path: "user-1/policy-99/123.pdf" }, error: null }),
      remove: jest.fn().mockResolvedValue({ data: [], error: null }),
      createSignedUrl: jest.fn().mockResolvedValue({
        data: { signedUrl: "https://signed.url/contrato.pdf" }, error: null,
      }),
    });
  });

  it("sube el archivo, crea el registro en BD y lo añade al store", async () => {
    const doc = makeDocument({ policy_id: "policy-99" });
    mockSupabaseFrom({ data: doc, error: null });

    let result: any;
    await act(async () => {
      result = await useDocumentsStore.getState().uploadDocument(UPLOAD_PARAMS);
    });

    expect(result).not.toBeNull();
    expect(result.policy_id).toBe("policy-99");
    expect(useDocumentsStore.getState().documents).toContainEqual(doc);
    expect(useDocumentsStore.getState().uploading).toBe(false);
  });

  it("obtiene URL firmada válida para el documento subido", async () => {
    const doc = makeDocument({ storage_path: "user-1/policy-99/123.pdf" });
    useDocumentsStore.setState({ documents: [doc] });

    let url: any;
    await act(async () => {
      url = await useDocumentsStore.getState().getSignedUrl(doc.storage_path);
    });

    expect(url).toBe("https://signed.url/contrato.pdf");
  });
});

// ── Rollback si la BD falla ───────────────────────────────────────────────────

describe("Rollback: Storage se limpia si el INSERT en BD falla", () => {
  it("llama a storage.remove si Supabase BD devuelve error", async () => {
    const { supabase } = require("@/lib/supabase");
    const removeMock   = jest.fn().mockResolvedValue({ data: [], error: null });

    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    supabase.storage.from.mockReturnValue({
      upload: jest.fn().mockResolvedValue({ data: { path: "some/path.pdf" }, error: null }),
      remove: removeMock,
    });

    mockSupabaseFrom({ data: null, error: { message: "Violación RLS" } });

    let result: any;
    await act(async () => {
      result = await useDocumentsStore.getState().uploadDocument(UPLOAD_PARAMS);
    });

    expect(result).toBeNull();
    expect(removeMock).toHaveBeenCalledTimes(1);
    expect(useDocumentsStore.getState().error).toBe("Violación RLS");
  });
});

// ── Eliminar documento ────────────────────────────────────────────────────────

describe("Flujo de borrado", () => {
  it("elimina del Storage y de la BD, y actualiza el store", async () => {
    const { supabase } = require("@/lib/supabase");
    const removeMock   = jest.fn().mockResolvedValue({ data: [], error: null });
    supabase.storage.from.mockReturnValue({ remove: removeMock });

    const doc = makeDocument({ id: "doc-rm" });
    useDocumentsStore.setState({ documents: [doc] });
    mockSupabaseFrom({ data: null, error: null });

    await act(async () => {
      await useDocumentsStore.getState().deleteDocument(doc);
    });

    expect(removeMock).toHaveBeenCalledWith([doc.storage_path]);
    expect(useDocumentsStore.getState().documents).toHaveLength(0);
  });

  it("deja el documento en el store si el borrado de Storage falla", async () => {
    const { supabase } = require("@/lib/supabase");
    supabase.storage.from.mockReturnValue({
      remove: jest.fn().mockResolvedValue({ data: null, error: { message: "Storage error" } }),
    });

    const doc = makeDocument({ id: "doc-fail" });
    useDocumentsStore.setState({ documents: [doc] });
    mockSupabaseFrom({ data: null, error: null });

    await act(async () => {
      await useDocumentsStore.getState().deleteDocument(doc);
    });

    expect(useDocumentsStore.getState().documents).toHaveLength(1);
    expect(useDocumentsStore.getState().error).toBe("Storage error");
  });
});

// ── Tipo MIME controlado ──────────────────────────────────────────────────────

describe("Validación de tipo MIME (a nivel de Storage Policy en Supabase)", () => {
  it("el store intenta subir y delega la validación al bucket de Storage", async () => {
    const { supabase } = require("@/lib/supabase");
    const uploadMock   = jest.fn().mockResolvedValue({ data: null, error: { message: "Invalid MIME type" } });
    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    supabase.storage.from.mockReturnValue({ upload: uploadMock, remove: jest.fn() });

    let result: any;
    await act(async () => {
      result = await useDocumentsStore.getState().uploadDocument({
        ...UPLOAD_PARAMS,
        fileName: "virus.exe",
        mimeType: "application/x-msdownload",
      });
    });

    expect(result).toBeNull();
    expect(useDocumentsStore.getState().error).toContain("Invalid MIME type");
  });
});
