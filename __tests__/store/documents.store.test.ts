/**
 * Tests unitarios: documents.store
 * Cubre: fetchDocumentsByPolicy, uploadDocument, deleteDocument, getSignedUrl
 */

import { act } from "react-test-renderer";
import { mockSupabaseFrom, resetSupabaseMocks } from "@/__mocks__/lib/supabase";
import { makeDocument } from "@/__mocks__/factories";

jest.mock("@/lib/supabase");

// Mock global.fetch para el blob del upload
global.fetch = jest.fn().mockResolvedValue({
  blob: () => Promise.resolve(new Blob(["test"], { type: "application/pdf" })),
}) as any;

import { useDocumentsStore } from "@/store/documents.store";

const getStore  = () => useDocumentsStore.getState();
const resetStore = () =>
  useDocumentsStore.setState({ documents: [], loading: false, uploading: false, error: null });

beforeEach(() => {
  resetSupabaseMocks();
  resetStore();
  jest.clearAllMocks();
});

// ── fetchDocumentsByPolicy ────────────────────────────────────────────────────

describe("fetchDocumentsByPolicy", () => {
  it("carga documentos de una póliza", async () => {
    const docs = [makeDocument(), makeDocument()];
    mockSupabaseFrom({ data: docs, error: null });

    await act(async () => { await getStore().fetchDocumentsByPolicy("policy-1"); });

    expect(getStore().documents).toHaveLength(2);
    expect(getStore().loading).toBe(false);
  });

  it("guarda error si Supabase falla", async () => {
    mockSupabaseFrom({ data: null, error: { message: "Fetch error" } });

    await act(async () => { await getStore().fetchDocumentsByPolicy("policy-1"); });

    expect(getStore().error).toBe("Fetch error");
  });
});

// ── uploadDocument ────────────────────────────────────────────────────────────

describe("uploadDocument", () => {
  const uploadParams = {
    policyId:     "policy-1",
    localUri:     "file:///tmp/test.pdf",
    fileName:     "contrato.pdf",
    mimeType:     "application/pdf",
    documentType: "policy_contract" as const,
  };

  it("sube el documento y lo añade al store", async () => {
    const { supabase } = require("@/lib/supabase");
    // Simular usuario autenticado
    supabase.auth.getUser.mockResolvedValue({
      data: { user: { id: "user-1" } }, error: null,
    });

    const doc = makeDocument({ policy_id: "policy-1" });
    mockSupabaseFrom({ data: doc, error: null });

    let result: any;
    await act(async () => {
      result = await getStore().uploadDocument(uploadParams);
    });

    expect(result).not.toBeNull();
    expect(getStore().documents).toContainEqual(doc);
    expect(getStore().uploading).toBe(false);
  });

  it("devuelve null si el usuario no está autenticado", async () => {
    const { supabase } = require("@/lib/supabase");
    supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });

    let result: any;
    await act(async () => { result = await getStore().uploadDocument(uploadParams); });

    expect(result).toBeNull();
    expect(getStore().error).toBe("No autenticado");
  });

  it("limpia el objeto de Storage si el INSERT en BD falla", async () => {
    const { supabase } = require("@/lib/supabase");
    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });

    const storageMock = { upload: jest.fn().mockResolvedValue({ data: {}, error: null }), remove: jest.fn().mockResolvedValue({ data: [], error: null }) };
    supabase.storage.from.mockReturnValue(storageMock);

    mockSupabaseFrom({ data: null, error: { message: "DB insert failed" } });

    let result: any;
    await act(async () => { result = await getStore().uploadDocument(uploadParams); });

    expect(result).toBeNull();
    expect(storageMock.remove).toHaveBeenCalled();
  });
});

// ── deleteDocument ────────────────────────────────────────────────────────────

describe("deleteDocument", () => {
  it("elimina el documento del store y del storage", async () => {
    const doc = makeDocument({ id: "doc-del" });
    useDocumentsStore.setState({ documents: [doc] });
    mockSupabaseFrom({ data: null, error: null });

    await act(async () => { await getStore().deleteDocument(doc); });

    expect(getStore().documents).toHaveLength(0);
  });

  it("guarda error si el borrado falla", async () => {
    const doc = makeDocument({ id: "doc-1" });
    useDocumentsStore.setState({ documents: [doc] });
    mockSupabaseFrom({ data: null, error: { message: "Delete failed" } });

    await act(async () => { await getStore().deleteDocument(doc); });

    expect(getStore().documents).toHaveLength(1);
    expect(getStore().error).toBeTruthy();
  });
});

// ── getSignedUrl ──────────────────────────────────────────────────────────────

describe("getSignedUrl", () => {
  it("devuelve la URL firmada correctamente", async () => {
    const { supabase } = require("@/lib/supabase");
    supabase.storage.from.mockReturnValue({
      createSignedUrl: jest.fn().mockResolvedValue({
        data: { signedUrl: "https://signed.url/doc.pdf" }, error: null,
      }),
    });

    let url: any;
    await act(async () => {
      url = await getStore().getSignedUrl("user-1/policy-1/doc.pdf");
    });

    expect(url).toBe("https://signed.url/doc.pdf");
  });

  it("devuelve null si falla la generación de URL", async () => {
    const { supabase } = require("@/lib/supabase");
    supabase.storage.from.mockReturnValue({
      createSignedUrl: jest.fn().mockResolvedValue({
        data: null, error: { message: "Bucket not found" },
      }),
    });

    let url: any;
    await act(async () => {
      url = await getStore().getSignedUrl("bad/path.pdf");
    });

    expect(url).toBeNull();
    expect(getStore().error).toBe("Bucket not found");
  });
});
