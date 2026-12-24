import { dcqlToDocumentRequests } from './document-requests';
import { DCQL } from './DCQL';

describe('dcqlToDocumentRequests', () => {
  it('should map a single mso_mdoc credential to a document request', () => {
    const dcql: DCQL = {
      credentials: [
        {
          id: 'query_0',
          format: 'mso_mdoc',
          meta: { doctype_value: 'org.iso.18013.5.1.mDL' },
          claims: [
            { path: ['org.iso.18013.5.1', 'given_name'], intent_to_retain: false },
            { path: ['org.iso.18013.5.1', 'family_name'], intent_to_retain: false },
          ],
        },
      ],
    };

    expect(dcqlToDocumentRequests(dcql)).toEqual([
      {
        doc_type: 'org.iso.18013.5.1.mDL',
        data_elements: {
          'org.iso.18013.5.1': [
            { identifier: 'given_name', intent_to_retain: false },
            { identifier: 'family_name', intent_to_retain: false },
          ],
        },
      },
    ]);
  });

  it('should map multiple mso_mdoc credentials to multiple document requests', () => {
    const dcql: DCQL = {
      credentials: [
        {
          id: 'query_0',
          format: 'mso_mdoc',
          meta: { doctype_value: 'eu.europa.ec.eudi.pid.1' },
          claims: [{ path: ['eu.europa.ec.eudi.pid.1', 'family_name'], intent_to_retain: false }],
        },
        {
          id: 'query_1',
          format: 'mso_mdoc',
          meta: { doctype_value: 'org.iso.18013.5.1.mDL' },
          claims: [{ path: ['org.iso.18013.5.1', 'driving_privilege'], intent_to_retain: false }],
        },
      ],
    };

    expect(dcqlToDocumentRequests(dcql)).toEqual([
      {
        doc_type: 'eu.europa.ec.eudi.pid.1',
        data_elements: {
          'eu.europa.ec.eudi.pid.1': [{ identifier: 'family_name', intent_to_retain: false }],
        },
      },
      {
        doc_type: 'org.iso.18013.5.1.mDL',
        data_elements: {
          'org.iso.18013.5.1': [{ identifier: 'driving_privilege', intent_to_retain: false }],
        },
      },
    ]);
  });

  it('should group claims by namespace', () => {
    const dcql: DCQL = {
      credentials: [
        {
          id: 'query_0',
          format: 'mso_mdoc',
          meta: { doctype_value: 'org.iso.18013.5.1.mDL' },
          claims: [
            { path: ['org.iso.18013.5.1', 'given_name'], intent_to_retain: false },
            { path: ['org.iso.18013.5.1', 'family_name'], intent_to_retain: false },
            { path: ['org.iso.18013.5.1-internal', 'internal_id'], intent_to_retain: true },
          ],
        },
      ],
    };

    expect(dcqlToDocumentRequests(dcql)).toEqual([
      {
        doc_type: 'org.iso.18013.5.1.mDL',
        data_elements: {
          'org.iso.18013.5.1': [
            { identifier: 'given_name', intent_to_retain: false },
            { identifier: 'family_name', intent_to_retain: false },
          ],
          'org.iso.18013.5.1-internal': [{ identifier: 'internal_id', intent_to_retain: true }],
        },
      },
    ]);
  });

  it('should omit intent_to_retain when it is not present on the claim', () => {
    const dcql: DCQL = {
      credentials: [
        {
          id: 'query_0',
          format: 'mso_mdoc',
          meta: { doctype_value: 'eu.europa.ec.eudi.pid.1' },
          claims: [{ path: ['eu.europa.ec.eudi.pid.1', 'family_name'] }],
        },
      ],
    };

    expect(dcqlToDocumentRequests(dcql)).toEqual([
      {
        doc_type: 'eu.europa.ec.eudi.pid.1',
        data_elements: {
          'eu.europa.ec.eudi.pid.1': [{ identifier: 'family_name' }],
        },
      },
    ]);
  });

  it('should throw when a credential is not mso_mdoc', () => {
    const dcql: DCQL = {
      credentials: [
        {
          id: 'query_0',
          format: 'dc+sd-jwt',
          meta: { vct_values: ['urn:eudi:pid:1'] },
          claims: [{ path: ['family_name'] }],
        },
      ],
    };

    expect(() => dcqlToDocumentRequests(dcql)).toThrowError(
      "credential 'query_0' has format 'dc+sd-jwt', expected 'mso_mdoc'"
    );
  });

  it('should throw when the credential is missing meta.doctype_value', () => {
    const dcql: DCQL = {
      credentials: [
        {
          id: 'query_0',
          format: 'mso_mdoc',
          claims: [{ path: ['org.iso.18013.5.1', 'given_name'] }],
        },
      ],
    };

    expect(() => dcqlToDocumentRequests(dcql)).toThrowError(
      "credential 'query_0' is missing meta.doctype_value"
    );
  });

  it('should throw when the credential has no claims', () => {
    const dcql: DCQL = {
      credentials: [
        {
          id: 'query_0',
          format: 'mso_mdoc',
          meta: { doctype_value: 'org.iso.18013.5.1.mDL' },
        },
      ],
    };

    expect(() => dcqlToDocumentRequests(dcql)).toThrowError(
      "credential 'query_0' has no claims, data_elements must not be empty"
    );
  });

  it('should throw when a claim path is not [namespace, identifier]', () => {
    const dcql: DCQL = {
      credentials: [
        {
          id: 'query_0',
          format: 'mso_mdoc',
          meta: { doctype_value: 'org.iso.18013.5.1.mDL' },
          claims: [{ path: ['given_name'] }],
        },
      ],
    };

    expect(() => dcqlToDocumentRequests(dcql)).toThrowError(
      "claim path '[\"given_name\"]' of credential 'query_0' must be [namespace, identifier]"
    );
  });

  it('should throw when credential_sets are present', () => {
    const dcql: DCQL = {
      credentials: [
        {
          id: 'query_0',
          format: 'mso_mdoc',
          meta: { doctype_value: 'org.iso.18013.5.1.mDL' },
          claims: [{ path: ['org.iso.18013.5.1', 'given_name'], intent_to_retain: false }],
        },
      ],
      credential_sets: [{ options: [['query_0']], required: true }],
    };

    expect(() => dcqlToDocumentRequests(dcql)).toThrowError(
      'credential_sets cannot be mapped to ISO document_requests'
    );
  });
});
