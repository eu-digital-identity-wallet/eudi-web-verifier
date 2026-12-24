import { TestBed } from '@angular/core/testing';

import { VerifierEndpointService } from './verifier-endpoint.service';
import { HttpService } from '@network/http/http.service';
import { IsoMdocDcApiTransaction, OpenId4VPDcApiTransaction, RedirectsTransaction } from '../models/InitializedTransaction';
import { DCApiTransactionInitializationRequest, RedirectsTransactionInitializationRequest } from '../models/TransactionInitializationRequest';
import { DCQL } from '../models/dcql/DCQL';
import { LocalStorageService } from './local-storage.service';
import { ACTIVE_TRANSACTION } from '../constants/general';
import { HttpHeaders } from '@angular/common/http';
import { of } from 'rxjs';

const mockResponseData: RedirectsTransaction = {
  client_id: 'client_id',
  request_uri: 'request_uri',
  request_uri_method: 'get',
  transaction_id: 'transaction_id',
  authorization_request_uri: 'http://localhost',
};

const msoMdocDcql: DCQL = {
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

describe('VerifierEndpointService', () => {
  let service: VerifierEndpointService;
  let httpServiceSpy: jasmine.SpyObj<HttpService>;
  beforeEach(() => {
    const spy = jasmine.createSpyObj('HttpService', ['post']);
    TestBed.configureTestingModule({
      providers: [
        VerifierEndpointService,
        { provide: HttpService, useValue: spy },
      ],
    });
    service = TestBed.inject(VerifierEndpointService);
    httpServiceSpy = TestBed.inject(HttpService) as jasmine.SpyObj<HttpService>;
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should initialize transaction', () => {
    httpServiceSpy.post.and.returnValue(of(mockResponseData));
    service.initializeRedirectsTransaction({} as RedirectsTransactionInitializationRequest, () => {});
    expect(httpServiceSpy.post).toHaveBeenCalled();
  });

  it('should initialize an org-iso-mdoc DC API transaction via the ISO endpoint with mapped document_requests', () => {
    const isoResponse: IsoMdocDcApiTransaction = {
      transaction_id: 'tx-iso',
      dc_api_request: {
        deviceRequest: 'device-request-b64',
        encryptionInfo: 'encryption-info-b64',
      },
      protocol: 'org-iso-mdoc',
    };
    httpServiceSpy.post.and.returnValue(of(isoResponse));
    const setSpy = spyOn(TestBed.inject(LocalStorageService), 'set');

    const initializationRequest: DCApiTransactionInitializationRequest = {
      dcql_query: msoMdocDcql,
      nonce: 'nonce-0123456789abcdef',
      origin: 'https://verifier.example.com',
      protocol: 'org-iso-mdoc',
    };

    service.initializeDcApiTransaction(initializationRequest, () => {});

    expect(httpServiceSpy.post).toHaveBeenCalledWith(
      'ui/presentations/iso/dc-api',
      {
        document_requests: [
          {
            doc_type: 'org.iso.18013.5.1.mDL',
            data_elements: {
              'org.iso.18013.5.1': [
                { identifier: 'given_name', intent_to_retain: false },
                { identifier: 'family_name', intent_to_retain: false },
              ],
            },
          },
        ],
        nonce: 'nonce-0123456789abcdef',
        origin: 'https://verifier.example.com',
      }
    );
    expect(setSpy).toHaveBeenCalledWith(
      ACTIVE_TRANSACTION,
      JSON.stringify({
        initialized_transaction: isoResponse,
        initialization_request: initializationRequest,
      })
    );
  });

  it('should initialize an openid4vp DC API transaction via the legacy endpoint with the original request', () => {
    const dcApiResponse: OpenId4VPDcApiTransaction = {
      transaction_id: 'tx-oid4vp',
      request: 'jar-jwt',
      protocol: 'openid4vp-v1-signed',
    };
    httpServiceSpy.post.and.returnValue(of(dcApiResponse));
    const setSpy = spyOn(TestBed.inject(LocalStorageService), 'set');

    const initializationRequest: DCApiTransactionInitializationRequest = {
      dcql_query: msoMdocDcql,
      nonce: 'nonce-0123456789abcdef',
      origin: 'https://verifier.example.com',
    };

    service.initializeDcApiTransaction(initializationRequest, () => {});

    expect(httpServiceSpy.post).toHaveBeenCalledWith('ui/presentations/dc-api', initializationRequest);
    expect(setSpy).toHaveBeenCalledWith(
      ACTIVE_TRANSACTION,
      JSON.stringify({
        initialized_transaction: dcApiResponse,
        initialization_request: initializationRequest,
      })
    );
  });

  it('should post an ISO DC API wallet response as JSON to the ISO endpoint', () => {
    httpServiceSpy.post.and.returnValue(of({}));

    service.postIsoDcApiWalletResponse('tx-iso', 'encrypted-response-b64');

    const args = httpServiceSpy.post.calls.mostRecent().args;
    expect(args[0]).toBe('ui/presentations/tx-iso/iso/dc-api');
    expect(args[1]).toEqual({ response: 'encrypted-response-b64' });
    const options = args[2] as { headers: HttpHeaders };
    expect(options.headers.get('Content-Type')).toBe('application/json');
  });

});
