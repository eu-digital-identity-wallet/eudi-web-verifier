import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { DcApiComponent } from './dc-api.component';
import { VerifierEndpointService } from '@core/services/verifier-endpoint.service';
import { LocalStorageService } from '@core/services/local-storage.service';
import { WalletResponse } from '@core/models/WalletResponse';

describe('DcApiComponent', () => {
  let component: DcApiComponent;
  let fixture: ComponentFixture<DcApiComponent>;
  let localStorageGetSpy: jasmine.Spy;
  let postDcApiWalletResponseSpy: jasmine.Spy;
  let postIsoDcApiWalletResponseSpy: jasmine.Spy;
  let postDcApiErrorResponseSpy: jasmine.Spy;
  let getWalletResponseSpy: jasmine.Spy;
  let credentialsGetSpy: jasmine.Spy;
  let requestedOptions: any;

  const isoActiveTransaction = {
    initialized_transaction: {
      transaction_id: 'tx-iso',
      dc_api_request: {
        deviceRequest: 'device-request-b64',
        encryptionInfo: 'encryption-info-b64',
      },
      protocol: 'org-iso-mdoc',
    },
    initialization_request: {
      nonce: 'nonce-123',
      dcql_query: { credentials: [{ id: 'credential-1', format: 'mso_mdoc' }] },
      origin: 'https://verifier.example.com',
    },
  };

  const openId4VpActiveTransaction = {
    initialized_transaction: {
      transaction_id: 'tx-oid4vp',
      request: 'request-jwt',
      protocol: 'openid4vp-v1-signed',
    },
    initialization_request: {
      nonce: 'nonce-123',
      dcql_query: { credentials: [{ id: 'credential-1', format: 'mso_mdoc' }] },
      origin: 'https://verifier.example.com',
    },
  };

  const walletResponse: WalletResponse = { vp_token: { 'credential-1': ['token'] } };

  const isoWalletResponse: WalletResponse = { device_response: 'device-response-b64' };

  beforeEach(async () => {
    (globalThis as any).DigitalCredential = {
      userAgentAllowsProtocol: () => true,
    };

    await TestBed.configureTestingModule({
      imports: [DcApiComponent],
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideRouter([]),
        provideNoopAnimations(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DcApiComponent);
    component = fixture.componentInstance;

    const verifierEndpointService = (component as any).verifierEndpointService as VerifierEndpointService;
    postDcApiWalletResponseSpy = spyOn(verifierEndpointService, 'postDcApiWalletResponse').and.returnValue(of({}));
    postIsoDcApiWalletResponseSpy = spyOn(verifierEndpointService, 'postIsoDcApiWalletResponse').and.returnValue(of({}));
    postDcApiErrorResponseSpy = spyOn(verifierEndpointService, 'postDcApiErrorResponse').and.returnValue(of({}));
    getWalletResponseSpy = spyOn(verifierEndpointService, 'getWalletResponse').and.returnValue(of(walletResponse));

    const localStorageService = TestBed.inject(LocalStorageService);
    localStorageGetSpy = spyOn(localStorageService, 'get').and.returnValue(JSON.stringify(isoActiveTransaction));
    spyOn(localStorageService, 'remove');

    credentialsGetSpy = spyOn(navigator.credentials, 'get').and.callFake((options: any) => {
      requestedOptions = options;
      return Promise.resolve({
        protocol: 'org-iso-mdoc',
        data: { response: 'encrypted-response' },
      } as unknown as Credential);
    });
  });

  afterEach(() => {
    delete (globalThis as any).DigitalCredential;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should build an org-iso-mdoc DC API request with deviceRequest and encryptionInfo', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    expect(requestedOptions).toEqual({
      mediation: 'required',
      digital: {
        requests: [
          {
            protocol: 'org-iso-mdoc',
            data: {
              deviceRequest: 'device-request-b64',
              encryptionInfo: 'encryption-info-b64',
            },
          },
        ],
      },
    });
  }));

  it('should post the ISO wallet response to the ISO endpoint and conclude the transaction', fakeAsync(() => {
    const emitSpy = spyOn(component, 'emitTransactionConcludedEvent');
    getWalletResponseSpy.and.returnValue(of(isoWalletResponse));
    fixture.detectChanges();
    tick();
    expect(postIsoDcApiWalletResponseSpy).toHaveBeenCalledWith('tx-iso', 'encrypted-response');
    expect(postDcApiWalletResponseSpy).not.toHaveBeenCalled();
    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(component.errorMessage).toBeNull();
  }));

  it('should surface the wallet error locally without posting for ISO transactions', fakeAsync(() => {
    credentialsGetSpy.and.callFake(() =>
      Promise.resolve({
        protocol: 'org-iso-mdoc',
        data: { error: 'user_cancelled', error_description: 'The user cancelled' },
      } as unknown as Credential)
    );
    fixture.detectChanges();
    tick();
    expect(component.errorMessage).toBe('user_cancelled: The user cancelled');
    expect(postIsoDcApiWalletResponseSpy).not.toHaveBeenCalled();
    expect(postDcApiErrorResponseSpy).not.toHaveBeenCalled();
  }));

  it('should post the wallet error for OpenID4VP transactions', fakeAsync(() => {
    localStorageGetSpy.and.returnValue(JSON.stringify(openId4VpActiveTransaction));
    credentialsGetSpy.and.callFake(() =>
      Promise.resolve({
        protocol: 'openid4vp-v1-signed',
        data: { error: 'user_cancelled', error_description: 'The user cancelled' },
      } as unknown as Credential)
    );
    fixture.detectChanges();
    tick();
    expect(postDcApiErrorResponseSpy).toHaveBeenCalledWith('tx-oid4vp', 'user_cancelled', 'The user cancelled');
  }));

  it('should keep the openid4vp-v1-signed request shape for OpenID4VP transactions', fakeAsync(() => {
    localStorageGetSpy.and.returnValue(JSON.stringify(openId4VpActiveTransaction));
    fixture.detectChanges();
    tick();
    expect(requestedOptions).toEqual({
      mediation: 'required',
      digital: {
        requests: [
          { protocol: 'openid4vp-v1-signed', data: { request: 'request-jwt' } },
        ],
      },
    });
  }));

  it('should show an error when the protocol is not supported by the user agent', fakeAsync(() => {
    (globalThis as any).DigitalCredential = { userAgentAllowsProtocol: () => false };
    fixture.detectChanges();
    tick();
    expect(component.errorMessage).toBe('Protocol org-iso-mdoc is not supported by the user agent');
  }));
});
