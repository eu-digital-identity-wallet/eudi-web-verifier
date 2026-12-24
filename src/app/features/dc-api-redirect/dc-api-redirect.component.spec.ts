import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { DcApiRedirectComponent } from './dc-api-redirect.component';
import { WalletLayoutComponent } from '@core/layout/wallet-layout/wallet-layout.component';
import { VerifierEndpointService } from '@core/services/verifier-endpoint.service';
import { LocalStorageService } from '@core/services/local-storage.service';
import { InitializedTransaction, OpenId4VPDcApiTransaction, IsoMdocDcApiTransaction } from '@core/models/InitializedTransaction';
import { ActiveTransaction } from '@core/models/ActiveTransaction';
import { DCApiTransactionInitializationRequest } from '@core/models/TransactionInitializationRequest';
import * as constants from '@core/constants/general';

@Component({
  selector: 'vc-wallet-layout',
  template: '<ng-content></ng-content>',
})
class MockWalletLayoutComponent {}

function makeJwt (payload: object): string {
  const b64url = (obj: object): string =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url(payload)}.signature`;
}

describe('DcApiRedirectComponent', () => {
  let component: DcApiRedirectComponent;
  let fixture: ComponentFixture<DcApiRedirectComponent>;
  let getDcApiRetrieve: jasmine.Spy;
  let localStorageSet: jasmine.Spy;

  function setup (transactionId: string | undefined, retrieve: Observable<InitializedTransaction>): void {
    getDcApiRetrieve = jasmine.createSpy('getDcApiRetrieve').and.returnValue(retrieve);
    localStorageSet = jasmine.createSpy('set');

    TestBed.configureTestingModule({
      imports: [DcApiRedirectComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { params: transactionId ? { transactionId } : {} } },
        },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
        { provide: LocalStorageService, useValue: { set: localStorageSet } },
      ],
    }).overrideComponent(DcApiRedirectComponent, {
      remove: { imports: [WalletLayoutComponent], providers: [VerifierEndpointService] },
      add: {
        imports: [MockWalletLayoutComponent],
        providers: [{ provide: VerifierEndpointService, useValue: { getDcApiRetrieve } }],
      },
    });
  }

  function init (): void {
    fixture = TestBed.createComponent(DcApiRedirectComponent);
    component = fixture.componentInstance;
    component.ngOnInit();
  }

  it('should mark the transaction as invalid when no transaction id is present in the URL', async () => {
    setup(undefined, of({} as InitializedTransaction));
    await TestBed.compileComponents();
    init();

    expect(component.isInvalidTransaction).toBeTrue();
    expect(component.isReady).toBeFalse();
    expect(getDcApiRetrieve).not.toHaveBeenCalled();
  });

  it('should store the active transaction and become ready for an OpenID4VP DC API transaction', async () => {
    const request = makeJwt({
      nonce: 'nonce-1',
      dcql_query: { credentials: [] },
      origin: 'https://verifier.example',
    });
    const dcApiTransaction: OpenId4VPDcApiTransaction = { transaction_id: 'tx-1', request, protocol: 'openid4vp-v1-signed' };
    setup('tx-1', of(dcApiTransaction));
    await TestBed.compileComponents();
    init();

    expect(component.isReady).toBeTrue();
    expect(component.isInvalidTransaction).toBeFalse();
    expect(localStorageSet).toHaveBeenCalledTimes(1);
    const [key, value] = localStorageSet.calls.mostRecent().args;
    expect(key).toBe(constants.ACTIVE_TRANSACTION);
    const stored: ActiveTransaction = JSON.parse(value);
    const initRequest = stored.initialization_request as DCApiTransactionInitializationRequest;
    expect(initRequest.nonce).toBe('nonce-1');
    expect(initRequest.dcql_query).toEqual({ credentials: [] });
    expect(initRequest.origin).toBe('https://verifier.example');
    expect(stored.initialized_transaction).toEqual({ ...dcApiTransaction, protocol: 'openid4vp-v1-signed' });
  });

  it('should mark the transaction as unsupported for an ISO 18013-5 mdoc DC API transaction', async () => {
    const isoTransaction: IsoMdocDcApiTransaction = {
      transaction_id: 'tx-1',
      dc_api_request: { deviceRequest: 'device-request', encryptionInfo: 'encryption-info' },
      protocol: 'org-iso-mdoc',
    };
    setup('tx-1', of(isoTransaction));
    await TestBed.compileComponents();
    init();

    expect(component.isUnsupportedProtocol).toBeTrue();
    expect(component.isReady).toBeFalse();
    expect(localStorageSet).not.toHaveBeenCalled();
  });

  it('should mark the transaction as timed out when the retrieve call times out', async () => {
    const timeoutError: Error & { name: string } = new Error('Timeout has occurred');
    timeoutError.name = 'TimeoutError';
    setup('tx-1', throwError(() => timeoutError));
    await TestBed.compileComponents();
    init();

    expect(component.isTimedOut).toBeTrue();
    expect(component.isInvalidTransaction).toBeFalse();
    expect(component.isReady).toBeFalse();
  });

  it('should mark the transaction as invalid when the retrieve call fails with a non-timeout error', async () => {
    setup('tx-1', throwError(() => new Error('boom')));
    await TestBed.compileComponents();
    init();

    expect(component.isInvalidTransaction).toBeTrue();
    expect(component.isTimedOut).toBeFalse();
    expect(component.isReady).toBeFalse();
  });

  it('should mark the transaction as invalid when the DC API request is not a valid JWT', async () => {
    setup('tx-1', of({ transaction_id: 'tx-1', request: 'not-a-jwt', protocol: 'openid4vp-v1-signed' }));
    await TestBed.compileComponents();
    init();

    expect(component.isInvalidTransaction).toBeTrue();
    expect(component.isReady).toBeFalse();
    expect(localStorageSet).not.toHaveBeenCalled();
  });
});
