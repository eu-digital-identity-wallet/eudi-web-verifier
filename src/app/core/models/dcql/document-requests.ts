import { CredentialQuery, DCQL, MsoMdocClaimQueryExtension } from './DCQL';

export type DataElementRequest = {
  identifier: string;
  intent_to_retain?: boolean;
};

export type DocumentRequest = {
  doc_type: string;
  data_elements: Record<string, DataElementRequest[]>;
};

export type IsoTransactionInitializationRequest = {
  document_requests: DocumentRequest[];
  nonce: string;
  issuer_chain?: string;
  origin: string;
};

export function dcqlToDocumentRequests(dcql: DCQL): DocumentRequest[] {
  if (dcql.credential_sets) {
    throw new Error('credential_sets cannot be mapped to ISO document_requests');
  }

  return dcql.credentials.map((credential) => toDocumentRequest(credential));
}

function toDocumentRequest(credential: CredentialQuery): DocumentRequest {
  return {
    doc_type: msoMdocDocType(credential),
    data_elements: dataElementsOf(credential),
  };
}

function msoMdocDocType(credential: CredentialQuery): string {
  if (credential.format !== 'mso_mdoc') {
    throw new Error(
      `credential '${credential.id}' has format '${credential.format}', expected 'mso_mdoc'`
    );
  }

  const docType = (credential.meta as { doctype_value?: string } | undefined)?.doctype_value;
  if (!docType) {
    throw new Error(`credential '${credential.id}' is missing meta.doctype_value`);
  }

  return docType;
}

function dataElementsOf(credential: CredentialQuery): Record<string, DataElementRequest[]> {
  const claims = credential.claims ?? [];
  if (claims.length === 0) {
    throw new Error(`credential '${credential.id}' has no claims, data_elements must not be empty`);
  }

  const dataElements: Record<string, DataElementRequest[]> = {};
  claims.forEach((claim) => {
    const [namespace, identifier] = claim.path;
    if (claim.path.length !== 2 || !namespace || !identifier) {
      throw new Error(
        `claim path '${JSON.stringify(claim.path)}' of credential '${credential.id}' must be [namespace, identifier]`
      );
    }
    const entry: DataElementRequest = { identifier };
    const intentToRetain = (claim as Partial<MsoMdocClaimQueryExtension>).intent_to_retain;
    if (intentToRetain !== undefined) {
      entry.intent_to_retain = intentToRetain;
    }
    (dataElements[namespace] ??= []).push(entry);
  });

  return dataElements;
}
